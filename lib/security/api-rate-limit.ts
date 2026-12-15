import "server-only";

import { createHmac } from "node:crypto";
import { supabaseRest } from "@/lib/blog/supabase";

function fingerprint(value: string) {
  const secret = process.env.ADMIN_AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("API_RATE_LIMIT_SECRET_MISSING");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export async function consumeApiRateLimitKey(scope: string, identity: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (!/^[a-z0-9:_-]{2,80}$/.test(scope) || !identity || identity.length > 512 ||
      !Number.isInteger(limit) || limit < 1 || limit > 10000 ||
      !Number.isInteger(windowSeconds) || windowSeconds < 1 || windowSeconds > 86400) {
    throw new Error("INVALID_API_RATE_LIMIT_ARGUMENTS");
  }
  return supabaseRest<boolean>("rpc/kivai_consume_api_rate_limit", {
    method: "POST",
    body: JSON.stringify({ p_scope: scope, p_fingerprint: fingerprint(identity), p_limit: limit, p_window_seconds: windowSeconds }),
    headers: { "Cache-Control": "no-store" },
  });
}

export async function consumeApiRateLimit(request: Request, scope: string, limit: number, windowSeconds: number): Promise<boolean> {
  // Prefer Vercel's platform-provided client IP; fall back to standard proxy headers.
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip || ip.length > 128) return false;
  return consumeApiRateLimitKey(scope, ip, limit, windowSeconds);
}
