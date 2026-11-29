"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyArticleLinkButton({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setFailed(false);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  }

  return (
    <button
      type="button"
      onClick={copyLink}
      className={className}
      aria-live="polite"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Link copiado" : failed ? "Não foi possível copiar" : "Copiar link"}
    </button>
  );
}
