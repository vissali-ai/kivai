import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 180;

const MAX_AUDIO_BYTES = 150 * 1024 * 1024;
const MAX_DURATION_SECONDS = 9.5 * 60 * 60;
const noCache = { "Cache-Control": "private, no-store" };
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac", "audio/flac", "audio/ogg", "audio/opus", "audio/webm", "audio/x-m4a"]);

type SignedFile = { kind: "file"; name: string; uri: string; mimeType: string; size: number; expiresAt: number };
type TrackSuggestion = { title: string; artist: string; album: string };

function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers: noCache });
}

function verifyFileToken(token: unknown): SignedFile | null {
  if (typeof token !== "string" || token.length > 4096) return null;
  const secret = process.env.ADMIN_AUTH_SECRET;
  if (!secret) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<SignedFile>;
    if (value.kind !== "file" || typeof value.name !== "string" || !/^files\/[A-Za-z0-9_-]+$/.test(value.name)
      || typeof value.uri !== "string" || typeof value.mimeType !== "string" || !AUDIO_TYPES.has(value.mimeType)
      || typeof value.size !== "number" || !Number.isSafeInteger(value.size) || value.size < 1 || value.size > MAX_AUDIO_BYTES
      || typeof value.expiresAt !== "number" || value.expiresAt <= Date.now()) return null;
    const uri = new URL(value.uri);
    if (uri.protocol !== "https:" || uri.hostname !== "generativelanguage.googleapis.com" || uri.pathname !== "/v1beta/" + value.name) return null;
    return value as SignedFile;
  } catch {
    return null;
  }
}

async function deleteGeminiFile(apiKey: string, name: string) {
  try {
    await fetch("https://generativelanguage.googleapis.com/v1beta/" + name, {
      method: "DELETE",
      headers: { "x-goog-api-key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // Gemini automatically deletes uploaded files after 48 hours.
  }
}

async function waitUntilFileIsReady(apiKey: string, name: string) {
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/" + name, {
      headers: { "x-goog-api-key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error("GEMINI_FILE_STATUS_FAILED");
    const data = await response.json() as { state?: string };
    if (data.state === "ACTIVE") return;
    if (data.state === "FAILED") throw new Error("GEMINI_FILE_PROCESSING_FAILED");
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error("GEMINI_FILE_PROCESSING_TIMEOUT");
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail("A análise com IA está temporariamente indisponível.", 503);
  if (Number(request.headers.get("content-length") || 0) > 16_000) return fail("A solicitação de análise é inválida.", 413);

  const body = await request.json().catch(() => null) as { fileToken?: unknown; duration?: unknown; segments?: unknown } | null;
  if (!body) return fail("Não foi possível ler os dados da análise.", 400);
  const uploaded = verifyFileToken(body.fileToken);
  if (!uploaded) return fail("O envio do áudio expirou ou é inválido. Envie o arquivo novamente.", 400);
  const duration = Number(body.duration);
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION_SECONDS) {
    return fail("O áudio precisa ter até 9 horas e 30 minutos para análise com IA.", 422);
  }
  if (!Array.isArray(body.segments) || body.segments.length < 1 || body.segments.length > 80) {
    return fail("A lista de faixas para identificação é inválida.", 400);
  }
  const ranges: Array<{ start: number; end: number }> = [];
  let previousEnd = 0;
  for (const item of body.segments) {
    if (!item || typeof item !== "object") return fail("Um dos intervalos de áudio é inválido.", 400);
    const range = item as Record<string, unknown>;
    const start = Number(range.start);
    const end = Number(range.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < previousEnd - 0.05 || end <= start || end > duration + 0.05) {
      return fail("Os intervalos de áudio precisam estar em ordem e dentro da duração do arquivo.", 400);
    }
    ranges.push({ start: Math.max(0, start), end: Math.min(duration, end) });
    previousEnd = end;
  }

  try {
    await waitUntilFileIsReady(apiKey, uploaded.name);
    const rangesForPrompt = ranges.map((range, index) => ({
      track: index + 1,
      start: Number(range.start.toFixed(2)),
      end: Number(range.end.toFixed(2)),
    }));
    const prompt = "Identifique somente as músicas nos intervalos de áudio fornecidos. A detecção de pausas e todos os cortes já foram definidos localmente pelo Kivai e são imutáveis. Não sugira, altere, divida, una ou remova faixas. Para cada intervalo, tente reconhecer título, artista e álbum apenas se houver evidência audível suficiente; use strings vazias em campos incertos, sem inventar. Responda somente com JSON válido, usando a propriedade tracks; cada item deve conter title, artist e album como strings. A lista precisa conter exatamente " + ranges.length +
      " itens e seguir a mesma ordem dos intervalos. Os tempos abaixo servem apenas para localizar o áudio a identificar e não devem ser incluídos nem modificados na resposta. Intervalos (segundos): " + JSON.stringify(rangesForPrompt);

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(150_000),
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        store: false,
        input: [
          { type: "text", text: prompt },
          { type: "audio", uri: uploaded.uri, mime_type: uploaded.mimeType },
        ],
        response_format: { type: "text" },
      }),
    });
    if (!response.ok) {
      console.warn("[kivai-audio-analysis] provider HTTP", response.status);
      if (response.status === 429) return fail("A cota gratuita do Gemini está temporariamente indisponível. Tente novamente mais tarde.", 429);
      return fail("Não foi possível analisar o áudio com IA agora. Tente novamente.", 503);
    }

    const result = await response.json() as {
      status?: string;
      steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
      output_text?: string;
    };
    const text = result.output_text?.trim() || result.steps
      ?.filter((step) => step.type === "model_output")
      .flatMap((step) => step.content || [])
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text?.trim() || "")
      .filter(Boolean)
      .join("\n");
    if (!text) return fail("A IA não retornou sugestões para este áudio.", 503);

    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(cleaned) as { tracks?: unknown };
    const modelTracks = parsed.tracks;
    if (!Array.isArray(modelTracks)) return fail("Não foi possível interpretar os nomes sugeridos pela IA.", 503);
    const tracks: TrackSuggestion[] = ranges.map((_, index) => {
      const item = modelTracks[index];
      if (!item || typeof item !== "object") return { title: "", artist: "", album: "" };
      const track = item as Record<string, unknown>;
      const clean = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 160) : "";
      return { title: clean(track.title), artist: clean(track.artist), album: clean(track.album) };
    });
    return Response.json({ tracks, partial: result.status !== "completed" }, { headers: noCache });
  } catch (error) {
    console.warn("[kivai-audio-analysis] failed", error instanceof Error ? error.name : "unknown");
    if (error instanceof Error && error.message === "GEMINI_FILE_PROCESSING_TIMEOUT") {
      return fail("O Gemini ainda está preparando o áudio. Aguarde um pouco e tente analisar novamente.", 503);
    }
    if (error instanceof Error && error.message === "GEMINI_FILE_PROCESSING_FAILED") {
      return fail("O Gemini não conseguiu preparar este formato de áudio.", 422);
    }
    return fail("Não foi possível analisar o áudio. Confira o formato e tente novamente.", 503);
  } finally {
    await deleteGeminiFile(apiKey, uploaded.name);
  }
}
