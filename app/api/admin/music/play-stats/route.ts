import { NextRequest, NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/blog/auth";
import { apiError } from "@/lib/blog/api";
import { supabaseRest } from "@/lib/blog/supabase";

type Stats = { lifetimeTotal: number; periodTotal: number; last30Days: number; last90Days: number; trackingSince: string | null; monthly: Array<{ month: string; plays: number }>; topArtists: Array<{ id: string; name: string; plays: number }>; topGenres: Array<{ id: string; name: string; plays: number }> };

export async function GET(request: NextRequest) {
  try {
    await assertAdminApi();
    const requested = request.nextUrl.searchParams.get("period") || "all";
    const days = requested === "all" ? 0 : requested === "90" ? 90 : 30;
    const stats = await supabaseRest<Stats>("rpc/get_music_play_stats", {
      method: "POST",
      body: JSON.stringify({ p_days: days }),
      headers: { "Cache-Control": "no-store" },
    });
    return NextResponse.json(stats, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
