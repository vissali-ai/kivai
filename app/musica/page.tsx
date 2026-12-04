import { headers } from "next/headers";
import { listMusicArtists, listRecentMusicAlbums, listMusicGenres, listWeeklyHighlightAlbums } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { WeeklyHighlights } from "@/components/music/weekly-highlights";
import { MusicHomeSections } from "@/components/music/music-home-sections";
import { StreamingLatestNews } from "@/components/music/streaming-latest-news";
import { MusicArtistPromo } from "@/components/music/music-artist-promo";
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
    href: musicPath(prefix, album.artist.slug, album.slug),
    artistHref: musicPath(prefix, album.artist.slug),
  }));
  const artistItems = artists.map(artist => ({
    ...artist,
    href: musicPath(prefix, artist.slug),
  }));
  const genreItems = genres.map(genre => ({
    ...genre,
    href: musicPath(prefix, "estilo", genre.slug),
    artistCount: genreCounts[genre.id] ?? 0,
  }));

  return (
    <main className="bg-background px-4 pb-28 pt-32 text-foreground sm:px-6 sm:pt-20">
      <div className="mx-auto max-w-6xl">
        {highlights.length ? (
          <section className="relative mt-2 overflow-hidden rounded-2xl border border-violet-300/40 bg-gradient-to-br from-[#21113d] via-[#29134b] to-[#17152f] p-3 shadow-[0_14px_45px_rgba(71,35,125,0.18)] sm:mt-4 sm:rounded-3xl sm:p-5">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-violet-500/15 blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="relative mb-3 flex items-center gap-2.5 sm:mb-4">
              <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">Recomendados</h2>
              <span className="ml-auto h-px flex-1 bg-gradient-to-r from-violet-200/55 to-transparent" />
            </div>
            <div className="relative">
              <WeeklyHighlights albums={highlights.map(album => ({
                ...album,
                href: musicPath(prefix, album.artist.slug, album.slug),
                highlightNumber: 0,
              }))} />
            </div>
          </section>
        ) : null}
        <MusicHomeSections
          albums={albumItems}
          artists={artistItems}
          genres={genreItems}
          allAlbumsHref={musicPath(prefix, "lancamentos")}
          allArtistsHref={musicPath(prefix, "artistas")}
          allGenresHref={musicPath(prefix, "estilos")}
        />
        <MusicArtistPromo href={musicPath(prefix, "divulgue-sua-musica")} coverUrls={highlights.slice(0, 3).map(album => album.coverUrl).filter(Boolean)} />
        {host === "streaming.kivai.com.br" ? <StreamingLatestNews posts={latestNews} /> : null}
      </div>
    </main>
  );
}
