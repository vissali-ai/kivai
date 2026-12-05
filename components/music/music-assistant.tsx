"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MessageCircle, Send, X } from "lucide-react";
import { useMusicPlayer } from "@/components/music/music-player-provider";

type Source = { title: string; url: string };
type Message = { role: "user" | "assistant"; content: string; sources?: Source[]; searchSuggestionsHtml?: string };

export function MusicAssistant() {
  const player = useMusicPlayer();
  const currentTrack = player.queue[player.index] ?? null;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messageListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading, open]);

  if (!player.isStreamingHost) return null;

  const hasMusicPlaying = Boolean(player.playing && currentTrack);
  const placeholder = hasMusicPlaying
    ? "Pergunte sobre esta música, letras ou próximos shows..."
    : "Busque shows, artistas, músicas ou assuntos de cultura...";

  async function submitQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || loading) return;

    const nextMessages = [...messages, { role: "user" as const, content: question }].slice(-16);
    setMessages(nextMessages);
    setDraft("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/music/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          currentTrack: currentTrack ? {
            title: currentTrack.title,
            artist: currentTrack.artistName,
            album: currentTrack.albumTitle,
          } : null,
        }),
      });
      const data = await response.json() as { answer?: string; sources?: Source[]; searchSuggestionsHtml?: string; error?: string };
      if (!response.ok || !data.answer) throw new Error(data.error || "Não foi possível responder agora.");
      setMessages((current) => [...current, {
        role: "assistant" as const,
        content: data.answer || "",
        sources: Array.isArray(data.sources) ? data.sources : [],
        searchSuggestionsHtml: typeof data.searchSuggestionsHtml === "string" ? data.searchSuggestionsHtml : undefined,
      }].slice(-16));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível responder agora.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open ? (
        <button
          type="button"
          aria-label="Abrir Guia de Música e Cultura"
          title="Guia de Música e Cultura"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[60] inline-flex size-12 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xl transition hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <MessageCircle className="size-5" aria-hidden="true" />
        </button>
      ) : (
        <section
          role="dialog"
          aria-label="Guia de Música e Cultura"
          className="fixed right-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[60] flex h-[min(68dvh,560px)] w-[min(92vw,420px)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:right-5"
        >
          <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Guia de Música e Cultura</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Conheça o artista que está tocando e descubra mais sobre música e cultura. Gratuito para todos.</p>
            </div>
            <button
              type="button"
              aria-label="Fechar Guia de Música e Cultura"
              onClick={() => setOpen(false)}
              className="rounded-full p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </header>

          <div ref={messageListRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4">
            {messages.length === 0 ? (
              <div className="rounded-xl border border-primary/15 bg-primary/[0.035] p-3 text-sm leading-6 text-muted-foreground">
                <p className="font-semibold text-foreground">A música está tocando. A curiosidade também pode começar.</p>
                <p className="mt-1">Pergunte sobre a história do artista, sua carreira, influências, álbuns, curiosidades ou agenda de shows. Você pesquisa e descobre tudo por aqui, sem sair do Streaming Kivai e sem pagar pelo Guia.</p>
              </div>
            ) : null}
            {messages.map((message, index) => (
              <div key={index} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={message.role === "user"
                  ? "max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm leading-6 text-primary-foreground"
                  : "max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-sm leading-6 text-foreground"}>
                  {message.content}
                  {message.sources?.length ? (
                    <div className="mt-3 border-t border-current/15 pt-2">
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">Fontes</p>
                      <ul className="space-y-1">
                        {message.sources.map((source) => (
                          <li key={source.url}>
                            <a href={source.url} target="_blank" rel="noopener noreferrer" className="break-all text-xs underline underline-offset-2 hover:opacity-75">
                              {source.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {message.searchSuggestionsHtml ? (
                    <iframe
                      title="Sugestões de pesquisa"
                      srcDoc={message.searchSuggestionsHtml}
                      sandbox="allow-popups allow-popups-to-escape-sandbox"
                      className="mt-2 h-20 w-full rounded-lg border-0 bg-background"
                    />
                  ) : null}
                </div>
              </div>
            ))}
            {loading ? (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin" /> Preparando resposta...
                </div>
              </div>
            ) : null}
            <div />
          </div>

          {error ? <p role="status" className="shrink-0 px-4 pb-2 text-xs text-destructive">{error}</p> : null}
          <form onSubmit={submitQuestion} className="flex shrink-0 items-end gap-2 border-t border-border p-3">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={placeholder}
              aria-label="Digite sua pergunta"
              rows={2}
              maxLength={1200}
              className="min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="submit"
              aria-label="Enviar pergunta"
              disabled={!draft.trim() || loading}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
            </button>
          </form>
        </section>
      )}
    </>
  );
}
