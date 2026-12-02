"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MusicArtist, MusicGenre } from "@/lib/music/types";
import { getMusicGenreIcon } from "@/lib/music/genre-icon";

type AlbumItem = {
  id: string;
  slug: string;
  title: string;
  coverUrl: string;
  artist: { name: string; slug: string };
  href: string;
  artistHref: string;
};
type ArtistItem = MusicArtist & { href: string };
type GenreItem = MusicGenre & { href: string; artistCount: number };
type Props = {
  albums: AlbumItem[];
  artists: ArtistItem[];
  genres: GenreItem[];
  allAlbumsHref: string;
  allArtistsHref: string;
  allGenresHref: string;
};

const PAGE_SIZE = 9;
const MAX_PAGES = 10;

function SectionHeader({ title, page, pages, previous, next }: {
  title: string; page: number; pages: number; previous: () => void; next: () => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="truncate text-xl font-semibold sm:text-2xl">{title}</h2>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{page}/{pages}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={previous} disabled={page <= 1} aria-label={`Página anterior: ${title}`}
          className="grid size-11 touch-manipulation place-items-center rounded-full border border-border bg-background text-foreground shadow-sm transition-colors hover:bg-muted active:scale-95 disabled:opacity-35 sm:size-10">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={next} disabled={page >= pages} aria-label={`Próxima página: ${title}`}
          className="grid size-11 touch-manipulation place-items-center rounded-full border border-border bg-background text-foreground shadow-sm transition-colors hover:bg-muted active:scale-95 disabled:opacity-35 sm:size-10">
          <ChevronRight className="size-5" />
        </button>
      </div>
    </div>
  );
}

function PageLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={className}>{children}</Link>;
}

export function MusicHomeSections({ albums, artists, genres, allAlbumsHref, allArtistsHref, allGenresHref }: Props) {
  const [albumPage, setAlbumPage] = useState(1);
  const [artistPage, setArtistPage] = useState(1);
  const [genrePage, setGenrePage] = useState(1);
  const pageCount = (length: number) => Math.max(1, Math.min(MAX_PAGES, Math.ceil(length / PAGE_SIZE)));
  const albumPages = pageCount(albums.length);
  const artistPages = pageCount(artists.length);
  const genrePages = pageCount(genres.length);
  const visibleAlbums = albums.slice((albumPage - 1) * PAGE_SIZE, albumPage * PAGE_SIZE);
  const visibleArtists = artists.slice((artistPage - 1) * PAGE_SIZE, artistPage * PAGE_SIZE);
  const visibleGenres = genres.slice((genrePage - 1) * PAGE_SIZE, genrePage * PAGE_SIZE);
  const showMoreAlbums = albumPage === albumPages && (albums.length > albumPage * PAGE_SIZE || albumPages === MAX_PAGES);
  const showMoreArtists = artistPage === artistPages && (artists.length > artistPage * PAGE_SIZE || artistPages === MAX_PAGES);
  const showMoreGenres = genrePage === genrePages && (genres.length > genrePage * PAGE_SIZE || genrePages === MAX_PAGES);

  return (
    <>
      <section className="mt-10 sm:mt-12">
        <SectionHeader title="Mais recentes" page={albumPage} pages={albumPages}
          previous={() => setAlbumPage(p => Math.max(1, p - 1))}
          next={() => setAlbumPage(p => Math.min(albumPages, p + 1))} />
        {albums.length ? (
          <div aria-label="Álbuns recentes" className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x [scrollbar-width:thin] sm:grid sm:grid-cols-5 sm:gap-x-3.5 sm:overflow-visible sm:pb-0 lg:grid-cols-9">
            {visibleAlbums.map(album => (
              <article key={album.id + "-" + album.artist.slug} className="group w-[38%] min-w-[38%] snap-start sm:w-auto sm:min-w-0">
                <PageLink href={album.href} className="block">
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                    {album.coverUrl ? <Image src={album.coverUrl} alt={`Capa do álbum ${album.title}`} fill sizes="(max-width:640px) 38vw, 11vw" className="object-cover transition-transform group-hover:scale-[1.03]" /> : null}
                  </div>
                  <h3 className="mt-1.5 truncate text-xs font-semibold sm:text-[13px]">{album.title}</h3>
                </PageLink>
                <PageLink href={album.artistHref} className="mt-0.5 block truncate text-[11px] text-muted-foreground hover:text-primary hover:underline sm:text-xs">{album.artist.name}</PageLink>
              </article>
            ))}
            {showMoreAlbums ? <PageLink href={allAlbumsHref} className="flex w-[38%] min-w-[38%] snap-start items-center justify-center rounded-lg border border-dashed border-primary/50 bg-primary/[0.04] text-sm font-semibold text-primary sm:w-auto sm:min-w-0">Ver mais</PageLink> : null}
          </div>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Novos lançamentos serão exibidos aqui.</p>}
      </section>

      <section className="mt-10 sm:mt-12">
        <SectionHeader title="Artistas" page={artistPage} pages={artistPages}
          previous={() => setArtistPage(p => Math.max(1, p - 1))}
          next={() => setArtistPage(p => Math.min(artistPages, p + 1))} />
        {artists.length ? (
          <div aria-label="Artistas" className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 touch-pan-x [scrollbar-width:thin] sm:grid sm:grid-cols-5 sm:gap-x-3.5 sm:overflow-visible sm:pb-0 lg:grid-cols-9">
            {visibleArtists.map(artist => (
              <PageLink key={artist.id} href={artist.href} className="group w-[38%] min-w-[38%] snap-start sm:w-auto sm:min-w-0">
                <div className="relative mx-auto aspect-square w-[88%] overflow-hidden rounded-full bg-muted">
                  {artist.photoUrl ? <Image src={artist.photoUrl} alt={artist.name} fill sizes="(max-width:640px) 34vw, 11vw" className="object-cover transition-transform group-hover:scale-[1.03]" /> : <span className="flex h-full w-full items-center justify-center text-3xl font-semibold text-muted-foreground">{artist.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}</span>}
                </div>
                <h3 className="mt-2 truncate text-center text-xs font-semibold sm:text-[13px]">{artist.name}</h3>
              </PageLink>
            ))}
            {showMoreArtists ? <PageLink href={allArtistsHref} className="flex w-[38%] min-w-[38%] snap-start flex-col items-center justify-center gap-2 text-center text-sm font-semibold text-primary"><span className="aspect-square w-[88%] rounded-full border border-dashed border-primary/50 bg-primary/[0.04]" /><span>Ver mais</span></PageLink> : null}
          </div>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Artistas serão exibidos aqui.</p>}
      </section>

      <section id="estilos-musicais" className="mt-10 scroll-mt-24 sm:mt-12">
        <SectionHeader title="Estilos musicais" page={genrePage} pages={genrePages}
          previous={() => setGenrePage(p => Math.max(1, p - 1))}
          next={() => setGenrePage(p => Math.min(genrePages, p + 1))} />
        {genres.length ? (
          <div aria-label="Estilos musicais" className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3 lg:grid-cols-9">
            {visibleGenres.map(genre => {
              const Icon = getMusicGenreIcon(genre.name);
              return <PageLink key={genre.id} href={genre.href} className="group flex min-w-0 flex-col items-start gap-1.5 rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/40">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"><Icon className="size-4" strokeWidth={1.65} /></span>
                <span className="block w-full truncate text-xs font-medium sm:text-[13px]">{genre.name}</span>
                <span className="text-[10px] text-muted-foreground">{genre.artistCount} {genre.artistCount === 1 ? "artista" : "artistas"}</span>
              </PageLink>;
            })}
            {showMoreGenres ? <PageLink href={allGenresHref} className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-primary/50 bg-primary/[0.04] text-sm font-semibold text-primary">Ver mais</PageLink> : null}
          </div>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Os estilos musicais serão publicados em breve.</p>}
      </section>
    </>
  );
}
