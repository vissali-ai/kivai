"use client";

import { useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { useMusicPlayer } from "@/components/music/music-player-provider";
import type { MusicTrack } from "@/lib/music/types";

type Props = { artistSlug: string; albumSlug: string; albumTitle: string; artistName: string; coverUrl: string; tracks?: MusicTrack[]; compact?: boolean; mobileOutside?: boolean };
type AlbumResponse = { albums?: Array<{ tracks?: MusicTrack[] }> };
type QueueItem = MusicTrack & { artistName: string; albumTitle: string; coverUrl: string };

export function AlbumPlayButton({ artistSlug, albumSlug, albumTitle, artistName, coverUrl, tracks, compact = false, mobileOutside = false }: Props) {
  const { play } = useMusicPlayer();
  const [loading, setLoading] = useState(false);
  async function handlePlay(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault(); event.stopPropagation();
    if (loading) return;
    setLoading(true);
    try {
      let albumTracks = tracks;
      if (albumTracks === undefined) {
        const response = await fetch("/api/music/" + encodeURIComponent(artistSlug) + "/" + encodeURIComponent(albumSlug), { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("Não foi possível carregar as faixas deste álbum.");
        const data = await response.json() as AlbumResponse;
        albumTracks = data.albums?.[0]?.tracks ?? [];
      }
      const queue: QueueItem[] = (albumTracks ?? []).filter(track => Boolean(track.audioUrl)).map(track => ({ ...track, artistName, albumTitle, coverUrl }));
      if (queue.length) play(queue, 0);
    } catch (error) { console.error("Falha ao iniciar álbum:", error); }
    finally { setLoading(false); }
  }
  const buttonSize = compact ? "size-7" : "size-9";
  const iconSize = compact ? "size-3.5" : "size-4";
  const positionClass = mobileOutside
    ? "relative ml-auto mt-1 size-8 md:absolute md:bottom-2 md:right-2 md:ml-0 md:mt-0 md:" + buttonSize
    : "absolute bottom-2 right-2 " + buttonSize;
  const surfaceClass = mobileOutside
    ? "rounded-lg border border-primary/25 bg-primary/10 text-foreground hover:bg-primary/20 md:rounded-full md:border-white/55 md:bg-black/35 md:text-white md:hover:bg-black/60"
    : "rounded-full border border-white/55 bg-black/35 text-white hover:bg-black/60";
  return <button type="button" onClick={handlePlay} aria-label={loading ? "Carregando " + albumTitle : "Reproduzir " + albumTitle} title="Reproduzir álbum" className={"z-20 grid shrink-0 place-items-center shadow-sm backdrop-blur-md transition duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:focus-visible:ring-white " + positionClass + " " + surfaceClass}>
    {loading ? <LoaderCircle className={"animate-spin " + iconSize} /> : <Play className={"ml-0.5 fill-current " + iconSize} />}
  </button>;
}
