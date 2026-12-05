/** Modelos de geração de TEXTO com modalidade Free Tier no Google Gemini API.
 * Lista conservadora: não inclui geração de imagens, voz, modelos pagos ou versões descontinuadas.
 * "Free Tier" não é garantia de acesso com qualquer chave nem de custo zero em projeto pago.
 * Fonte: https://ai.google.dev/gemini-api/docs/pricing
 */
export type GeminiTextTask = "search" | "url" | "text";
export type GeminiFreeTextModel = {
  id: string; label: string; legacy?: boolean;
  tasks: readonly GeminiTextTask[];
};
export const GEMINI_FREE_TEXT_MODELS: readonly GeminiFreeTextModel[] = [
  { id: "gemini-3.8-flash", label: "IA 3.8 Flash", tasks: ["url", "text"] },
  { id: "gemini-3.6-flash", label: "IA 3.6 Flash", tasks: ["search", "url", "text"] },
  { id: "gemini-3.5-flash", label: "IA 3.5 Flash", tasks: ["search", "url", "text"] },
  { id: "gemini-3.5-flash-lite", label: "IA 3.5 Flash-Lite", tasks: ["search", "url", "text"] },
  { id: "gemini-3.1-flash-lite", label: "IA 3.1 Flash-Lite", tasks: ["url", "text"] },
  { id: "gemini-2.5-pro", label: "IA 2.5 Pro", legacy: true, tasks: ["url", "text"] },
  { id: "gemini-2.5-flash", label: "IA 2.5 Flash", legacy: true, tasks: ["search", "url", "text"] },
  { id: "gemini-2.5-flash-lite", label: "IA 2.5 Flash-Lite", legacy: true, tasks: ["search", "url", "text"] },
] as const;

// Os modelos 2.5 podem retornar 404 em projetos sem histórico de uso. O Guia usa
// modelos atuais com suporte oficial a Google Search e fallback entre versões 3.x.
// A pesquisa 3.x requer projeto com faturamento habilitado; a tabela oficial prevê
// 5.000 consultas gratuitas por mês, compartilhadas entre os modelos 3.x.
export const GEMINI_DEFAULT_TEXT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;
export const GEMINI_DEFAULT_SEARCH_MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash"] as const;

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
