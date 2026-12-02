import Link from "next/link";
import Image from "next/image";
import { listMusicArtists, listRecentMusicAlbums, listMusicGenres, listWeeklyHighlightAlbums } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { getMusicGenreIcon } from "@/lib/music/genre-icon";

export default async function MusicPage() {
  const [highlightAlbums, recentAlbums, artists, genres, pathPrefix] = await Promise.all([
    listWeeklyHighlightAlbums(14),
    listRecentMusicAlbums(8),
    listMusicArtists(),
    listMusicGenres(),
    getMusicPathPrefix(),
  ]);
  const genreCounts = new Map<string, number>();
  for (const artist of artists) {
    if (artist.genreId) genreCounts.set(artist.genreId, (genreCounts.get(artist.genreId) ?? 0) + 1);
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6 sm:pt-20">
      <div className="mx-auto max-w-6xl">
        <section className="mt-4">
          <div className="mb-4"><h2 className="text-2xl font-semibold">Destaques da Semana</h2></div>
          {highlightAlbums.length ? (
            <div aria-label="Destaques da Semana" className="grid grid-cols-1 gap-3 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-7 sm:gap-4">
              {highlightAlbums.map((album, index) => {
                const styles = [
                  "border-violet-400/40 bg-gradient-to-br from-violet-950 via-violet-800 to-indigo-700",
                  "border-amber-300/50 bg-gradient-to-br from-amber-950 via-orange-800 to-rose-700",
                  "border-cyan-300/40 bg-gradient-to-br from-slate-950 via-cyan-900 to-blue-700",
                  "border-fuchsia-300/40 bg-gradient-to-br from-fuchsia-950 via-purple-800 to-pink-700",
                  "border-emerald-300/40 bg-gradient-to-br from-emerald-950 via-teal-800 to-cyan-700",
                  "border-rose-300/40 bg-gradient-to-br from-rose-950 via-red-800 to-orange-700",
                  "border-sky-300/40 bg-gradient-to-br from-sky-950 via-blue-800 to-indigo-700",
                  "border-lime-300/40 bg-gradient-to-br from-lime-950 via-green-800 to-emerald-700",
                  "border-pink-300/40 bg-gradient-to-br from-pink-950 via-rose-800 to-red-700",
                  "border-indigo-300/40 bg-gradient-to-br from-indigo-950 via-blue-900 to-slate-700",
                  "border-orange-300/40 bg-gradient-to-br from-orange-950 via-amber-800 to-yellow-700",
                  "border-teal-300/40 bg-gradient-to-br from-teal-950 via-emerald-800 to-green-700",
                  "border-purple-300/40 bg-gradient-to-br from-purple-950 via-fuchsia-800 to-violet-700",
                  "border-blue-300/40 bg-gradient-to-br from-blue-950 via-indigo-800 to-violet-700",
                ];
                return (
                  <Link key={album.id} href={musicPath(pathPrefix, album.artist.slug, album.slug)} className={`group relative flex min-h-[104px] items-center gap-3 overflow-hidden rounded-2xl border p-3 text-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${styles[index % styles.length]}`}>
                    <span aria-hidden="true" className="absolute -right-5 -top-8 size-28 rounded-full border-[12px] border-white/20 opacity-30" />
                    <span className="relative size-[76px] shrink-0 overflow-hidden rounded-xl bg-black/20 shadow-lg ring-1 ring-white/25">
                      {album.coverUrl ? <Image src={album.coverUrl} alt={`Capa do álbum ${album.title}`} fill sizes="76px" className="object-cover transition-transform duration-500 group-hover:scale-110" /> : null}
                    </span>
                    <span className="relative min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold uppercase tracking-[.14em] text-white/70">{album.artist.name}</span>
                      <span className="mt-1 block line-clamp-2 text-sm font-bold leading-tight sm:text-base">{album.title}</span>
                      <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/75">Ouvir álbum <span aria-hidden="true">↗</span></span>
                    </span>
                    <span aria-hidden="true" className="relative ml-auto grid size-8 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-lg backdrop-blur transition group-hover:scale-110 group-hover:bg-white/20">▶</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </section>

        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div><h2 className="text-2xl font-semibold">Mais recentes</h2></div>
            <Link
              href={musicPath(pathPrefix, "lancamentos")}
              className="shrink-0 text-sm font-semibold text-primary transition hover:underline"
            >
              Ver mais
            </Link>
          </div>
          {recentAlbums.length ? (
            <div aria-label="Álbuns recentes" className="-mx-4 flex snap-x snap-proximity touch-pan-x gap-3 overflow-x-auto overscroll-x-contain scroll-smooth px-4 pb-4 music-desktop-scroll [-webkit-overflow-scrolling:touch] sm:mx-0 sm:gap-4 sm:px-0">
              {recentAlbums.map(album => (
                <article key={`${album.id}-${album.artist.slug}`} dir="ltr" className="group w-[38vw] max-w-[156px] shrink-0 snap-start sm:w-[168px] sm:max-w-none">
                  <Link href={musicPath(pathPrefix, album.artist.slug, album.slug)} className="block">
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
                      {album.coverUrl ? <Image src={album.coverUrl} alt={`Capa do álbum ${album.title}`} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition-transform group-hover:scale-[1.03]" /> : null}
                    </div>
                    <h3 className="mt-1 truncate text-[13px] font-semibold sm:text-[15px]">{album.title}</h3>
                  </Link>
                  <Link href={musicPath(pathPrefix, album.artist.slug)} className="mt-0.5 block truncate text-[12px] text-muted-foreground hover:text-primary hover:underline sm:text-[13px]">{album.artist.name}</Link>
                </article>
              ))}
              <article dir="ltr" className="w-[38vw] max-w-[156px] shrink-0 snap-start sm:w-[168px] sm:max-w-none">
                <Link
                  href={musicPath(pathPrefix, "lancamentos")}
                  aria-label="Ver todos os álbuns"
                  className="flex aspect-square flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-primary/50 bg-primary/[0.04] text-primary transition-colors hover:border-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-2xl font-light" aria-hidden="true">→</span>
                  <span className="text-sm font-semibold">Ver mais</span>
                </Link>
                <p className="mt-1 truncate text-[12px] text-muted-foreground sm:text-[13px]">Todos os álbuns</p>
              </article>
            </div>
          ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Novos lançamentos serão exibidos aqui.</p>}
        </section>

        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div><h2 className="text-2xl font-semibold">Artistas</h2></div>
            {artists.length > 10 ? (
              <Link href={musicPath(pathPrefix, "artistas")} className="shrink-0 text-sm font-semibold text-primary transition hover:underline">Ver mais</Link>
            ) : null}
          </div>
          {artists.length ? (
            <div aria-label="Artistas" className="-mx-4 flex snap-x snap-proximity touch-pan-x gap-3 overflow-x-auto overscroll-x-contain scroll-smooth px-4 pb-4 music-desktop-scroll [-webkit-overflow-scrolling:touch] sm:mx-0 sm:gap-4 sm:px-0">
              {artists.slice(0, 10).map(artist => (
                <Link key={artist.id} href={musicPath(pathPrefix, artist.slug)} className="group w-[30vw] max-w-[124px] shrink-0 snap-start sm:w-[140px] sm:max-w-none">
                  <div className="relative aspect-square overflow-hidden rounded-full bg-muted">
                    {artist.photoUrl ? <Image src={artist.photoUrl} alt={artist.name} fill sizes="(max-width: 640px) 30vw, 140px" className="object-cover transition-transform group-hover:scale-[1.03]" /> : <span className="flex h-full w-full items-center justify-center text-3xl font-semibold text-muted-foreground">{artist.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}</span>}
                  </div>
                  <h3 className="mt-2 truncate text-center text-[13px] font-semibold sm:text-[15px]">{artist.name}</h3>
                </Link>
              ))}
              {artists.length > 10 ? (
                <Link
                  href={musicPath(pathPrefix, "artistas")}
                  aria-label="Ver todos os artistas"
                  className="flex w-[30vw] max-w-[124px] shrink-0 snap-start flex-col items-center justify-center gap-3 sm:w-[140px] sm:max-w-none"
                >
                  <span className="flex aspect-square w-full items-center justify-center rounded-full border border-dashed border-primary/50 bg-primary/[0.04] text-primary transition-colors hover:border-primary hover:bg-primary/10">
                    <span className="grid size-11 place-items-center rounded-full bg-primary/10 text-2xl font-light" aria-hidden="true">→</span>
                  </span>
                  <span className="text-center text-[13px] font-semibold text-primary sm:text-[15px]">Ver mais</span>
                </Link>
              ) : null}
            </div>
          ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Artistas serão exibidos aqui.</p>}
        </section>

        <section id="estilos-musicais" className="mt-12 scroll-mt-24">
          <div className="mb-4"><h2 className="text-2xl font-semibold">Estilos musicais</h2><p className="mt-1 text-sm text-muted-foreground">Explore artistas por gênero musical.</p></div>
          {genres.length ? (
            <div aria-label="Estilos musicais" className="-mx-4 flex snap-x snap-proximity touch-pan-x gap-2.5 overflow-x-auto overscroll-x-contain scroll-smooth px-4 pb-4 music-desktop-scroll [-webkit-overflow-scrolling:touch] sm:mx-0 sm:gap-3 sm:px-0">
              {genres.map(genre => {
                const GenreIcon = getMusicGenreIcon(genre.name);
                const count = genreCounts.get(genre.id) ?? 0;
                return (
                  <Link key={genre.id} href={musicPath(pathPrefix, "estilo", genre.slug)} className="group flex w-[138px] shrink-0 snap-start flex-col items-start gap-1.5 rounded-xl border border-border bg-card p-2.5 transition-colors hover:border-primary/40 hover:bg-muted/40 sm:w-[150px]">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                      <GenreIcon className="size-[18px]" strokeWidth={1.65} />
                    </span>
                    <span className="min-w-0">
                      <span className="block w-full truncate text-[13px] font-medium">{genre.name}</span>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">{count} {count === 1 ? "artista" : "artistas"}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Os estilos musicais serão publicados em breve.</p>}
        </section>
      </div>
    </main>
  );
}
