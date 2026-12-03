import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_AUDIO_BYTES = 150 * 1024 * 1024;
const GEMINI_CHUNK_BYTES = 8 * 1024 * 1024;
const STORAGE_BUCKET = "kivai-audio-temp";
const noCache = { "Cache-Control": "private, no-store" };
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac", "audio/flac", "audio/ogg", "audio/opus", "audio/webm", "audio/x-m4a"]);

type UploadTicket = { kind: "upload"; path: string; size: number; mimeType: string; expiresAt: number };
function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers: noCache });
}
function sign(value: Record<string, unknown>) {
  const secret = process.env.ADMIN_AUTH_SECRET;
  if (!secret) throw new Error("UPLOAD_SIGNING_UNAVAILABLE");
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return payload + "." + signature;
}
function verifyTicket(token: string): UploadTicket | null {
  const secret = process.env.ADMIN_AUTH_SECRET;
  if (!secret || token.length > 4096) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<UploadTicket>;
    if (value.kind !== "upload" || typeof value.path !== "string" || !/^audio\/[a-f0-9-]+$/.test(value.path) ||
      !Number.isSafeInteger(value.size) || (value.size ?? 0) < 1 || (value.size ?? 0) > MAX_AUDIO_BYTES ||
      typeof value.mimeType !== "string" || !AUDIO_TYPES.has(value.mimeType) ||
      typeof value.expiresAt !== "number" || value.expiresAt <= Date.now()) return null;
    return value as UploadTicket;
  } catch { return null; }
}
function storageConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("A configuração do armazenamento temporário está indisponível.");
  return { base: url.replace(/\/$/, ""), key };
}
async function ensureBucket(base: string, key: string) {
  const response = await fetch(base + "/storage/v1/bucket/" + STORAGE_BUCKET, {
    headers: { apikey: key, Authorization: "Bearer " + key },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return;
  const detail = (await response.text().catch(() => "")).slice(0, 240);
  if (response.status === 404) {
    throw new Error("O bucket privado de áudio ainda não está disponível no Supabase. A configuração do armazenamento precisa ser concluída.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error("O Supabase recusou a credencial de armazenamento (HTTP " + response.status + "). Confira SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel.");
  }
  throw new Error("Falha ao consultar o armazenamento temporário (HTTP " + response.status + "). " + detail);
}
async function deleteTemp(base: string, key: string, path: string) {
  await fetch(base + "/storage/v1/object/" + STORAGE_BUCKET + "/" + path.split("/").map(encodeURIComponent).join("/"), {
    method: "DELETE", headers: { apikey: key, Authorization: "Bearer " + key }, cache: "no-store",
  }).catch(() => undefined);
}
async function streamGeminiUpload(file: Response, uploadUrl: string, size: number) {
  if (!file.body) throw new Error("O armazenamento não retornou o áudio.");
  const reader = file.body.getReader();
  let pending = Buffer.alloc(0);
  let offset = 0;
  const finalized: { value: { file?: { name?: string; uri?: string; mimeType?: string } } | null } = { value: null };
  const send = async (chunk: Buffer, final: boolean) => {
    // Copy Buffer into a standalone Uint8Array<ArrayBuffer>, which is a valid
    // Fetch BodyInit under the current Node/TypeScript DOM typings.
    const bodyBytes = new Uint8Array(chunk.byteLength);
    bodyBytes.set(chunk);
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(bodyBytes.byteLength),
        "X-Goog-Upload-Offset": String(offset),
        "X-Goog-Upload-Command": final ? "upload, finalize" : "upload",
      },
      body: bodyBytes,
      cache: "no-store",
      signal: AbortSignal.timeout(160_000),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new Error("O Gemini recusou o envio (HTTP " + response.status + "). " + detail);
    }
    offset += chunk.byteLength;
    if (final) finalized.value = await response.json() as { file?: { name?: string; uri?: string; mimeType?: string } };
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      pending = pending.length ? Buffer.concat([pending, Buffer.from(value)]) : Buffer.from(value);
      while (pending.length >= GEMINI_CHUNK_BYTES) {
        const chunk = pending.subarray(0, GEMINI_CHUNK_BYTES);
        pending = pending.subarray(GEMINI_CHUNK_BYTES);
        const isFinal = offset + chunk.length === size && pending.length === 0;
        await send(chunk, isFinal);
      }
    }
    if (pending.length) await send(pending, true);
  } finally {
    reader.releaseLock();
  }
  if (offset !== size || !finalized.value?.file?.name) throw new Error("O Gemini não confirmou o arquivo completo.");
  return finalized.value.file;
}
export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail("O envio para análise com IA está temporariamente indisponível.", 503);
  if (Number(request.headers.get("content-length") || 0) > 16_000) return fail("A solicitação de envio é inválida.", 413);
  const body = await request.json().catch(() => null) as { action?: unknown; size?: unknown; mimeType?: unknown; displayName?: unknown; uploadTicket?: unknown } | null;
  let storage: ReturnType<typeof storageConfig>;
  try { storage = storageConfig(); } catch { return fail("O armazenamento temporário do áudio não está configurado. A separação local continua disponível.", 503); }

  if (body?.action === "complete") {
    const ticket = verifyTicket(typeof body.uploadTicket === "string" ? body.uploadTicket : "");
    if (!ticket) return fail("A sessão de envio expirou. Selecione o áudio novamente.", 401);
    try {
      const headers = { apikey: storage.key, Authorization: "Bearer " + storage.key };
      const objectUrl = storage.base + "/storage/v1/object/" + STORAGE_BUCKET + "/" + ticket.path.split("/").map(encodeURIComponent).join("/");
      const source = await fetch(objectUrl, { headers, cache: "no-store", signal: AbortSignal.timeout(30_000) });
      if (!source.ok) return fail("Não foi possível recuperar o áudio temporário enviado.", 502);
      const file = await streamGeminiUpload(source, await createGeminiSession(ticket, apiKey), ticket.size);
      if (!file.name || !/^files\/[A-Za-z0-9_-]+$/.test(file.name)) return fail("O Gemini retornou um identificador inválido.", 502);
      const metadataResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/" + file.name, {
        headers: { "x-goog-api-key": apiKey }, cache: "no-store", signal: AbortSignal.timeout(15_000),
      });
      if (!metadataResponse.ok) return fail("Não foi possível confirmar o arquivo no Gemini.", 502);
      const metadata = await metadataResponse.json() as { uri?: string; mimeType?: string; sizeBytes?: string; state?: string };
      if (!metadata.uri || Number(metadata.sizeBytes) !== ticket.size || !AUDIO_TYPES.has(metadata.mimeType || "")) return fail("O Gemini retornou dados diferentes do áudio enviado.", 502);
      if (metadata.state === "FAILED") return fail("O Gemini não conseguiu processar este formato de áudio.", 422);
      const token = sign({ kind: "file", name: file.name, uri: metadata.uri, mimeType: metadata.mimeType, size: ticket.size, expiresAt: Date.now() + 30 * 60 * 1000 });
      return Response.json({ fileToken: token }, { headers: noCache });
    } catch (error) {
      console.warn("[kivai-audio-upload] complete failed", error instanceof Error ? error.message.slice(0, 300) : "unknown");
      return fail(error instanceof Error ? error.message : "Não foi possível encaminhar o áudio ao Gemini.", 502);
    } finally {
      await deleteTemp(storage.base, storage.key, ticket.path);
    }
  }

  const size = Number(body?.size);
  const mimeType = typeof body?.mimeType === "string" ? body.mimeType.toLowerCase() : "";
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_AUDIO_BYTES) return fail("Para análise com IA, o arquivo deve ter até 150 MB.", 413);
  if (!AUDIO_TYPES.has(mimeType)) return fail("O arquivo não é um áudio compatível com a análise por IA.", 415);
  try {
    await ensureBucket(storage.base, storage.key);
    const path = "audio/" + randomUUID();
    const signedResponse = await fetch(storage.base + "/storage/v1/object/upload/sign/" + STORAGE_BUCKET + "/" + path, {
      method: "POST",
      headers: { apikey: storage.key, Authorization: "Bearer " + storage.key, "Content-Type": "application/json" },
      body: JSON.stringify({}),
      cache: "no-store",
    });
    if (!signedResponse.ok) {
      const detail = (await signedResponse.text().catch(() => "")).slice(0, 240);
      throw new Error("O Supabase não conseguiu gerar o link temporário (HTTP " + signedResponse.status + "). " + detail);
    }
    const signed = await signedResponse.json() as { url?: string; signedURL?: string; token?: string };
    if (typeof signed.token !== "string" || !signed.token) throw new Error("O armazenamento não retornou um token de envio válido.");
    const relative = signed.url || signed.signedURL;
    const uploadBase = relative
      ? (relative.startsWith("http") ? relative : storage.base + "/storage/v1" + (relative.startsWith("/") ? relative : "/" + relative))
      : storage.base + "/storage/v1/object/upload/sign/" + STORAGE_BUCKET + "/" + path;
    const signedUrl = new URL(uploadBase);
    if (!signedUrl.searchParams.has("token")) signedUrl.searchParams.set("token", signed.token);
    const storageUploadUrl = signedUrl.toString();
    const uploadTicket = sign({ kind: "upload", path, size, mimeType, expiresAt: Date.now() + 20 * 60 * 1000 });
    return Response.json({ uploadTicket, storageUploadUrl }, { headers: noCache });
  } catch (error) {
    console.warn("[kivai-audio-upload] start failed", error instanceof Error ? error.message : "unknown");
    return fail(error instanceof Error ? error.message : "Não foi possível preparar o envio temporário.", 503);
  }
}
async function createGeminiSession(ticket: UploadTicket, apiKey: string) {
  const response = await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files", {
    method: "POST",
    headers: {
      "Content-Type": "application/json", "x-goog-api-key": apiKey,
      "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(ticket.size),
      "X-Goog-Upload-Header-Content-Type": ticket.mimeType,
    },
    body: JSON.stringify({ file: { display_name: "kivai-audio-" + ticket.path.split("/").pop() } }),
    cache: "no-store", signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error("Não foi possível iniciar a sessão do Gemini (HTTP " + response.status + ").");
  const uploadUrl = response.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new Error("O Gemini não retornou a URL de envio.");
  const url = new URL(uploadUrl);
  if (url.protocol !== "https:" || url.hostname !== "generativelanguage.googleapis.com") throw new Error("A URL de envio do Gemini não passou na validação.");
  return uploadUrl;
}
