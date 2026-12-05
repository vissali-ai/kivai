import "server-only";
import { geminiCandidatesWithFallback, isGeminiTransientFailure } from "@/lib/ai/free-models";


export class GeminiRequestError extends Error {
  constructor(public readonly status: number) {
    super("GEMINI_REQUEST_FAILED");
  }
}

type GeminiResponse = {
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
      searchEntryPoint?: { renderedContent?: string };
    };
  }>;
};

export type GeminiInputPart = { text: string } | { inlineData: { mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf"; data: string } };
type GeminiGenerationOptions = {
  responseSchema?: Record<string, unknown>;
};

export async function requestGeminiJson(systemInstruction: string, payload: unknown): Promise<unknown> {
  return requestGeminiJsonParts(systemInstruction, [{ text: JSON.stringify(payload) }]);
}

export async function requestGeminiJsonParts(
  systemInstruction: string,
  parts: GeminiInputPart[],
  maxOutputTokens = 2048,
  preferredModel?: string,
  options: GeminiGenerationOptions = {},
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiRequestError(503);

  const models = geminiCandidatesWithFallback("text", preferredModel);
  let lastStatus = 404;
  for (const [index, model] of models.entries()) {
    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          cache: "no-store",
          signal: AbortSignal.timeout(22_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts }],
            generationConfig: {
              responseMimeType: "application/json",
              ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
              maxOutputTokens: Math.min(Math.max(maxOutputTokens, 512), 4096),
            },
          }),
        },
      );
    } catch {
      // A network failure on one model must not block the next eligible model.
      lastStatus = 503;
      console.warn("[kivai-ai] Gemini connection failed; trying next model", model);
      continue;
    }

    if (!response.ok) {
      // Never log provider response bodies, API keys, prompts or user data.
      console.warn("[kivai-ai] Gemini model/status", model, response.status);
      lastStatus = response.status === 404 ? 404 : response.status === 429 ? 429 : 503;

      // 404 means this API project cannot access that model. 502/503/504
      // are transient provider failures; try the next configured free model.
      // Never rotate around quota (429), billing, or other client errors.
      if ((response.status === 404 || isGeminiTransientFailure(response.status)) && index < models.length - 1) continue;
      if (response.status === 429) throw new GeminiRequestError(429);
      if (isGeminiTransientFailure(response.status)) throw new GeminiRequestError(503);
      throw new GeminiRequestError(response.status === 404 ? 404 : 503);
    }

    let json: GeminiResponse;
    try {
      json = (await response.json()) as GeminiResponse;
    } catch {
      throw new GeminiRequestError(503);
    }

    const candidate = json.candidates?.[0];
    if (candidate?.finishReason !== "STOP") {
      console.warn("[kivai-ai] Gemini incomplete output", model, candidate?.finishReason ?? "unknown");
      throw new GeminiRequestError(503);
    }
    const text = candidate?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? "").join("").trim();
    if (!text) {
      console.warn("[kivai-ai] Gemini empty output", model, candidate?.finishReason ?? "unknown");
      throw new GeminiRequestError(503);
    }

    try {
      return JSON.parse(text);
    } catch {
      console.warn("[kivai-ai] Gemini invalid JSON", model);
      throw new GeminiRequestError(503);
    }
  }

  throw new GeminiRequestError(lastStatus);
}


export type GeminiAssistantSource = { title: string; url: string };

/**
 * Gera uma resposta conversacional. A pesquisa Google só é habilitada
 * quando a pergunta exige dados atuais, como datas e locais de shows, ou pesquisa biográfica.
 */
export async function requestGeminiAssistantText(
  systemInstruction: string,
  prompt: string,
  useGoogleSearch = false,
): Promise<{ text: string; sources: GeminiAssistantSource[]; searchSuggestionsHtml: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiRequestError(503);

  const models = geminiCandidatesWithFallback(useGoogleSearch ? "search" : "text");
  let lastStatus = 404;

  for (const [index, model] of models.entries()) {
    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          cache: "no-store",
          signal: AbortSignal.timeout(28_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            ...(useGoogleSearch ? { tools: [{ googleSearch: {} }] } : {}),
            generationConfig: {
              temperature: useGoogleSearch ? 1 : 0.7,
              maxOutputTokens: 1200,
            },
          }),
        },
      );
    } catch {
      lastStatus = 503;
      console.warn("[kivai-ai] Music assistant connection failed", model);
      continue;
    }

    if (!response.ok) {
      lastStatus = response.status === 404 ? 404 : response.status === 429 ? 429 : 503;
      console.warn("[kivai-ai] Music assistant model/status", model, response.status);
      if ((response.status === 404 || isGeminiTransientFailure(response.status)) && index < models.length - 1) continue;
      throw new GeminiRequestError(lastStatus);
    }

    let json: GeminiResponse;
    try {
      json = await response.json() as GeminiResponse;
    } catch {
      throw new GeminiRequestError(503);
    }

    const candidate = json.candidates?.[0];
    if (candidate?.finishReason !== "STOP") {
      console.warn("[kivai-ai] Music assistant incomplete output", model, candidate?.finishReason ?? "unknown");
      throw new GeminiRequestError(503);
    }
    const text = candidate.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? "").join("").trim();
    if (!text) throw new GeminiRequestError(503);

    const searchSuggestionsHtml = candidate.groundingMetadata?.searchEntryPoint?.renderedContent || "";
    const uniqueSources = new Map<string, GeminiAssistantSource>();
    for (const chunk of candidate.groundingMetadata?.groundingChunks ?? []) {
      const url = chunk.web?.uri;
      if (!url || !/^https:\/\//i.test(url)) continue;
      let hostname = "Fonte consultada";
      try { hostname = new URL(url).hostname; } catch { continue; }
      uniqueSources.set(url, { title: (chunk.web?.title || hostname).slice(0, 180), url });
    }
    return { text, sources: [...uniqueSources.values()].slice(0, 6), searchSuggestionsHtml };
  }

  throw new GeminiRequestError(lastStatus);
}
