import { z } from "zod";
import { GeminiRequestError } from "@/lib/ai/gemini";
import { answerMusicAssistant } from "@/lib/ai/music-assistant";

export const runtime = "nodejs";
export const maxDuration = 45;

const headers = { "Cache-Control": "private, no-store" };
const bodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(1200),
  })).min(1).max(16),
  currentTrack: z.object({
    title: z.string().trim().min(1).max(180),
    artist: z.string().trim().min(1).max(180),
    album: z.string().trim().max(180),
  }).nullable().optional(),
});

type RateBucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateBucket>();

// Limite best-effort por IP para reduzir abuso em uma rota pública sem exigir login.
function allowRequest(ip: string) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    if (rateBuckets.size > 2_000) {
      for (const [key, value] of rateBuckets) if (value.resetAt <= now) rateBuckets.delete(key);
    }
    return true;
  }
  if (bucket.count >= 10) return false;
  bucket.count += 1;
  return true;
}

function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 18_000) return fail("A conversa enviada é muito longa.", 413);

  let raw: string;
  try { raw = await request.text(); }
  catch { return fail("Não foi possível ler a pergunta.", 400); }
  if (Buffer.byteLength(raw, "utf8") > 18_000) return fail("A conversa enviada é muito longa.", 413);

  let parsed;
  try { parsed = bodySchema.safeParse(JSON.parse(raw)); }
  catch { return fail("Envie uma pergunta válida.", 400); }
  if (!parsed.success) return fail("Confira sua pergunta e tente novamente.", 400);

  const userMessages = parsed.data.messages.filter((message) => message.role === "user").slice(-8);
  if (!userMessages.length) return fail("Digite uma pergunta para continuar.", 400);

  const ip = request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  if (!allowRequest(ip)) return fail("Você enviou muitas perguntas em pouco tempo. Aguarde um minuto e tente novamente.", 429);

  const currentTrack = parsed.data.currentTrack ?? null;
  try {
    const result = await answerMusicAssistant(userMessages, currentTrack);
    return Response.json({ answer: result.answer, sources: result.sources, searchSuggestionsHtml: result.searchSuggestionsHtml }, { headers });
  } catch (error) {
    if (error instanceof GeminiRequestError && error.status === 429) {
      return fail("O serviço está recebendo muitas solicitações neste momento. Tente novamente em alguns minutos.", 429);
    }
    console.error("[kivai-music-assistant] request failed", error instanceof GeminiRequestError ? `GeminiRequestError:${error.status}` : error instanceof Error ? error.name : "UnknownError");
    return fail("Não foi possível responder agora. Tente novamente em instantes.", 503);
  }
}
