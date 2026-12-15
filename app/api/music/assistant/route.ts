import { z } from "zod";
import { GeminiRequestError } from "@/lib/ai/gemini";
import { answerMusicAssistant } from "@/lib/ai/music-assistant";
import { consumeApiRateLimit } from "@/lib/security/api-rate-limit";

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

  let allowed = false;
  try { allowed = await consumeApiRateLimit(request, "music:assistant", 10, 60); }
  catch { return fail("O assistente está temporariamente indisponível. Tente novamente em instantes.", 503); }
  if (!allowed) return fail("Você enviou muitas perguntas em pouco tempo. Aguarde um minuto e tente novamente.", 429);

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
