"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MusicArtist, MusicGenre } from "@/lib/music/types";
import { getMusicGenreIcon } from "@/lib/music/genre-icon";
import { MusicEntitySave, MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";

type AlbumItem = {
  id: string;
  slug: string;
  title: string;
  coverUrl: string;
  artist: { name: string; slug: string };
  href: string;
  artistHref: string;
  releaseType: "ep" | "music";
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

const PAGE_SIZE = 5;
const MAX_PAGES = 10;

function SectionHeader({ title, page, pages, previous, next, actionHref }: {
  title: string; page: number; pages: number; previous: () => void; next: () => void; actionHref?: string;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2"><h2 className="min-w-0 truncate text-xl font-semibold md:text-2xl">{title}</h2>{actionHref ? <PageLink href={actionHref} className="shrink-0 text-xs font-semibold text-primary hover:underline md:text-sm">Ver todos</PageLink> : null}</div>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={previous} disabled={page <= 1} aria-label={`Página anterior: ${title}`}
          className="grid size-11 touch-manipulation place-items-center rounded-full border border-[#FFED15] bg-[#FFED15] text-[#3B0B4D] shadow-md shadow-[#FFED15]/25 transition-all hover:scale-105 hover:bg-[#F5DF00] hover:border-[#F5DF00] active:scale-95 disabled:cursor-not-allowed disabled:border-[#FFED15]/35 disabled:bg-[#FFED15]/35 disabled:text-[#3B0B4D]/65 disabled:shadow-none md:size-10">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={next} disabled={page >= pages} aria-label={`Próxima página: ${title}`}
          className="grid size-11 touch-manipulation place-items-center rounded-full border border-[#FFED15] bg-[#FFED15] text-[#3B0B4D] shadow-md shadow-[#FFED15]/25 transition-all hover:scale-105 hover:bg-[#F5DF00] hover:border-[#F5DF00] active:scale-95 disabled:cursor-not-allowed disabled:border-[#FFED15]/35 disabled:bg-[#FFED15]/35 disabled:text-[#3B0B4D]/65 disabled:shadow-none md:size-10">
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
  const albumPageSize = 4;
  const artistPageSize = 4;
  const genrePageSize = 9;
  const pageCount = (length: number, size = PAGE_SIZE) => Math.max(1, Math.min(MAX_PAGES, Math.ceil(length / size)));
  const albumPages = pageCount(albums.length, albumPageSize);
  const artistPages = pageCount(artists.length, artistPageSize);
  const genrePages = pageCount(genres.length, genrePageSize);
  const visibleAlbums = albums.slice((albumPage - 1) * albumPageSize, albumPage * albumPageSize);
  const visibleArtists = artists.slice((artistPage - 1) * artistPageSize, artistPage * artistPageSize);
  const visibleGenres = genres.slice((genrePage - 1) * genrePageSize, genrePage * genrePageSize);
  const showMoreAlbums = albumPage === albumPages && (albums.length > albumPage * albumPageSize || albumPages === MAX_PAGES);
  const showMoreArtists = artistPage === artistPages && (artists.length > artistPage * artistPageSize || artistPages === MAX_PAGES);
  const showMoreGenres = genrePage === genrePages && (genres.length > genrePage * genrePageSize || genrePages === MAX_PAGES);

  return (
    <>
      <section className="mt-10 md:mt-12">
        <SectionHeader title="Mais recentes" page={albumPage} pages={albumPages}
          previous={() => setAlbumPage(p => Math.max(1, p - 1))}
          next={() => setAlbumPage(p => Math.min(albumPages, p + 1))} />
        {albums.length ? (
          <div aria-label="Álbuns recentes" className="grid grid-cols-4 gap-3 md:grid-cols-4 md:gap-5">
            {visibleAlbums.map(album => (
              <article key={album.id + "-" + album.artist.slug} className="group min-w-0">
                <div className="relative">
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                    <PageLink href={album.href} className="absolute inset-0 block">
                      {album.coverUrl ? <Image src={album.coverUrl} alt={"Capa do álbum " + album.title} fill sizes="(max-width:640px) 19vw, 11vw" className="object-cover transition-transform group-hover:scale-[1.03]" /> : null}
                    </PageLink>
                    <div className="absolute left-2 top-2 z-10"><MusicAlbumSave albumId={album.id} albumTitle={album.title} compact /></div>
                    <span className="absolute right-2 top-2 z-10 rounded-full border border-white/20 bg-black/75 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-white shadow-sm">{album.releaseType === "ep" ? "EP" : "Música"}</span>
                    <div className="hidden md:block">
                      <AlbumPlayButton artistSlug={album.artist.slug} albumSlug={album.slug} albumTitle={album.title} artistName={album.artist.name} coverUrl={album.coverUrl} />
                    </div>
                  </div>
                  <div className="flex justify-end md:hidden">
                    <AlbumPlayButton mobileOutside artistSlug={album.artist.slug} albumSlug={album.slug} albumTitle={album.title} artistName={album.artist.name} coverUrl={album.coverUrl} />
                  </div>
                  <PageLink href={album.href} className="mt-1.5 block truncate text-sm font-semibold md:text-base">{album.title}</PageLink>
                </div>
                <PageLink href={album.artistHref} className="mt-0.5 block truncate text-xs text-muted-foreground hover:text-primary hover:underline md:text-sm">{album.artist.name}</PageLink>
              </article>
            ))}
          </div>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Novos lançamentos serão exibidos aqui.</p>}
        {showMoreAlbums ? <PageLink href={allAlbumsHref} className="mt-3 flex justify-center text-sm font-semibold text-primary hover:underline">Ver mais álbuns</PageLink> : null}
      </section>

      <section className="mt-10 md:mt-12">
        <SectionHeader title="Artistas" page={artistPage} pages={artistPages} actionHref={allArtistsHref}
          previous={() => setArtistPage(p => Math.max(1, p - 1))}
          next={() => setArtistPage(p => Math.min(artistPages, p + 1))} />
        {artists.length ? (
          <div aria-label="Artistas" className="grid grid-cols-4 gap-3 md:grid-cols-4 md:gap-5">
            {visibleArtists.map(artist => (
              <div key={artist.id} className="group min-w-0"><PageLink href={artist.href} className="block min-w-0">
                <div className="relative mx-auto aspect-square w-[92%] overflow-hidden rounded-full bg-muted">
                  {artist.photoUrl ? <Image src={artist.photoUrl} alt={artist.name} fill sizes="(max-width:640px) 17vw, 11vw" className="object-cover transition-transform group-hover:scale-[1.03]" /> : <span className="flex h-full w-full items-center justify-center text-3xl font-semibold text-muted-foreground">{artist.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}</span>}
                  <div className="absolute left-2 top-2 z-10"><MusicEntitySave kind="artist" entityId={artist.id} entityTitle={artist.name} compact /></div>
                </div>
                <h3 className="mt-2 truncate text-center text-sm font-semibold md:text-base">{artist.name}</h3>
              </PageLink>
              </div>
            ))}
          </div>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Artistas serão exibidos aqui.</p>}
      </section>

      <section id="estilos-musicais" className="mt-10 scroll-mt-24 md:mt-12">
        <SectionHeader title="Estilos musicais" page={genrePage} pages={genrePages}
          previous={() => setGenrePage(p => Math.max(1, p - 1))}
          next={() => setGenrePage(p => Math.min(genrePages, p + 1))} />
        {genres.length ? (
          <div aria-label="Estilos musicais" className="grid grid-cols-3 gap-1.5 md:grid-cols-5 md:gap-3 lg:grid-cols-9">
            {visibleGenres.map(genre => {
              const Icon = getMusicGenreIcon(genre.name);
              return <div key={genre.id} className="group relative flex min-w-0 flex-col rounded-lg border border-border bg-card p-1.5 pt-9 transition-colors hover:border-primary/40 hover:bg-muted/40 md:p-3 md:pt-10"><div className="absolute left-1.5 top-1.5 z-10 md:left-2 md:top-2"><MusicEntitySave kind="genre" entityId={genre.id} entityTitle={genre.name} compact /></div><PageLink href={genre.href} className="flex min-w-0 items-center gap-1 md:flex-col md:items-start md:gap-1.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary md:size-8"><Icon className="size-3 md:size-4" strokeWidth={1.65} /></span>
                <span className="block min-w-0"><span className="block truncate text-[10px] font-medium leading-tight md:text-[13px]">{genre.name}</span><span className="mt-0.5 block truncate text-[9px] leading-tight text-muted-foreground md:text-[10px]">{genre.artistCount} {genre.artistCount === 1 ? "artista" : "artistas"}</span></span>
              </PageLink></div>;
            })}
            {showMoreGenres ? <PageLink href={allGenresHref} className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-primary/50 bg-primary/[0.04] text-sm font-semibold text-primary">Ver mais</PageLink> : null}
          </div>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Os estilos musicais serão publicados em breve.</p>}
      </section>
    </>
  );
}
