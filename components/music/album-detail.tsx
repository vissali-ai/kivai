"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Play, Pause } from "lucide-react";
import { useMusicPlayer } from "@/components/music/music-player-provider";
import { MusicShareButton } from "@/components/music/music-share-button";
import { MusicAlbumSave, MusicPlaylistAdd, MusicTrackSave } from "@/components/music/music-account-features";
import type { MusicCatalog } from "@/lib/music/types";

export function MusicAlbumDetail({ data }: { data: MusicCatalog }) {
  const [sharedTrackId, setSharedTrackId] = useState("");
  const player = useMusicPlayer();
  const prefix = player.isStreamingHost ? "" : "/musica";

  useEffect(() => {
    const trackId = new URLSearchParams(window.location.search).get("faixa");
    setSharedTrackId(trackId || "");
  }, []);

  const album = data.albums[0];
  const albumArtists = album.artists?.length ? album.artists : [{ id: data.artist.id, name: data.artist.name, slug: data.artist.slug }];
  const albumHref = `${prefix}/${data.artist.slug}/${album.slug}`;
  const artistLabel = albumArtists.map(item => item.name).join(", ");
  const queue = album.tracks.map((track) => ({ ...track, artistName: artistLabel, albumTitle: album.title, coverUrl: album.coverUrl }));
  const current = player.queue[player.index];
  const sharedTrackIndex = queue.findIndex((track) => track.id === sharedTrackId);
  const sharedTrack = sharedTrackIndex >= 0 ? queue[sharedTrackIndex] : null;

  return (
    <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6">
      <div className="mx-auto max-w-5xl">
        <nav aria-label="Navegação do streaming" className="flex flex-wrap gap-2">
          <Link href={`${prefix}/lancamentos`} className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground">Todos os Álbuns</Link>
          <Link href={prefix || "/"} className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground">Voltar para o início</Link>
          <Link href={`${prefix}/estilos`} className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground">Estilos musicais</Link>
        </nav>
        <section className="mt-5 grid gap-6 rounded-3xl border border-border bg-card p-5 sm:grid-cols-[240px_1fr] sm:p-8">
          <div className="min-w-0">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
              {album.coverUrl && <Image src={album.coverUrl} alt={`Capa do álbum ${album.title}`} fill sizes="(max-width: 640px) 100vw, 240px" className="object-cover" />}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-sm font-semibold text-primary">
              {albumArtists.map((item, index) => <span key={item.id}>{index > 0 ? " · " : ""}<Link href={`${prefix}/${item.slug}`} className="hover:underline">{item.name}</Link></span>)}
            </div>
          </div>
          <div className="flex flex-col justify-end">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Álbum</p>
            <h1 className="mt-2 text-3xl font-bold sm:text-5xl">{album.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{album.tracks.length} faixas{album.releaseDate ? ` · ${new Date(`${album.releaseDate}T00:00:00`).toLocaleDateString("pt-BR")}` : ""}</p>
            {album.description && <p className="mt-4 whitespace-pre-line text-sm leading-6 text-muted-foreground">{album.description}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              <button disabled={!queue.length} onClick={() => player.play(queue, 0)} className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground disabled:opacity-50"><Play className="size-4" />Ouvir álbum</button>
              <MusicAlbumSave albumId={album.id} albumTitle={album.title} />
              <MusicShareButton title={`${album.title} | ${artistLabel}`} text={`Ouça o álbum ${album.title}, de ${artistLabel}, no Kivai Música.`} url={albumHref} />
            </div>
          </div>
        </section>

        {sharedTrack ? (
          <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Música compartilhada</p><p className="truncate font-semibold">{sharedTrack.title}</p><p className="text-xs text-muted-foreground">{artistLabel} · {album.title}</p></div>
            <button onClick={() => player.play(queue, sharedTrackIndex)} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"><Play className="size-4" />Reproduzir faixa</button>
          </section>
        ) : null}

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Faixas</h2>
          <ol className="divide-y divide-border">
            {queue.map((track, index) => {
              const isCurrent = current?.id === track.id;
              const isShared = sharedTrackId === track.id;
              const trackShareUrl = `${albumHref}/${track.slug}`;
              return (
                <li key={track.id} aria-current={isCurrent ? "true" : undefined} className={"grid grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 sm:flex sm:gap-2 " + (isShared ? "bg-primary/10 ring-1 ring-primary/30" : isCurrent ? "bg-primary/10" : "hover:bg-muted/50")}>
  <span className="w-7 text-right text-xs tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
  <button aria-label={(isCurrent && player.playing ? "Pausar " : "Reproduzir ") + track.title} onClick={() => isCurrent ? (player.playing ? document.querySelector("audio")?.pause() : document.querySelector("audio")?.play()) : player.play(queue, index)} className="rounded-full p-2 hover:bg-muted">{isCurrent && player.playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
  <span className="col-start-3 row-start-1 justify-self-end whitespace-nowrap text-[11px] tabular-nums text-muted-foreground sm:hidden">{(track.playCount ?? 0).toLocaleString("pt-BR")} plays · {track.durationSeconds ? Math.floor(track.durationSeconds / 60) + ":" + String(track.durationSeconds % 60).padStart(2, "0") : "—"}</span>
  <Link href={trackShareUrl} className={"col-span-5 row-start-2 min-w-0 whitespace-normal break-words text-sm leading-snug hover:underline sm:col-span-1 sm:row-auto sm:flex-1 sm:truncate sm:whitespace-nowrap " + (isCurrent || isShared ? "font-semibold text-primary" : "")}>{track.title}{isCurrent && player.playing ? <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-primary">Tocando</span> : null}{isShared ? <span className="ml-2 text-[10px] uppercase tracking-wide text-primary">Compartilhada</span> : null}</Link>
  <span className="hidden text-[11px] tabular-nums text-muted-foreground sm:inline">{(track.playCount ?? 0).toLocaleString("pt-BR")} plays</span>
  <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">{track.durationSeconds ? Math.floor(track.durationSeconds / 60) + ":" + String(track.durationSeconds % 60).padStart(2, "0") : "—"}</span>
  <MusicShareButton compact title={track.title + " | " + artistLabel} text={"Ouça " + track.title + ", de " + artistLabel + ", no Kivai Música."} url={trackShareUrl} />
  <div className="flex shrink-0 items-center gap-1"><MusicPlaylistAdd trackId={track.id} /><MusicTrackSave trackId={track.id} trackTitle={track.title} compact /></div>
</li>
              );
            })}
          </ol>
        </section>

        {album.tracks.filter(track => track.fullAudio && track.description?.trim()).map(track => (
          <section key={track.id} className="mt-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Repertório completo</p>
            <h2 className="mt-2 text-lg font-semibold">{track.title}</h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{track.description}</div>
          </section>
        ))}

        </div>
    </main>
  );
}
