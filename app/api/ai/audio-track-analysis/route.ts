import { createHash } from "node:crypto";
import { supabaseRest } from "@/lib/blog/supabase";

export const runtime = "nodejs";
export const maxDuration = 180;

// Keep the multipart request under the serverless function body limit; inline
// Base64 expansion happens after this upload reaches the function.
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const MAX_DURATION_SECONDS = 20 * 60;
const noCache = { "Cache-Control": "private, no-store" };
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac", "audio/flac", "audio/ogg", "audio/opus", "audio/webm", "audio/x-m4a"]);
const MAX_MONTHLY_ANALYSES_GLOBAL = 200;
const MAX_MONTHLY_ANALYSES_PER_VISITOR = 10;

type TrackSuggestion = { start: number; end: number; title: string; artist: string; album: string };

function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers: noCache });
}

function visitorHash(request: Request) {
  const salt = process.env.ADMIN_AUTH_SECRET;
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip");
  if (!salt || !ip) throw new Error("VISITOR_CHECK_UNAVAILABLE");
  return createHash("sha256").update(`${salt}:audio-track-analysis:${ip}`).digest("hex");
}

async function reserveAnalysis(visitor: string) {
  const result = await supabaseRest<{ visitor_count: number; global_count: number; reserved: boolean }>(
    "rpc/kivai_reserve_audio_track_analysis",
    { method: "POST", body: JSON.stringify({ month: new Date().toISOString().slice(0, 7) + "-01", visitor, visitor_max: MAX_MONTHLY_ANALYSES_PER_VISITOR, global_max: MAX_MONTHLY_ANALYSES_GLOBAL }), allowMissingConfig: true },
  );
  return result.reserved === true;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail("A análise com IA está temporariamente indisponível.", 503);

  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof File)) return fail("Selecione um arquivo de áudio compatível.", 400);
  if (file.size < 1 || file.size > MAX_AUDIO_BYTES) return fail("Para análise com IA, o arquivo deve ter até 3 MB.", 413);
  const mimeType = AUDIO_TYPES.has(file.type.toLowerCase()) ? file.type.toLowerCase() : "";
  if (!mimeType) return fail("O arquivo enviado não parece ser um áudio compatível com a análise por IA.", 415);

  const duration = Number(form?.get("duration"));
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION_SECONDS) {
    return fail("Para análise com IA, a gravação deve ter até 20 minutos.", 422);
  }

  let visitor: string;
  try {
    visitor = visitorHash(request);
  } catch {
    return fail("A análise com IA está temporariamente indisponível.", 503);
  }
  let allowed: boolean;
  try {
    allowed = await reserveAnalysis(visitor);
  } catch {
    return fail("A análise com IA está temporariamente indisponível.", 503);
  }
  if (!allowed) return fail("O limite mensal de análises gratuitas foi atingido para este acesso. Tente novamente no próximo mês.", 429);

  const prompt = `Analise a gravação de áudio completa, com duração de ${duration.toFixed(2)} segundos. Identifique mudanças entre músicas, mesmo quando a gravação é contínua. Tente reconhecer título, artista e álbum apenas quando houver evidência audível suficiente; use strings vazias em campos incertos, sem inventar. Retorne JSON com a propriedade tracks, uma lista ordenada de faixas com start e end em segundos, title, artist e album. Os limites devem cobrir a gravação sem sobreposição, ter no mínimo 15 segundos por faixa e ficar dentro de 0 até ${duration.toFixed(2)}. Ignore fala entre músicas como faixa independente, a menos que seja claramente parte do conteúdo musical. Se não conseguir sugerir divisões, retorne uma lista vazia.`;

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(160_000),
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        input: [
          { type: "text", text: prompt },
          { type: "audio", mime_type: mimeType, data: bytes.toString("base64") },
        ],
        response_format: { type: "text" },
      }),
    });
    if (!response.ok) {
      console.warn("[kivai-audio-analysis] provider HTTP", response.status);
      if (response.status === 429) return fail("O serviço de IA está com muitas solicitações. Tente novamente em instantes.", 429);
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

    const parsed = JSON.parse(text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")) as { tracks?: unknown };
    if (!Array.isArray(parsed.tracks)) return fail("Não foi possível interpretar as sugestões da IA.", 503);
    const tracks: TrackSuggestion[] = parsed.tracks.slice(0, 80).flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const track = item as Record<string, unknown>;
      const start = Number(track.start);
      const end = Number(track.end);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end - start < 15 || start < 0 || end > duration + 1) return [];
      const clean = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 160) : "";
      return [{ start: Math.max(0, start), end: Math.min(duration, end), title: clean(track.title), artist: clean(track.artist), album: clean(track.album) }];
    });
    return Response.json({ tracks, partial: result.status !== "completed" }, { headers: noCache });
  } catch (error) {
    console.warn("[kivai-audio-analysis] failed", error instanceof Error ? error.name : "unknown");
    return fail("Não foi possível analisar o áudio com IA. Confira o formato e tente novamente.", 503);
  }
}
