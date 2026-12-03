import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 180;

const MAX_AUDIO_BYTES = 150 * 1024 * 1024;
const MAX_CHUNK_BYTES = 4 * 1024 * 1024;
const noCache = { "Cache-Control": "private, no-store" };
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac", "audio/flac", "audio/ogg", "audio/opus", "audio/webm", "audio/x-m4a"]);

type UploadTicket = { kind: "upload"; url: string; size: number; mimeType: string; startedAt?: number; expiresAt: number };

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

function verifyUploadTicket(token: string): UploadTicket | null {
  const secret = process.env.ADMIN_AUTH_SECRET;
  if (!secret || token.length > 4096) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<UploadTicket>;
    if (value.kind !== "upload" || typeof value.url !== "string" ||
      typeof value.size !== "number" || !Number.isSafeInteger(value.size) || value.size < 1 || value.size > MAX_AUDIO_BYTES ||
      typeof value.mimeType !== "string" || !AUDIO_TYPES.has(value.mimeType) ||
      typeof value.expiresAt !== "number" || value.expiresAt <= Date.now()) return null;
    const url = new URL(value.url);
    if (url.protocol !== "https:" || url.hostname !== "generativelanguage.googleapis.com" || !url.pathname.startsWith("/upload/v1beta/files")) return null;
    return value as UploadTicket;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail("O envio para análise com IA está temporariamente indisponível.", 503);
  if (Number(request.headers.get("content-length") || 0) > 16_000) return fail("A solicitação de envio é inválida.", 413);

  const body = await request.json().catch(() => null) as { action?: unknown; size?: unknown; mimeType?: unknown; displayName?: unknown; uploadTicket?: unknown; fileName?: unknown } | null;
  if (body?.action === "complete") {
    const ticket = verifyUploadTicket(typeof body.uploadTicket === "string" ? body.uploadTicket : "");
    const fileName = typeof body.fileName === "string" ? body.fileName : "";
    if (!ticket) return fail("A sessão de envio expirou. Envie o áudio novamente.", 401);
    if (!/^files\/[A-Za-z0-9_-]+$/.test(fileName)) return fail("O Gemini retornou um identificador de arquivo inválido.", 400);

    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/" + fileName, {
        headers: { "x-goog-api-key": apiKey },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return fail("Não foi possível confirmar o áudio enviado ao Gemini.", 502);
      const file = await response.json() as { name?: string; uri?: string; mimeType?: string; sizeBytes?: string; createTime?: string; state?: string };
      if (file.name !== fileName || typeof file.uri !== "string" || !AUDIO_TYPES.has(file.mimeType || "")
        || Number(file.sizeBytes) !== ticket.size || !ticket.startedAt
        || !file.createTime || Date.parse(file.createTime) < ticket.startedAt - 60_000) {
        return fail("O Gemini retornou dados diferentes do arquivo enviado.", 502);
      }
      if (file.state === "FAILED") return fail("O Gemini não conseguiu processar este formato de áudio.", 422);
      const uri = new URL(file.uri);
      if (uri.protocol !== "https:" || uri.hostname !== "generativelanguage.googleapis.com" || uri.pathname !== "/v1beta/" + fileName) {
        return fail("O Gemini retornou uma referência de arquivo inválida.", 502);
      }
      const fileToken = sign({
        kind: "file",
        name: fileName,
        uri: file.uri,
        mimeType: file.mimeType,
        size: ticket.size,
        expiresAt: Date.now() + 30 * 60 * 1000,
      });
      return Response.json({ fileToken }, { headers: noCache });
    } catch (error) {
      console.warn("[kivai-audio-upload] complete failed", error instanceof Error ? error.name : "unknown");
      return fail("Não foi possível confirmar o áudio enviado ao Gemini.", 503);
    }
  }

  const size = Number(body?.size);
  const mimeType = typeof body?.mimeType === "string" ? body.mimeType.toLowerCase() : "";
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_AUDIO_BYTES) {
    return fail("Para análise com IA, o arquivo deve ter até 150 MB.", 413);
  }
  if (!AUDIO_TYPES.has(mimeType)) return fail("O arquivo enviado não parece ser um áudio compatível com a análise por IA.", 415);
  const displayName = typeof body?.displayName === "string"
    ? body.displayName.replace(/[\\/\r\n\u0000-\u001f]/g, "-").trim().slice(0, 100) || "audio"
    : "audio";

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(size),
        "X-Goog-Upload-Header-Content-Type": mimeType,
      },
      body: JSON.stringify({ file: { display_name: displayName } }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      if (response.status === 429) return fail("A cota gratuita do Gemini está temporariamente indisponível. Tente novamente mais tarde.", 429);
      return fail("Não foi possível iniciar o envio para o Gemini.", 503);
    }

    const uploadUrl = response.headers.get("x-goog-upload-url");
    if (!uploadUrl) return fail("O Gemini não iniciou o envio do arquivo.", 503);
    const url = new URL(uploadUrl);
    if (url.protocol !== "https:" || url.hostname !== "generativelanguage.googleapis.com" || !url.pathname.startsWith("/upload/v1beta/files")) {
      return fail("Não foi possível validar a sessão de envio do Gemini.", 503);
    }
    const uploadTicket = sign({
      kind: "upload",
      url: uploadUrl,
      size,
      mimeType,
      startedAt: Date.now(),
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    return Response.json({ uploadTicket, uploadUrl }, { headers: noCache });
  } catch (error) {
    console.warn("[kivai-audio-upload] start failed", error instanceof Error ? error.name : "unknown");
    return fail("Não foi possível iniciar o envio para o Gemini.", 503);
  }
}

export async function PUT(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail("O envio para análise com IA está temporariamente indisponível.", 503);
  const ticket = verifyUploadTicket(request.headers.get("x-kivai-upload-ticket") || "");
  if (!ticket) return fail("A sessão de envio expirou. Selecione o arquivo e tente novamente.", 401);
  if (request.headers.get("content-type") !== "application/octet-stream") return fail("O bloco enviado não é válido.", 415);

  const offset = Number(request.headers.get("x-kivai-upload-offset"));
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= ticket.size) return fail("A posição do bloco enviado é inválida.", 400);
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.byteLength || bytes.byteLength > MAX_CHUNK_BYTES || offset + bytes.byteLength > ticket.size) {
    return fail("O bloco enviado excede o tamanho permitido.", 413);
  }
  const final = offset + bytes.byteLength === ticket.size;

  try {
    const response = await fetch(ticket.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(bytes.byteLength),
        "X-Goog-Upload-Offset": String(offset),
        "X-Goog-Upload-Command": final ? "upload, finalize" : "upload",
      },
      body: bytes,
      cache: "no-store",
      signal: AbortSignal.timeout(160_000),
    });
    if (!response.ok) {
      const providerError = (await response.text().catch(() => "")).slice(0, 800);
      console.warn("[kivai-audio-upload] Gemini chunk HTTP", response.status, providerError);
      if (response.status === 429) return fail("O Gemini atingiu temporariamente a cota ou a taxa de solicitações disponível. Tente novamente mais tarde.", 429);
      if (response.status === 403) return fail("O Gemini recusou o envio. Verifique se a chave da API tem acesso ao Gemini e se há cota disponível.", 502);
      if (response.status === 400) {
        const granularity = providerError.match(/multiple of the (\d+) byte chunk granularity/i);
        if (granularity) {
          const mebibytes = Number(granularity[1]) / (1024 * 1024);
          return fail("O Gemini exige blocos de " + mebibytes + " MiB neste envio. Atualize a página e tente novamente.", 502);
        }
        return fail("O Gemini recusou um bloco do áudio (HTTP 400)." + (providerError ? " Detalhe: " + providerError.slice(0, 240) : " Confira o formato e tente novamente."), 502);
      }
      if (response.status === 413) return fail("O Gemini recusou o tamanho deste bloco. Tente novamente ou use a detecção local de pausas.", 502);
      return fail("O Gemini não aceitou o bloco de áudio (HTTP " + response.status + "). Tente novamente em instantes.", 502);
    }
    if (!final) return Response.json({ nextOffset: offset + bytes.byteLength }, { headers: noCache });

    const uploaded = await response.json() as { file?: { name?: string; uri?: string; mimeType?: string } };
    const file = uploaded.file;
    if (!file || typeof file.name !== "string" || !/^files\/[A-Za-z0-9_-]+$/.test(file.name) ||
      typeof file.uri !== "string" || typeof file.mimeType !== "string") {
      return fail("O Gemini não confirmou o arquivo enviado.", 502);
    }
    const uri = new URL(file.uri);
    if (uri.protocol !== "https:" || uri.hostname !== "generativelanguage.googleapis.com" || uri.pathname !== "/v1beta/" + file.name) {
      return fail("O Gemini retornou uma referência de arquivo inválida.", 502);
    }
    const fileToken = sign({
      kind: "file",
      name: file.name,
      uri: file.uri,
      mimeType: ticket.mimeType,
      size: ticket.size,
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
    return Response.json({ fileToken, nextOffset: ticket.size }, { headers: noCache });
  } catch (error) {
    console.warn("[kivai-audio-upload] chunk failed", error instanceof Error ? error.name : "unknown");
    return fail("Não foi possível enviar este bloco ao Gemini. Tente novamente.", 503);
  }
}
