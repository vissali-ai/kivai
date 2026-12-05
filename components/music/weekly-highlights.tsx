"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MusicAlbumListingItem } from "@/lib/music/repository";
import { MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";

type Props = {
  albums: Array<MusicAlbumListingItem & { href: string; highlightNumber: number }>;
};

const MOBILE_PAGE_SIZE = 4;

export function WeeklyHighlights({ albums }: Props) {
  const [mobilePage, setMobilePage] = useState(0);
  const mobilePages = Math.max(1, Math.ceil(albums.length / MOBILE_PAGE_SIZE));
  const mobileAlbums = albums.slice(mobilePage * MOBILE_PAGE_SIZE, (mobilePage + 1) * MOBILE_PAGE_SIZE);

  function renderAlbum(album: (typeof albums)[number]) {
    return (
      <article key={album.id} className="group relative aspect-square min-w-0 overflow-hidden rounded-lg border border-violet-100/35 bg-[#211936] shadow-[0_3px_12px_rgba(0,0,0,0.24)] ring-1 ring-white/10 transition duration-200 hover:-translate-y-0.5 hover:border-amber-200/60 md:rounded-xl">
        <Link href={album.href} aria-label={`${album.title} — ${album.artist.name}`} className="absolute inset-0">
          {album.coverUrl ? <Image src={album.coverUrl} alt={`Capa do álbum ${album.title}`} fill sizes="(max-width:640px) 46vw, (max-width:1024px) 24vw, 14vw" className="object-cover transition-transform duration-300 group-hover:scale-105" /> : <span className="absolute inset-0 bg-muted" />}
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#10091d] via-[#10091d]/90 to-[#10091d]/5 px-2 pb-2 pt-10 text-white md:px-2 md:pb-2 md:pt-9">
            <span className="block truncate text-[12px] font-bold leading-tight text-white drop-shadow md:text-[11px]">{album.title}</span>
            <span className="mt-0.5 block truncate text-[10px] font-medium leading-tight text-white/95 drop-shadow md:text-[10px]">{album.artist.name}</span>
          </span>
        </Link>
        <div className="absolute left-2 top-2 z-20"><MusicAlbumSave albumId={album.id} albumTitle={album.title} compact /></div>
        <span className="absolute right-2 top-2 z-20 rounded-full border border-white/20 bg-black/75 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-white shadow-sm">{album.tracks?.some(track => track.fullAudio) ? "EP" : "Música"}</span>
        <AlbumPlayButton artistSlug={album.artist.slug} albumSlug={album.slug} albumTitle={album.title} artistName={album.artist.name} coverUrl={album.coverUrl} tracks={album.tracks} />
      </article>
    );
  }

  return (
    <>
      <div className="mb-3 flex items-center justify-end gap-2 md:hidden">
        <button type="button" onClick={() => setMobilePage(page => Math.max(0, page - 1))} disabled={mobilePage === 0}
          aria-label="Recomendados anteriores" className="grid size-10 touch-manipulation place-items-center rounded-full border border-[#FFED15] bg-[#FFED15] text-[#3B0B4D] shadow-md shadow-[#FFED15]/25 transition-all hover:scale-105 hover:bg-[#F5DF00] active:scale-95 disabled:cursor-not-allowed disabled:border-[#FFED15]/35 disabled:bg-[#FFED15]/35 disabled:text-[#3B0B4D]/65 disabled:shadow-none">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => setMobilePage(page => Math.min(mobilePages - 1, page + 1))} disabled={mobilePage >= mobilePages - 1}
          aria-label="Próximos recomendados" className="grid size-10 touch-manipulation place-items-center rounded-full border border-[#FFED15] bg-[#FFED15] text-[#3B0B4D] shadow-md shadow-[#FFED15]/25 transition-all hover:scale-105 hover:bg-[#F5DF00] active:scale-95 disabled:cursor-not-allowed disabled:border-[#FFED15]/35 disabled:bg-[#FFED15]/35 disabled:text-[#3B0B4D]/65 disabled:shadow-none">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div aria-label="Recomendados" className="grid grid-cols-2 gap-3 md:hidden">
        {mobileAlbums.map(renderAlbum)}
      </div>
      <div aria-label="Recomendados" className="hidden grid-cols-2 gap-3 md:grid md:grid-cols-4 md:gap-2.5 md:grid-cols-5 lg:grid-cols-7">
        {albums.map(renderAlbum)}
      </div>
    </>
  );
}
