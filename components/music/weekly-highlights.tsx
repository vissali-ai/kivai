"use client";

import Image from "next/image";
import Link from "next/link";
import { Play, Sparkles } from "lucide-react";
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

export function WeeklyHighlights({ albums }: Props) {
  const { play } = useMusicPlayer();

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

  return (
    <div aria-label="Destaques da Semana" className="grid grid-cols-7 gap-1 sm:gap-2">
      {albums.map(album => {
        const hasTracks = Boolean(album.tracks?.some(track => track.audioUrl));
        return (
          <article
            key={album.id}
            className="group relative aspect-square min-w-0 overflow-hidden rounded-lg border border-violet-200/25 bg-[#211936] shadow-[0_3px_12px_rgba(0,0,0,0.24)] ring-1 ring-white/[0.06] transition duration-200 hover:-translate-y-0.5 hover:border-amber-200/60 hover:shadow-[0_8px_22px_rgba(0,0,0,0.32)] sm:rounded-xl"
          >
            <Link
              href={album.href}
              aria-label={`${album.title} — ${album.artist.name}`}
              className="absolute inset-0"
            >
              {album.coverUrl ? (
                <Image
                  src={album.coverUrl}
                  alt={`Capa do álbum ${album.title}`}
                  fill
                  sizes="(max-width: 640px) 14vw, (max-width: 1024px) 13vw, 14vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <span className="absolute inset-0 bg-muted" />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#120b20]/95 via-[#120b20]/55 to-transparent px-1 pb-1 pt-5 text-white sm:px-2 sm:pb-2 sm:pt-8">
                <span className="block truncate text-[7px] font-bold leading-tight text-white sm:text-[10px]">{album.title}</span>
              </span>
            </Link>
            <span aria-hidden="true" className="absolute left-1 top-1 z-10 grid size-4 place-items-center rounded-full border border-amber-200/60 bg-[#24113f]/90 text-[8px] font-bold text-amber-100 shadow sm:left-1.5 sm:top-1.5 sm:size-5 sm:text-[9px]">{album.highlightNumber}</span>
            <button
              type="button"
              aria-label={hasTracks ? `Reproduzir ${album.title}` : `Sem faixas disponíveis em ${album.title}`}
              title={hasTracks ? "Reproduzir álbum" : "Nenhuma faixa publicada"}
              disabled={!hasTracks}
              onClick={() => playAlbum(album)}
              className="absolute left-1/2 top-1/2 z-10 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-amber-100/80 bg-[#261344]/80 text-amber-50 shadow-lg shadow-black/30 backdrop-blur-sm transition hover:scale-110 hover:bg-[#41216d] disabled:cursor-not-allowed disabled:opacity-40 sm:size-9"
            >
              <Play className="ml-0.5 size-3 fill-current sm:size-4" />
            </button>
          </article>
        );
      })}
    </div>
  );
}
