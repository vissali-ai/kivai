import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { assertAdminApi } from "@/lib/blog/auth";
import { apiError } from "@/lib/blog/api";
import { supabaseRest } from "@/lib/blog/supabase";

type MusicKind = "album" | "artist";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const encode = encodeURIComponent;

function readKind(value: string | null): MusicKind {
  if (value === "album" || value === "artist") return value;
  throw new Error("Tipo de música inválido.");
}

function readId(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) throw new Error("Identificador musical inválido.");
  return value;
}

export async function GET(request: NextRequest) {
  try {
    await assertAdminApi();
    const params = request.nextUrl.searchParams;
    const kind = readKind(params.get("kind"));
    const id = readId(params.get("id"));
    const table = kind === "album" ? "music_albums" : "music_artists";
    const entities = await supabaseRest<Array<{ id: string }>>(
      `${table}?select=id&id=eq.${encode(id)}&limit=1`,
    );
    if (!entities.length) return NextResponse.json({ error: "Álbum ou artista não encontrado." }, { status: 404 });

    const [posts, associations] = await Promise.all([
      supabaseRest<Array<{ id: string; title: string; status: "draft" | "published" | "scheduled" }>>(
        "blog_posts?select=id,title,status&publication_target=eq.kivai_streaming&status=neq.archived&order=updated_at.desc",
      ),
      supabaseRest<Array<{ post_id: string }>>(
        `blog_post_music_recommendations?select=post_id&${kind}_id=eq.${encode(id)}&order=position.asc`,
      ),
    ]);
    return NextResponse.json(
      { posts, selectedPostIds: associations.map(row => row.post_id) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as { kind?: unknown; id?: unknown; postIds?: unknown };
    const kind = readKind(typeof body.kind === "string" ? body.kind : null);
    const id = readId(body.id);
    if (!Array.isArray(body.postIds) || body.postIds.some(value => typeof value !== "string" || !uuidPattern.test(value))) {
      throw new Error("Selecione matérias válidas.");
    }
    const postIds = [...new Set(body.postIds as string[])];
    if (postIds.length > 100) throw new Error("Selecione no máximo 100 matérias por associação.");

    const table = kind === "album" ? "music_albums" : "music_artists";
    const entities = await supabaseRest<Array<{ id: string }>>(
      `${table}?select=id&id=eq.${encode(id)}&limit=1`,
    );
    if (!entities.length) throw new Error("Álbum ou artista não encontrado.");

    const validPosts = postIds.length
      ? await supabaseRest<Array<{ id: string; slug: string }>>(
          `blog_posts?select=id,slug&publication_target=eq.kivai_streaming&status=neq.archived&id=in.(${postIds.map(encode).join(",")})`,
        )
      : [];
    if (validPosts.length !== postIds.length) throw new Error("Uma ou mais matérias não pertencem ao Streaming ou não estão disponíveis.");

    const existing = await supabaseRest<Array<{ post_id: string }>>(
      `blog_post_music_recommendations?select=post_id&${kind}_id=eq.${encode(id)}`,
    );
    const existingIds = new Set(existing.map(row => row.post_id));
    const additions = postIds.filter(postId => !existingIds.has(postId));
    if (additions.length) {
      await supabaseRest("blog_post_music_recommendations", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(additions.map(postId => ({
          post_id: postId,
          album_id: kind === "album" ? id : null,
          artist_id: kind === "artist" ? id : null,
          position: postIds.indexOf(postId),
        }))),
      });
    }

    const removals = [...existingIds].filter(postId => !postIds.includes(postId));
    if (removals.length) {
      await supabaseRest(
        `blog_post_music_recommendations?${kind}_id=eq.${encode(id)}&post_id=in.(${removals.map(encode).join(",")})`,
        { method: "DELETE", headers: { Prefer: "return=minimal" } },
      );
    }

    const affectedIds = [...new Set([...existingIds, ...postIds])];
    if (affectedIds.length) {
      const affectedPosts = await supabaseRest<Array<{ slug: string }>>(
        `blog_posts?select=slug&id=in.(${affectedIds.map(encode).join(",")})`,
      );
      for (const post of affectedPosts) revalidatePath(`/noticias/${post.slug}`);
    }
    revalidatePath("/noticias");
    return NextResponse.json({ ok: true, selectedPostIds: postIds });
  } catch (error) {
    return apiError(error);
  }
}
