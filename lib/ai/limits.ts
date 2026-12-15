import "server-only";
import { consumeApiRateLimitKey } from "@/lib/security/api-rate-limit";

// Credits remain the billing control; this is an additional per-account burst guard.
export async function reserveAiRequest(userId: string): Promise<boolean> {
  return consumeApiRateLimitKey("ai:user", userId, 10, 60);
}
