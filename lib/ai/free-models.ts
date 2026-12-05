/** Modelos de texto do Gemini usados pelo Kivai.
 * A disponibilidade e os limites dependem do projeto, da região e do nível de faturamento.
 * Google Search grounding pode exigir faturamento ativo e possui limites próprios.
 * Fonte: https://ai.google.dev/gemini-api/docs/models
 */
export type GeminiTextTask = "search" | "url" | "text";
export type GeminiFreeTextModel = {
  id: string; label: string; legacy?: boolean;
  tasks: readonly GeminiTextTask[];
};
export const GEMINI_FREE_TEXT_MODELS: readonly GeminiFreeTextModel[] = [
  { id: "gemini-3.8-flash", label: "IA 3.8 Flash", tasks: ["search", "url", "text"] },
  { id: "gemini-3.6-flash", label: "IA 3.6 Flash", tasks: ["search", "url", "text"] },
  { id: "gemini-3.5-flash-lite", label: "IA 3.5 Flash-Lite", tasks: ["search", "url", "text"] },
  { id: "gemini-3.1-flash-lite", label: "IA 3.1 Flash-Lite", tasks: ["search", "url", "text"] },
] as const;

// Preferimos modelos atuais e mantemos alternativas compatíveis por tarefa.
// Os modelos 2.5 foram retirados da cadeia porque deixaram de estar disponíveis
// para chamadas novas em 1º de dezembro de 2026.
export const GEMINI_DEFAULT_TEXT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"] as const;
export const GEMINI_DEFAULT_SEARCH_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;

export function geminiCandidates(task: GeminiTextTask, preferred?: unknown): string[] {
  if (preferred !== undefined && preferred !== null && preferred !== "" && preferred !== "auto") {
    if (typeof preferred !== "string" ||
      !GEMINI_FREE_TEXT_MODELS.some((item) => item.id === preferred && item.tasks.includes(task))) {
      throw new Error("Modelo de IA incompatível com esta função ou não incluído no catálogo disponível do Kivai.");
    }
    return [preferred];
  }
  return task === "search" ? [...GEMINI_DEFAULT_SEARCH_MODELS] : [...GEMINI_DEFAULT_TEXT_MODELS];
}

/** Mantém o modelo escolhido como primeira opção, mas permite fallback
 * somente para os modelos padrão já autorizados para a mesma tarefa.
 * A função geminiCandidates permanece estrita para fluxos que exigem modelo único.
 */
export function geminiCandidatesWithFallback(task: GeminiTextTask, preferred?: unknown): string[] {
  const defaults = geminiCandidates(task);
  if (preferred === undefined || preferred === null || preferred === "" || preferred === "auto") {
    return defaults;
  }
  const selected = geminiCandidates(task, preferred)[0];
  return [selected, ...defaults.filter((model) => model !== selected)];
}

/** Erros transitórios do provedor para os quais outro modelo pode ser tentado. */
export function isGeminiTransientFailure(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}
