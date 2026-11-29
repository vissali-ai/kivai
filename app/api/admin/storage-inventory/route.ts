import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/blog/auth";
import { supabaseRest, supabaseStorage } from "@/lib/blog/supabase";
import { blogConfig } from "@/lib/blog/config";
import { deleteR2Object, getR2PublicUrl, listR2Objects, r2ObjectKeyFromPublicUrl } from "@/lib/music/r2";

export const dynamic = "force-dynamic";
const BUCKETS = ["blog-media", "hosted-favicons", "hosted-placeholders", "music-media", "social-snapshots", "support-attachments", "video-study-audio"] as const;
type Bucket = typeof BUCKETS[number];
type StoredObject = { name: string; size: number; updatedAt: string | null; url: string; bucket: string; provider: "supabase" | "r2" };

function safeKey(value: string) {
  const parts = value.split("/");
  if (!value || value.startsWith("/") || parts.some(part => !part || part === "." || part === ".." || part.includes("\\"))) return false;
  return true;
}

async function listSupabaseBucket(bucket: Bucket): Promise<StoredObject[]> {
  const found: StoredObject[] = [];
  async function visit(prefix: string, depth: number) {
    if (depth > 8) return;
    const response = await supabaseStorage(`object/list/${bucket}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 1000, offset: 0, sortBy: { column: "name", order: "asc" } }),
    });
    const rows = await response.json() as Array<{ name: string; id?: string | null; metadata?: { size?: number; contentLength?: number } | null; updated_at?: string; created_at?: string }>;
    for (const row of rows) {
      if (!row.name) continue;
      const name = prefix ? `${prefix}${row.name}` : row.name;
      if (!row.id && !row.metadata) {
        await visit(`${name}/`, depth + 1);
        continue;
      }
      const base = blogConfig.supabaseUrl.replace(/\/$/, "");
      found.push({
        name, size: Number(row.metadata?.size ?? row.metadata?.contentLength ?? 0),
        updatedAt: row.updated_at ?? row.created_at ?? null,
        url: `${base}/storage/v1/object/public/${bucket}/${name.split("/").map(encodeURIComponent).join("/")}`,
        bucket, provider: "supabase",
      });
    }
  }
  await visit("", 0);
  return found;
}

async function isReferenced(bucket: Bucket | "r2", name: string) {
  if (bucket === "blog-media") {
    return (await supabaseRest<Array<{ id: string }>>(`blog_media?select=id&storage_path=eq.${encodeURIComponent(name)}&limit=1`)).length > 0;
  }
  if (bucket === "music-media") {
    const url = `${blogConfig.supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/music-media/${name.split("/").map(encodeURIComponent).join("/")}`;
    const checks = await Promise.all([
      supabaseRest<Array<{ id: string }>>(`music_artists?select=id&photo_url=eq.${encodeURIComponent(url)}&limit=1`),
      supabaseRest<Array<{ id: string }>>(`music_artists?select=id&cover_url=eq.${encodeURIComponent(url)}&limit=1`),
      supabaseRest<Array<{ id: string }>>(`music_albums?select=id&cover_url=eq.${encodeURIComponent(url)}&limit=1`),
      supabaseRest<Array<{ id: string }>>(`music_genres?select=id&image_url=eq.${encodeURIComponent(url)}&limit=1`),
    ]);
    return checks.some(rows => rows.length > 0);
  }
  if (bucket === "social-snapshots") {
    const checks = await Promise.all([
      supabaseRest<Array<{ id: string }>>(`social_snapshots?select=id&storage_path=eq.${encodeURIComponent(name)}&limit=1`),
      supabaseRest<Array<{ id: string }>>(`social_analysis_exports?select=id&storage_path=eq.${encodeURIComponent(name)}&limit=1`),
    ]);
    return checks.some(rows => rows.length > 0);
  }
  if (bucket === "support-attachments") {
    return (await supabaseRest<Array<{ id: string }>>(`support_attachments?select=id&object_path=eq.${encodeURIComponent(name)}&limit=1`)).length > 0;
  }
  if (bucket === "video-study-audio") {
    return (await supabaseRest<Array<{ id: string }>>(`video_study_audio?select=id&storage_path=eq.${encodeURIComponent(name)}&limit=1`)).length > 0;
  }
  if (bucket === "r2") {
    const url = getR2PublicUrl(name);
    return (await supabaseRest<Array<{ id: string }>>(`music_tracks?select=id&audio_url=eq.${encodeURIComponent(url)}&limit=1`)).length > 0;
  }
  // Favicons/placeholders podem estar embutidos em páginas e configurações dinâmicas.
  // Sem uma relação explícita, a exclusão automática não é segura.
  return true;
}

export async function GET() {
  try {
    await assertAdminApi();
    const results = await Promise.allSettled(BUCKETS.map(listSupabaseBucket));
    const objects: StoredObject[] = [];
    const errors: string[] = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") objects.push(...result.value);
      else errors.push(`${BUCKETS[index]}: ${result.reason instanceof Error ? result.reason.message : "falha na consulta"}`);
    });
    let r2Status: "ok" | "error" = "ok";
    let r2Truncated = false;
    try {
      const r2 = await listR2Objects();
      r2Truncated = r2.truncated;
      objects.push(...r2.objects.map(item => ({ name: item.key, size: item.size, updatedAt: item.updatedAt || null, url: item.url, bucket: "R2", provider: "r2" as const })));
    } catch (error) {
      r2Status = "error";
      errors.push(`R2: ${error instanceof Error ? error.message : "falha na consulta"}`);
    }
    return NextResponse.json({
      objects: objects.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")),
      totals: { count: objects.length, bytes: objects.reduce((sum, item) => sum + item.size, 0), supabaseCount: objects.filter(item => item.provider === "supabase").length, r2Count: objects.filter(item => item.provider === "r2").length },
      errors, r2Status, r2Truncated,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha na consulta.";
    return NextResponse.json({ error: message }, { status: message === "Não autorizado." ? 401 : 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as { bucket?: string; name?: string; provider?: string; confirm?: string };
    const bucket = String(body.bucket ?? "");
    const name = String(body.name ?? "");
    const provider = String(body.provider ?? "");
    if (body.confirm !== "EXCLUIR DEFINITIVAMENTE") throw new Error("Confirmação inválida.");
    if (!safeKey(name)) throw new Error("Caminho de arquivo inválido.");
    if (provider === "r2") {
      if (bucket !== "R2" || !r2ObjectKeyFromPublicUrl(getR2PublicUrl(name))) throw new Error("Objeto R2 inválido.");
      if (await isReferenced("r2", name)) throw new Error("Arquivo vinculado a uma faixa musical. Exclua ou substitua a faixa pelo catálogo musical.");
      await deleteR2Object(name);
    } else {
      if (!BUCKETS.includes(bucket as Bucket)) throw new Error("Bucket não permitido.");
      const typedBucket = bucket as Bucket;
      if (await isReferenced(typedBucket, name)) throw new Error("Arquivo vinculado a um cadastro. Exclua ou substitua o conteúdo pelo módulo de origem para preservar os vínculos.");
      await supabaseStorage(`object/${typedBucket}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [name] }),
      });
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha na exclusão.";
    return NextResponse.json({ error: message }, { status: message === "Não autorizado." ? 401 : 400 });
  }
}
