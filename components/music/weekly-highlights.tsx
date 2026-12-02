"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useMusicPlayer } from "@/components/music/music-player-provider";
import type { MusicAlbumListingItem } from "@/lib/music/repository";
import type { MusicTrack } from "@/lib/music/types";

type Props = {
  albums: Array<MusicAlbumListingItem & { href: string; highlightNumber: number }>;
};

type QueueItem = MusicTrack & {
  artistName: string;
  albumTitle: string;
  coverUrl: string;
};

const MOBILE_PAGE_SIZE = 4;

export function WeeklyHighlights({ albums }: Props) {
  const { play } = useMusicPlayer();
  const [mobilePage, setMobilePage] = useState(0);
  const mobilePages = Math.max(1, Math.ceil(albums.length / MOBILE_PAGE_SIZE));
  const mobileAlbums = albums.slice(mobilePage * MOBILE_PAGE_SIZE, (mobilePage + 1) * MOBILE_PAGE_SIZE);

  function playAlbum(album: MusicAlbumListingItem) {
    const tracks = (album.tracks ?? []).filter(track => track.audioUrl);
    if (!tracks.length) return;
    const queue: QueueItem[] = tracks.map(track => ({
      ...track,
      artistName: album.artist.name,
      albumTitle: album.title,
      coverUrl: album.coverUrl,
    }));
    play(queue, 0);
  }

  function renderAlbum(album: (typeof albums)[number]) {
    const hasTracks = Boolean(album.tracks?.some(track => track.audioUrl));
    return (
      <article key={album.id} className="group relative aspect-square min-w-0 overflow-hidden rounded-lg border border-violet-100/35 bg-[#211936] shadow-[0_3px_12px_rgba(0,0,0,0.24)] ring-1 ring-white/10 transition duration-200 hover:-translate-y-0.5 hover:border-amber-200/60 sm:rounded-xl">
        <Link href={album.href} aria-label={`${album.title} — ${album.artist.name}`} className="absolute inset-0">
          {album.coverUrl ? <Image src={album.coverUrl} alt={`Capa do álbum ${album.title}`} fill sizes="(max-width:640px) 46vw, (max-width:1024px) 24vw, 14vw" className="object-cover transition-transform duration-300 group-hover:scale-105" /> : <span className="absolute inset-0 bg-muted" />}
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#10091d] via-[#10091d]/90 to-[#10091d]/5 px-2 pb-2 pt-10 text-white sm:px-2 sm:pb-2 sm:pt-9">
            <span className="block truncate text-[12px] font-bold leading-tight text-white drop-shadow sm:text-[11px]">{album.title}</span>
            <span className="mt-0.5 block truncate text-[10px] font-medium leading-tight text-white/95 drop-shadow sm:text-[10px]">{album.artist.name}</span>
          </span>
        </Link>
        <button type="button" aria-label={hasTracks ? `Reproduzir ${album.title}` : `Sem faixas disponíveis em ${album.title}`} title={hasTracks ? "Reproduzir álbum" : "Nenhuma faixa publicada"} disabled={!hasTracks} onClick={() => playAlbum(album)}
          className="absolute left-1/2 top-[40%] z-10 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/90 bg-[#24113f]/95 text-white shadow-lg shadow-black/40 transition hover:scale-110 hover:bg-[#41216d] disabled:cursor-not-allowed disabled:opacity-40 sm:size-9">
          <Play className="ml-0.5 size-4 fill-current sm:size-4" />
        </button>
      </article>
    );
  }

  return (
    <>
      <div className="mb-3 flex items-center justify-end gap-2 sm:hidden">
        <button type="button" onClick={() => setMobilePage(page => Math.max(0, page - 1))} disabled={mobilePage === 0}
          aria-label="Destaques anteriores" className="grid size-10 touch-manipulation place-items-center rounded-full border border-white/30 bg-white/10 text-white shadow-sm disabled:opacity-35">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => setMobilePage(page => Math.min(mobilePages - 1, page + 1))} disabled={mobilePage >= mobilePages - 1}
          aria-label="Próximos destaques" className="grid size-10 touch-manipulation place-items-center rounded-full border border-white/30 bg-white/10 text-white shadow-sm disabled:opacity-35">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div aria-label="Destaques da Semana" className="grid grid-cols-2 gap-3 sm:hidden">
        {mobileAlbums.map(renderAlbum)}
      </div>
      <div aria-label="Destaques da Semana" className="hidden grid-cols-2 gap-3 sm:grid sm:grid-cols-4 sm:gap-2.5 md:grid-cols-5 lg:grid-cols-7">
        {albums.map(renderAlbum)}
      </div>
    </>
  );
}
