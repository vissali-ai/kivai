import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/blog/auth";
import { blogConfig } from "@/lib/blog/config";
import { supabaseRest } from "@/lib/blog/supabase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const allowedActions = new Set(["expired_news_cache", "expired_oauth_states", "stale_news_rate_limits"]);

export async function GET() {
  try {
    await assertAdminApi();
    const [inventory, cleanup, audit] = await Promise.all([
      supabaseRest<unknown>("rpc/kivai_admin_data_inventory", { method: "POST", body: "{}" }),
      supabaseRest<unknown>("rpc/kivai_admin_data_cleanup_preview", { method: "POST", body: "{}" }),
      supabaseRest<Array<{ id: number; actor_email: string; action: string; target: string; details: Record<string, unknown>; created_at: string }>>(
        "kivai_admin_data_audit?select=id,actor_email,action,target,details,created_at&order=created_at.desc&limit=30"
      ),
    ]);
    return NextResponse.json({ inventory, cleanup, audit }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível consultar a governança de dados.";
    return NextResponse.json({ error: message }, { status: message === "Não autorizado." ? 401 : 503, headers });
  }
}

export async function POST(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as { action?: string; confirmation?: string };
    const action = String(body.action ?? "");
    if (!allowedActions.has(action)) return NextResponse.json({ error: "Operação não permitida." }, { status: 400, headers });
    if (body.confirmation !== "CONFIRMAR LIMPEZA") {
      return NextResponse.json({ error: "Digite CONFIRMAR LIMPEZA para autorizar esta operação." }, { status: 400, headers });
    }
    const result = await supabaseRest<{ ok: boolean; removed: number; target: string; batchLimit: number }>(
      "rpc/kivai_admin_data_cleanup",
      { method: "POST", body: JSON.stringify({ p_action: action, p_actor_email: blogConfig.adminEmail }) }
    );
    return NextResponse.json(result, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha na limpeza.";
    return NextResponse.json({ error: message }, { status: message === "Não autorizado." ? 401 : 400, headers });
  }
}
