import { NextResponse } from "next/server";
import { supabaseRest } from "@/lib/blog/supabase";
import { consumeApiRateLimit } from "@/lib/security/api-rate-limit";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > 1024) {
      return NextResponse.json({ error: "Solicitação muito grande." }, { status: 413, headers: { "Cache-Control": "no-store" } });
    }
    if (!(await consumeApiRateLimit(request, "music:play", 60, 60))) {
      return NextResponse.json({ error: "Muitas reproduções em pouco tempo. Aguarde um instante." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
    }
    const body = await request.json() as { trackId?: string };
    const trackId = String(body.trackId ?? "");
    if (!uuid.test(trackId)) return NextResponse.json({ error: "Faixa inválida." }, { status: 400 });
    const count = await supabaseRest<number>("rpc/record_music_play", {
      method: "POST",
      body: JSON.stringify({ p_track_id: trackId }),
      headers: { "Cache-Control": "no-store" },
    });
    return NextResponse.json({ playCount: Number(count ?? 0) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível registrar a reprodução." }, { status: 500 });
  }
}
