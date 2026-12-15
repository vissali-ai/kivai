import "server-only";

import { assertBlogDatabaseConfigured, blogConfig } from "@/lib/blog/config";

type RequestOptions = RequestInit & {
  allowMissingConfig?: boolean;
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
};

const PUBLIC_REVALIDATE_SECONDS = 300;

function getPublicReadCache(path: string, options: RequestOptions) {
  const method = (options.method ?? "GET").toUpperCase();
  const explicitRevalidate = options.next?.revalidate;

  if (method === "GET" && explicitRevalidate !== undefined) {
    return {
      cache: "force-cache" as const,
      next: { revalidate: explicitRevalidate },
    };
  }

  const isPublishedRead = method === "GET" && (
    path.includes("status=eq.published") ||
    // Only public visibility state is selected here, never private draft content.
    path.startsWith("site_contents?select=existing_tool_slug&status=eq.archived")
  );

  if (!isPublishedRead) {
    return {
      cache: "no-store" as const,
      next: undefined,
    };
  }

  return {
    cache: "force-cache" as const,
    next: { revalidate: PUBLIC_REVALIDATE_SECONDS },
  };
}

export async function supabaseRest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (options.allowMissingConfig && !blogConfig.supabaseUrl) return [] as T;
  assertBlogDatabaseConfigured();
  let response: Response | null = null;
  const cacheOptions = getPublicReadCache(path, options);
  const method = (options.method ?? "GET").toUpperCase();
  // GET é idempotente: tentativas curtas absorvem resets/timeout transitórios
  // sem repetir operações de escrita, RPCs ou consumo de créditos.
  const maxAttempts = method === "GET" ? 2 : 1;
  let lastNetworkError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      response = await fetch(`${blogConfig.supabaseUrl}/rest/v1/${path}`, {
        ...options,
        ...cacheOptions,
        signal: AbortSignal.timeout(8_000),
        headers: {
          apikey: blogConfig.serviceRoleKey,
          Authorization: `Bearer ${blogConfig.serviceRoleKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
          ...options.headers,
        },
      });
      if (response.ok || ![502, 503, 504].includes(response.status) || attempt === maxAttempts) break;
      await response.body?.cancel().catch(() => undefined);
    } catch (error) {
      lastNetworkError = error;
      if (attempt === maxAttempts) {
        throw new Error("Não foi possível conectar ao Supabase após novas tentativas. Tente novamente em instantes.");
      }
    }
    // Aumenta o intervalo entre tentativas para permitir a renovação de sockets
    // encerrados pelo gateway sem multiplicar chamadas de escrita.
    const retryDelays = [250];
    await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt - 1] ?? 1600));
  }

  if (!response) {
    throw new Error(lastNetworkError instanceof Error ? lastNetworkError.message : "Não foi possível conectar ao Supabase.");
  }
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase (${response.status}): ${detail}`);
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.text();
  if (!payload.trim()) return undefined as T;
  return JSON.parse(payload) as T;
}

export async function supabaseStorage(path: string, options: RequestInit) {
  assertBlogDatabaseConfigured();
  const response = await fetch(`${blogConfig.supabaseUrl}/storage/v1/${path}`, {
    ...options,
    signal: options.signal ?? AbortSignal.timeout(15_000),
    headers: {
      apikey: blogConfig.serviceRoleKey,
      Authorization: `Bearer ${blogConfig.serviceRoleKey}`,
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`Storage (${response.status}): ${await response.text()}`);
  return response;
}

export function publicStorageUrl(path: string) {
  return `${blogConfig.supabaseUrl}/storage/v1/object/public/${blogConfig.storageBucket}/${path}`;
}
