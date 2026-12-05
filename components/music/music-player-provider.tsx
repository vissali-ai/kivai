"use client";

import Image from "next/image";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, SkipBack, SkipForward, Volume2, ListMusic, ChevronDown, ChevronUp, Disc3 } from "lucide-react";
import type { MusicTrack } from "@/lib/music/types";
import { MusicAssistant } from "@/components/music/music-assistant";

type Item = MusicTrack & { artistName: string; albumTitle: string; coverUrl: string };
type State = { queue: Item[]; index: number; playing: boolean; isStreamingHost: boolean; current: number; duration: number; volume: number; playbackError: boolean; play: (q: Item[], i: number) => void; change: (i: number) => void; toggle: () => void; nextTrack: () => void; previousTrack: () => void; setVolume: (v: number) => void; seek: (v: number) => void };
const C = createContext<State | null>(null);
function fmt(n: number) {
  if (!Number.isFinite(n)) return "0:00";
  return `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
}
export function useMusicPlayer() {
  const value = useContext(C);
  if (!value) throw new Error("Music player provider missing");
  return value;
}

export function MusicPlayerProvider({ children, isStreamingHost, initialQueue = [] }: { children: React.ReactNode; isStreamingHost: boolean; initialQueue?: Item[] }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const playRequestRef = useRef(0);
  const activeAudioUrlRef = useRef<string | null>(null);
  const listenedSecondsRef = useRef(0);
  const lastPlaybackTimeRef = useRef<number | null>(null);
  const countedTrackRef = useRef<string | null>(null);
  const queueRef = useRef<Item[]>(initialQueue);
  const indexRef = useRef(initialQueue.length ? 0 : -1);
  const [queue, setQueue] = useState<Item[]>(initialQueue);
  const [index, setIndex] = useState(initialQueue.length ? 0 : -1);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [playbackError, setPlaybackError] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const item = queue[index];

  // Em telas móveis, bloquear a página de fundo enquanto o player estiver expandido.
  // O posicionamento fixo preserva a posição de rolagem e evita o scroll-through no iOS.
  useEffect(() => {
    if (!isStreamingHost || !expanded || !window.matchMedia("(max-width: 767px)").matches) return;
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const previousBody = { position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width, overflow: body.style.overflow };
    const previousHtml = { overflow: html.style.overflow, overscrollBehavior: html.style.overscrollBehavior };

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";

    return () => {
      Object.assign(body.style, previousBody);
      Object.assign(html.style, previousHtml);
      window.scrollTo(0, scrollY);
    };
  }, [expanded, isStreamingHost]);

  // No streaming host, a primeira faixa publicada dos álbuns recomendados
  // já fica selecionada. Carregamos apenas os metadados; nunca iniciamos áudio
  // automaticamente, respeitando as políticas dos navegadores móveis.
  useEffect(() => {
    if (!isStreamingHost || !initialQueue.length) return;
    const firstTrack = initialQueue[0];
    const audio = audioRef.current;
    if (!firstTrack || !audio) return;
    const audioUrl = new URL(firstTrack.audioUrl, window.location.href).href;
    queueRef.current = initialQueue;
    indexRef.current = 0;
    activeAudioUrlRef.current = audioUrl;
    if (audio.src !== audioUrl) audio.src = audioUrl;
    audio.preload = "metadata";
  }, [initialQueue, isStreamingHost]);

  const selectTrack = useCallback((nextQueue: Item[], nextIndex: number, start: boolean) => {
    const audio = audioRef.current;
    const next = nextQueue[nextIndex];
    if (!audio || !next) return;

    const requestId = ++playRequestRef.current;
    const audioUrl = new URL(next.audioUrl, window.location.href).href;
    queueRef.current = nextQueue;
    indexRef.current = nextIndex;
    activeAudioUrlRef.current = audioUrl;
    setQueue(nextQueue);
    setIndex(nextIndex);
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    listenedSecondsRef.current = 0;
    lastPlaybackTimeRef.current = null;
    countedTrackRef.current = null;
    setPlaybackError(false);

    // Change the source and request playback in the same call path. This matters
    // on mobile browsers, which can reject play() after a deferred state/effect.
    // Stop the previous resource before changing tracks. Assigning src already
    // starts resource selection; calling load() here can abort a pending play()
    // request on Safari/iOS and leave the UI out of sync with the audio element.
    audio.pause();
    audio.volume = volume;
    if (audio.src !== audioUrl) audio.src = audioUrl;
    if (!start) return;

    // Keep play() in the original user-gesture call stack for mobile browsers.
    void audio.play().then(() => {
      if (requestId !== playRequestRef.current || activeAudioUrlRef.current !== audioUrl) return;
      setPlaying(!audio.paused);
      lastPlaybackTimeRef.current = audio.currentTime;
    }).catch(() => {
      if (requestId !== playRequestRef.current || activeAudioUrlRef.current !== audioUrl) return;
      setPlaying(false);
      setPlaybackError(true);
    });
  }, [volume]);

  const play = useCallback((nextQueue: Item[], nextIndex: number) => {
    if (!nextQueue.length || nextIndex < 0 || nextIndex >= nextQueue.length) return;
    selectTrack(nextQueue, nextIndex, true);
  }, [selectTrack]);

  const change = useCallback((nextIndex: number) => {
    const activeQueue = queueRef.current;
    if (!activeQueue.length || nextIndex < 0 || nextIndex >= activeQueue.length) return;
    selectTrack(activeQueue, nextIndex, true);
  }, [selectTrack]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      const requestId = ++playRequestRef.current;
      let audioUrl = activeAudioUrlRef.current;
      if (!audioUrl) {
        const selected = queueRef.current[indexRef.current];
        if (selected?.audioUrl) {
          audioUrl = new URL(selected.audioUrl, window.location.href).href;
          activeAudioUrlRef.current = audioUrl;
          if (audio.src !== audioUrl) audio.src = audioUrl;
        }
      }
      setPlaybackError(false);
      void audio.play().then(() => {
        if (requestId !== playRequestRef.current || activeAudioUrlRef.current !== audioUrl) return;
        setPlaying(!audio.paused);
      }).catch(() => {
        if (requestId !== playRequestRef.current || activeAudioUrlRef.current !== audioUrl) return;
        setPlaying(false);
        setPlaybackError(true);
      });
    } else {
      ++playRequestRef.current;
      audio.pause();
    }
  }, []);

  useEffect(() => {
    if (!item || !("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    const session = navigator.mediaSession;
    try {
      session.metadata = new MediaMetadata({
        title: item.title,
        artist: item.artistName,
        album: item.albumTitle,
        artwork: item.coverUrl ? [{ src: item.coverUrl, sizes: "512x512", type: "image/jpeg" }] : [],
      });
      session.playbackState = playing ? "playing" : "paused";
      session.setActionHandler("play", toggle);
      session.setActionHandler("pause", () => audioRef.current?.pause());
      session.setActionHandler("previoustrack", () => change(Math.max(indexRef.current - 1, 0)));
      session.setActionHandler("nexttrack", () => {
        const nextIndex = indexRef.current + 1;
        if (nextIndex < queueRef.current.length) change(nextIndex);
      });
      session.setActionHandler("seekbackward", (event) => {
        const audio = audioRef.current;
        if (audio) audio.currentTime = Math.max(0, audio.currentTime - (event.seekOffset ?? 10));
      });
      session.setActionHandler("seekforward", (event) => {
        const audio = audioRef.current;
        if (audio) audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + (event.seekOffset ?? 10));
      });
    } catch {
      // Media Session is optional and varies by browser.
    }
  }, [item, playing, toggle, change]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration) });
    } catch {
      // Position state is optional.
    }
  }, [current, duration]);

  const nextTrack = useCallback(() => {
    const nextIndex = indexRef.current + 1;
    if (nextIndex < queueRef.current.length) change(nextIndex);
  }, [change]);
  const previousTrack = useCallback(() => {
    const activeQueue = queueRef.current;
    if (activeQueue.length) change(Math.max(indexRef.current - 1, 0));
  }, [change]);
  const seek = useCallback((value: number) => { const audio = audioRef.current; if (audio && Number.isFinite(value)) audio.currentTime = Math.max(0, Math.min(value, audio.duration || value)); }, []);
  const updateVolume = useCallback((value: number) => { const next = Math.max(0, Math.min(1, value)); setVolume(next); if (audioRef.current) audioRef.current.volume = next; }, []);
  const ctx = useMemo(() => ({ queue, index, playing, isStreamingHost, current, duration, volume, playbackError, play, change, toggle, nextTrack, previousTrack, setVolume: updateVolume, seek }), [queue, index, playing, isStreamingHost, current, duration, volume, playbackError, play, change, toggle, nextTrack, previousTrack, updateVolume, seek]);

  return (
    <C.Provider value={ctx}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={(event) => {
          const audio = event.currentTarget;
          if (activeAudioUrlRef.current && audio.currentSrc && audio.currentSrc !== activeAudioUrlRef.current) return;
          setPlaying(true);
          setPlaybackError(false);
          lastPlaybackTimeRef.current = audio.currentTime;
        }}
        onPause={(event) => {
          // Ignore a delayed pause event if a newer play request already resumed.
          if (!event.currentTarget.paused) return;
          setPlaying(false);
          lastPlaybackTimeRef.current = null;
        }}
        onSeeking={(event) => {
          const audio = event.currentTarget;
          const previousTime = lastPlaybackTimeRef.current ?? 0;
          const activeTrack = queueRef.current[indexRef.current];
          // A deliberate rewind to the beginning starts a new listening pass.
          // Pause/resume and ordinary forward seeking do not reset the counted play.
          if (audio.currentTime <= 1 && previousTime >= 15 && activeTrack && countedTrackRef.current === activeTrack.id) {
            listenedSecondsRef.current = 0;
            countedTrackRef.current = null;
          }
          lastPlaybackTimeRef.current = audio.currentTime;
        }}
        onSeeked={(event) => {
          lastPlaybackTimeRef.current = event.currentTarget.currentTime;
        }}
        onTimeUpdate={(event) => {
          const audio = event.currentTarget;
          setCurrent(audio.currentTime);
          const previous = lastPlaybackTimeRef.current;
          lastPlaybackTimeRef.current = audio.currentTime;
          if (audio.paused || audio.seeking || previous === null) return;
          const elapsed = audio.currentTime - previous;
          if (elapsed > 0 && elapsed <= 2) listenedSecondsRef.current += elapsed;
          const activeTrack = queueRef.current[indexRef.current];
          if (activeTrack && countedTrackRef.current !== activeTrack.id && listenedSecondsRef.current >= 15) {
            countedTrackRef.current = activeTrack.id;
            void fetch("/api/music/play", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ trackId: activeTrack.id }),
            }).catch(() => undefined);
          }
        }}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onError={(event) => {
          const audio = event.currentTarget;
          if (activeAudioUrlRef.current && audio.currentSrc && audio.currentSrc !== activeAudioUrlRef.current) return;
          ++playRequestRef.current;
          setPlaying(false);
          setPlaybackError(true);
        }}
        onEnded={(event) => {
          const audio = event.currentTarget;
          if (!activeAudioUrlRef.current || !audio.currentSrc || audio.currentSrc === activeAudioUrlRef.current) nextTrack();
        }}
      />
      {isStreamingHost ? <MusicAssistant /> : null}
      {isStreamingHost && <div className="fixed inset-x-0 bottom-0 z-50 flex w-full min-w-0 max-h-[calc(100dvh-env(safe-area-inset-top))] flex-col overflow-x-hidden border-t border-border bg-background/95 shadow-2xl backdrop-blur supports-[backdrop-filter]:bg-background/90">
        {expanded && item && <div className="mx-auto min-h-0 max-h-[min(78dvh,760px)] w-full min-w-0 max-w-7xl flex-1 overflow-x-hidden overflow-y-auto border-b border-border px-4 py-4 sm:px-8 md:flex-none">
          <div className="mb-5 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Tocando agora</span><button aria-label="Minimizar player" onClick={() => { setExpanded(false); setShowQueue(false); }} className="rounded-full p-2 hover:bg-muted"><ChevronDown className="size-5" /></button></div>
          <div className="grid w-full min-w-0 grid-cols-1 gap-5 md:grid-cols-[minmax(220px,0.8fr)_1.2fr] md:items-center md:gap-6">
            <div className="mx-auto w-full max-w-[min(62vw,220px)] md:max-w-[280px]">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-muted shadow-lg">{item.coverUrl ? <Image src={item.coverUrl} alt={`Capa de ${item.albumTitle}`} fill sizes="(max-width: 768px) 80vw, 280px" className="object-cover" /> : <Disc3 className="size-full p-16 text-muted-foreground" />}</div>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{item.albumTitle}</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{item.title}</h2><p className="mt-1 text-base text-muted-foreground">{item.artistName}</p>
              <div className="mt-6 flex items-center gap-3 text-xs tabular-nums text-muted-foreground"><span>{fmt(current)}</span><input aria-label="Progresso da faixa" type="range" min="0" max={duration || 0} step="1" value={Math.min(current, duration || 0)} onChange={e => seek(Number(e.target.value))} disabled={!duration} className="min-w-0 flex-1 accent-primary"/><span>{fmt(duration)}</span></div>
              <div className="mt-4 flex items-center justify-center gap-5"><button aria-label="Faixa anterior" onClick={previousTrack} disabled={index <= 0} className="rounded-full p-2 hover:bg-muted disabled:opacity-40"><SkipBack className="size-5"/></button><button aria-label={playing ? "Pausar" : "Reproduzir"} onClick={toggle} className="rounded-full bg-primary p-4 text-primary-foreground"><>{playing ? <Pause className="size-6"/> : <Play className="size-6"/>}</></button><button aria-label="Próxima faixa" onClick={nextTrack} disabled={index >= queue.length-1} className="rounded-full p-2 hover:bg-muted disabled:opacity-40"><SkipForward className="size-5"/></button></div>
              <div className="mt-5 flex w-full min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-3"><div className="flex min-w-0 flex-1 items-center justify-center gap-2"><Volume2 className="size-4 shrink-0 text-muted-foreground"/><input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={e => updateVolume(Number(e.target.value))} className="w-full max-w-32 accent-primary"/></div><button onClick={() => setShowQueue(v => !v)} aria-expanded={showQueue} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-muted"><ListMusic className="size-4"/>Fila ({queue.length})</button></div>
            </div>
          </div>
          {showQueue && <section className="mt-6 w-full min-w-0 border-t border-border pt-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Fila de reprodução</h3><span className="text-xs text-muted-foreground">{queue.length} faixas</span></div><div className="max-h-64 space-y-1 overflow-y-auto">{queue.map((track, i) => <button key={`${track.id}-${i}`} onClick={() => change(i)} aria-current={i === index ? "true" : undefined} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-muted ${i === index ? "bg-primary/10 text-primary" : ""}`}><span className="w-6 text-center text-xs tabular-nums text-muted-foreground">{i === index && playing ? "♫" : i+1}</span><div className="relative size-10 shrink-0 overflow-hidden rounded bg-muted">{track.coverUrl && <Image src={track.coverUrl} alt="" fill sizes="40px" className="object-cover"/>}</div><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{track.title}</span><span className="block truncate text-xs text-muted-foreground">{track.artistName}</span></span>{i === index && <span className="text-[10px] font-semibold uppercase tracking-wider">Tocando</span>}</button>)}</div></section>}
        </div>}
        <div className="mx-auto w-full min-w-0 max-w-7xl shrink-0 overflow-x-hidden px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:flex-1">
            <button aria-label="Expandir player" onClick={() => setExpanded(v => !v)} className="relative size-11 shrink-0 overflow-hidden rounded-md bg-muted">{item?.coverUrl ? <Image src={item.coverUrl} alt="" fill sizes="44px" className="object-cover"/> : <Disc3 className="size-full p-3 text-muted-foreground"/>}</button>
            <button onClick={() => setExpanded(v => !v)} className="min-w-0 flex-1 text-left sm:max-w-48"><p className="truncate text-xs font-semibold">{item?.title ?? "Escolha uma música"}</p><p className="truncate text-[11px] text-muted-foreground">{item?.artistName ?? "Kivai Música"}</p></button>
            <button type="button" aria-label={showQueue ? "Fechar fila de reprodução" : "Abrir fila de reprodução"} aria-expanded={showQueue} onClick={() => { setExpanded(true); setShowQueue(v => !v); }} className="relative z-20 inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation pointer-events-auto items-center justify-center rounded-full p-2 hover:bg-muted active:bg-muted"><ListMusic className="size-5 pointer-events-none"/></button><button aria-label={expanded ? "Minimizar player" : "Expandir player"} onClick={() => setExpanded(v => !v)} className="shrink-0 rounded-full p-2 hover:bg-muted">{expanded ? <ChevronDown className="size-4"/> : <ChevronUp className="size-4"/>}</button>
          </div>
          <div className={`${expanded ? "hidden sm:flex" : "flex"} min-w-0 items-center gap-2 sm:flex-1`}>
            <button aria-label="Faixa anterior" className="shrink-0 rounded-full p-2 hover:bg-muted disabled:opacity-40" disabled={!item || index <= 0} onClick={previousTrack}><SkipBack className="size-4"/></button><button aria-label={playing ? "Pausar" : "Reproduzir"} className="shrink-0 rounded-full bg-primary p-2.5 text-primary-foreground disabled:opacity-40" disabled={!item} onClick={toggle}>{playing ? <Pause className="size-5"/> : <Play className="size-5"/>}</button><button aria-label="Próxima faixa" className="shrink-0 rounded-full p-2 hover:bg-muted disabled:opacity-40" disabled={!item || index >= queue.length-1} onClick={nextTrack}><SkipForward className="size-4"/></button>
            <span className="hidden text-[10px] tabular-nums text-muted-foreground sm:block">{fmt(current)}</span><input aria-label="Progresso da faixa" type="range" min="0" max={duration || 0} step="1" value={Math.min(current, duration || 0)} onChange={e => seek(Number(e.target.value))} disabled={!item || !duration} className="min-w-0 flex-1 accent-primary"/><span className="hidden text-[10px] tabular-nums text-muted-foreground sm:block">{fmt(duration)}</span>
          </div>
        </div></div>{playbackError && <p role="status" className="mx-auto max-w-7xl px-4 pb-2 text-xs text-destructive">O navegador interrompeu a reprodução. Toque em Reproduzir para continuar.</p>}
      </div>}
    </C.Provider>
  );
}

