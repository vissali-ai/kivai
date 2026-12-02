import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Heart, Music2, Radio } from "lucide-react";

export const metadata: Metadata = {
  title: "Quem Somos | Streaming Kivai",
  description: "Conheça o propósito do Streaming Kivai: uma plataforma gratuita e sem anúncios para descobrir e divulgar artistas independentes.",
  alternates: { canonical: "https://streaming.kivai.com.br/quem-somos" },
};

export default function StreamingAboutPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-52 text-foreground sm:px-6 sm:pt-28">
      <Link href="/" className="inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground">
        <ArrowLeft aria-hidden="true" className="size-4" /> Voltar ao streaming
      </Link>

      <header className="mt-8 border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Nossa missão</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">Quem Somos</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
          Música merece ser descoberta. Artistas independentes merecem espaço, visibilidade e oportunidades para serem ouvidos.
        </p>
      </header>

      <div className="mt-8 space-y-7 text-sm leading-7 text-muted-foreground sm:text-base">
        <section>
          <h2 className="text-xl font-semibold text-foreground">Sobre o Streaming Kivai</h2>
          <p className="mt-3">
            O Streaming Kivai é uma plataforma gratuita e sem anúncios, criada para divulgar artistas independentes e facilitar
            a descoberta de novas músicas. Nosso objetivo é aproximar quem cria música de quem gosta de conhecer novos sons,
            oferecendo um espaço digital simples e acessível para explorar artistas, álbuns e estilos musicais.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold text-foreground">Por que existimos</h2>
          <p className="mt-3">
            Acreditamos que talento existe em todos os lugares e que a música independente merece ser encontrada por novos
            públicos. Queremos contribuir para que mais artistas tenham sua obra conhecida e para que os ouvintes encontrem
            músicas e projetos que talvez ainda não façam parte de suas playlists.
          </p>
        </section>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <Music2 aria-hidden="true" className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold text-foreground">Descoberta</h2>
            <p className="mt-1 text-xs leading-5">Facilitar a descoberta de artistas, estilos e lançamentos musicais.</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Heart aria-hidden="true" className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold text-foreground">Valorização</h2>
            <p className="mt-1 text-xs leading-5">Ampliar a visibilidade da diversidade e da criatividade independente.</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Radio aria-hidden="true" className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold text-foreground">Acesso</h2>
            <p className="mt-1 text-xs leading-5">Manter uma experiência gratuita, direta e sem anúncios.</p>
          </div>
        </div>

        <section>
          <h2 className="text-xl font-semibold text-foreground">Parte do Ecossistema Kivai</h2>
          <p className="mt-3">
            O Streaming Kivai integra o Ecossistema Kivai, uma iniciativa que reúne projetos e soluções digitais. Cada projeto
            tem sua própria finalidade, e o streaming mantém seu compromisso com a música e com a divulgação de artistas
            independentes.
          </p>
        </section>
      </div>

      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
          Explorar músicas
        </Link>
        <a href="https://kivai.com.br" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 text-sm font-semibold text-foreground transition hover:border-primary/50 hover:text-primary">
          Conhecer o Ecossistema Kivai
        </a>
      </div>
    </main>
  );
}
