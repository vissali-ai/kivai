"use client";

import { useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { useMusicPlayer } from "@/components/music/music-player-provider";
import type { MusicTrack } from "@/lib/music/types";

type Props = {
  artistSlug: string;
  albumSlug: string;
  albumTitle: string;
  artistName: string;
  coverUrl: string;
  tracks?: MusicTrack[];
  compact?: boolean;
};

type AlbumResponse = {
  albums?: Array<{ tracks?: MusicTrack[] }>;
};

export function AlbumPlayButton({ artistSlug, albumSlug, albumTitle, artistName, coverUrl, tracks, compact = false }: Props) {
  const { play } = useMusicPlayer();
  const [loading, setLoading] = useState(false);
  const knownPlayableTracks = tracks?.some(track => Boolean(track.audioUrl));

  async function handlePlay(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (loading || (tracks !== undefined && !knownPlayableTracks)) return;

    setLoading(true);
    try {
      let albumTracks = tracks;
      if (albumTracks === undefined) {
        const response = await fetch(`/api/music/${encodeURIComponent(artistSlug)}/${encodeURIComponent(albumSlug)}`, {
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("NÃ£o foi possÃ­vel carregar as faixas deste Ã¡lbum.");
        const data = await response.json() as AlbumResponse;
        albumTracks = data.albums?.[0]?.tracks ?? [];
      }

      const queue = ¶»§q«^