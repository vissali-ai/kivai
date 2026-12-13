import "server-only";

import { supabaseRest } from "@/lib/blog/supabase";

export type MusicArticleRecommendationIds = {
  albumId: string | null;
  artistId: string | null;
};

export async function listMusicArticleRecommendationIds(postId: string): Promise<MusicArticleRecommendationIds[]> {
  if (!postId) return [];
  const rows = await supabaseRest<Array<{ album_id: string | null; artist_id: string | null }>>(
    `blog_post_music_recommendations?select=album_id,artist_id&post_id=eq.${encodeURIComponent(postId)}&order=position.asc`,
    { allowMissingConfig: true },
  );
  return rows.map(row => ({ albumId: row.album_id, artistId: row.artist_id }));
}
