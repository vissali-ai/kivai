import { headers } from "next/headers";
import { listMusicArtists, listRecentMusicAlbums, listMusicGenres, listWeeklyHighlightAlbums } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { WeeklyHighlights } from "@/components/music/weekly-highlights";
import { MusicHomeSections } from "@/components/music/music-home-sections";
import { StreamingLatestNews } from "@/components/music/streaming-latest-news";
import { listPublishedPosts } from "@/lib/blog/repository";
import { filterIndexablePosts } from "@/lib/blog/indexing";

export default async function MusicPage() {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  const [highlights, albums, artists, genres, prefix, publishedNews] = await Promise.all([
    listWeeklyHighlightAlbums(14),
    listRecentMusicAlbums(90),
    listMusicArtists(),
    listMusicGenres(),
    getMusicPathPrefix(),
    host === "streaming.kivai.com.br" ? listPublishedPosts("kivai_streaming") : Promise.resolve([]),
  ]);
  const latestNews = filterIndexablePosts(publishedNews).slice(0, 4);
  const genreCounts: Record<string, number> = {};
  for (const artist of artists) {
    if (artist.genreId) genreCounts[artist.genreId] = (genreCounts[artist.genreId] ?? 0) + 1;
  }

  const albumItems = albums.map(album => ({
    id: album.id,
    slug: album.slug,
    title: album.title,
    coverUrl: album.coverUrl,
    artist: { name: album.artist.name, slug: album.artist.slug },
   ¶»§q«^