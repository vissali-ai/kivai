"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Library, LogIn, Music2, Newspaper, Wrench } from "lucide-react";
import { getCurrentUser, getStoredSession } from "@/lib/user-auth";
import { MusicGlobalSearch } from "@/components/music/music-global-search";

const navLink = "min-h-10 items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function MusicSiteHeader() {
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    let active = true;
    getCurrentUser(getStoredSession())
      .then(user => { if (active) setLoggedIn(Boolean(user?.id)); })
      .catch(() => { if (active) setLoggedIn(false); });
    return () => { active = false; };
  }, []);

  return (
    <header className="kivai-fixed-header fixed inset-x-0 top-0 z-50 border-b border-border bg-background/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/90">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-0 px-3 sm:flex-nowrap sm:px-6">
        <Link href="/" aria-label="Streaming Kivai - início" className="flex h-16 shrink-0 items-center gap-2">
          <Image src="/logo-white.svg" alt="" width={28} height={28} priority />
          <span className="text-sm font-semibold tracking-tight sm:text-base">Kivai Música</span>
        </Link>
        <div className="hidden min-w-0 flex-1 sm:block sm:max-w-md"><MusicGlobalSearch /></div>
        <nav aria-label="Navegação principal" className="ml-auto flex h-16 shrink-0 items-center gap-1 sm:gap-1.5">
          <Link href="/noticias" target="_blank" rel="noopener noreferrer" className={"hidden lg:inline-flex " + navLink}>
            <Newspaper className="size-4" /> Notícias
          </Link>
          <Link href="https://kivai.com.br" target="_blank" rel="noopener noreferrer" className={"hidden lg:inline-flex " + navLink}>
            <Wrench className="size-4" /> Ferramentas
          </Link>
          <Link href="/divulgue-sua-musica" aria-label="Enviar música" title="Enviar música" className={"inline-flex " + navLink + " text-primary"}>
            <Music2 className="size-4" /><span className="hidden sm:inline">Enviar música</span>
          </Link>
          <Link href="/lancamentos" aria-label="Biblioteca" title="Biblioteca" className={"inline-flex " + navLink}>
            <Library className="size-4" /><span className="hidden md:inline">Biblioteca</span>
          </Link>
          <Link href={loggedIn ? "/minha-biblioteca" : "/conta/login?next=%2Fminha-biblioteca"} aria-label={loggedIn ? "Minha biblioteca" : "Entrar"} title={loggedIn ? "Minha biblioteca" : "Entrar"} className={"inline-flex " + navLink + " border border-border px-2.5"}>
            {loggedIn ? <Library className="size-4" /> : <LogIn className="size-4" />}
            <span className="hidden md:inline">{loggedIn ? "Minha conta" : "Entrar"}</span>
          </Link>
        </nav>
        <div className="w-full pb-3 sm:hidden"><MusicGlobalSearch /></div>
      </div>
    </header>
  );
}
