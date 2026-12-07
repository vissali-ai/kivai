"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMusicPlayer } from "@/components/music/music-player-provider";

const DISMISSAL_KEY = "kivai:streaming:music-submission-popup:dismissed";

export function MusicSubmissionPopup() {
  const { isStreamingHost, playing } = useMusicPlayer();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isStreamingHost) return;
    try {
      if (window.localStorage.getItem(DISMISSAL_KEY) === "1") return;
    } catch {
      // O pop-up continua funcional mesmo quando o navegador bloqueia o storage.
    }

    if (playing) {
      setVisible(false);
      return;
    }

    const timeout = window.setTimeout(() => setVisible(true), 4500);
    return () => window.clearTimeout(timeout);
  }, [isStreamingHost, playing]);

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISSAL_KEY, "1");
    } catch {
      // A escolha vale ao menos durante a montagem atual do componente.
    }
  }

  if (!isStreamingHost || !visible || playing) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="music-submission-popup-title"
      className="fixed inset-x-3 bottom-[calc(7.25rem+env(safe-area-inset-bottom))] z-[60] mx-auto w-auto max-w-[340px] rounded-xl border border-border bg-card p-4 shadow-lg sm:inset-x-auto sm:bottom-24 sm:right-6 sm:mx-0"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="music-submission-popup-title" className="text-sm font-semibold text-foreground">
            Envie sua música
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Compartilhe sua música com o público do Streaming Kivai.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Link
              href="/divulgue-sua-musica"
              onClick={dismiss}
              className="inline-flex min-h-9 items-center justify-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Enviar música
            </Link>
            <button
              type="button"
              onClick={dismiss}
              className="min-h-9 rounded-lg px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Agora não
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
