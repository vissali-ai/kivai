"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

type Props = {
  title: string;
  url: string;
};

export function ArticleShareToolbar({ title, url }: Props) {
  const [copied, setCopied] = useState(false);
  const encodedUrl = encodeURIComponent(url);
  const whatsappText = encodeURIComponent(`${title} ${url}`);

  async function shareNative() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copie o link para compartilhar:", url);
    }
  }

  return (
    <nav aria-label="Compartilhar matéria" className="flex flex-wrap items-center gap-2">
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Compartilhar no Facebook"
        title="Facebook"
        className="inline-flex size-12 items-center justify-center rounded-xl bg-[#eef5ff] transition hover:bg-[#dceaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7">
          <circle cx="12" cy="12" r="11" fill="#1877F2" />
          <path fill="#fff" d="M13.4 20v-7h2.35l.35-2.72H13.4V8.54c0-.79.22-1.33 1.36-1.33h1.45V4.78c-.25-.03-1.1-.11-2.1-.11-2.08 0-3.5 1.27-3.5 3.61v2H8.26V11h2.35v9z" />
        </svg>
      </a>

      <a
        href={`https://wa.me/?text=${whatsappText}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Compartilhar no WhatsApp"
        title="WhatsApp"
        className="inline-flex size-12 items-center justify-center rounded-xl bg-[#eefaf2] transition hover:bg-[#d9f5e3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7" fill="none" stroke="#25D366" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L3 20l1.2-4.8a8.2 8.2 0 1 1 16-3.5Z" />
          <path d="M8.5 8.1c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.2.2-.2.4-.1.6.5.9 1.2 1.6 2.1 2.1.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.6.8c.2.1.4.3.3.6-.1.6-.4 1.2-.9 1.5-.5.3-1.2.5-2 .3-1.2-.3-2.5-1-3.7-2.2-1.2-1.2-2-2.5-2.2-3.6-.2-.8 0-1.5.3-2Z" />
        </svg>
      </a>

      <button
        type="button"
        onClick={() => void shareNative()}
        aria-label="Compartilhar por outros aplicativos"
        title={copied ? "Link copiado" : "Mais opções de compartilhamento"}
        className="inline-flex size-12 items-center justify-center rounded-xl bg-muted transition hover:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {copied ? <Check className="size-6 text-green-600" /> : <Share2 className="size-6 text-muted-foreground" />}
      </button>
    </nav>
  );
}
