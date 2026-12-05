import { NextResponse } from "next/server";
import { listMusicGenres } from "@/lib/music/repository";

export const runtime = "nodejs";

export async function GET() {
  try {
    const genres = await listMusicGenres();
    return NextResponse.json({ genres }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar os gêneros musicais." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
