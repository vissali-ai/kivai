import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, Heart, Music2, Radio } from "lucide-react";

export const metadata: Metadata = {
  title: "Quem Somos | Streaming Kivai",
  description: "Conheça o propósito do Streaming Kivai: uma plataforma gratuita e sem anúncios para descobrir e divulgar artistas independentes.",
  alternates: { canonical: "https://streaming.kivai.com.br/quem-somos" },
};

export default async function StreamingAboutPage() {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  if (host !== "streaming.kivai.com.br") notFound();

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-28 text-foreground sm:px-6">
      <Link href="/" className="inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground">
        <ArrowLeft aria-hidden="true" className="size-4" /> Voltar ao streaming
      </Link>

      <header className="mt-8 border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Nossa missão</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">Quem Somos</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
          Música merece ser descoberta. Artistas independentes merecem espaço para serem ouvidos.
        </p>
      </header>

      <div className="mt-8 space-y-7 text-sm leading-7 text-muted-foreground sm:text-base">
        <p>
          O Streaming Kivai é uma plataforma gratuita e sem anúncios, criada com o propósito de divulgar artistas independentes
          e facilitar a descoberta de novas músicas. Queremos aproximar quem cria música de quem gosta de conhecer novos sons.
        </p>
        <p>
          Acreditamos que talento existe em todos os lugares e que a música independente precisa de mais oportunidades de
          visibilidade. Por isso, reunimos artistas, álbuns e estilos musicais em uma experiência simples, acessível e pensada
          para valorizar a produção musical.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <Music2 aria-hidden="true" className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold text-foreground">Descoberta</h2>
            <p className="mt-1 text-xs leading-5">Ajudar ouvintes a encontrar artistas, estilos e lançamentos.</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Heart aria-hidden="true" className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold text-foreground">Valorização</h2>
            <p className="mt-1 text-xs leading-5">Dar visibilidade à diversidade e à criatividade independente.</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <Radio aria-hidden="true" className="size-5 text-primary" />
            <h2 className="mt-3 font-semibold text-foreground">Acesso</h2>
            <p className="mt-1 text-xs leading-5">Oferecer uma experiência gratuita, direta e sem anúncios.</p>
          </div>
        </div>

        <p>
          O Streaming Kivai integra o Ecossistema Kivai, um conjunto de iniciativas digitais que compartilham o compromisso
          com experiências úteis, acessíveis e desenvolvidas com tecnologia.
        </p>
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
