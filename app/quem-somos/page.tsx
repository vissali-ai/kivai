import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Quem Somos | Streaming Kivai",
  description: "Conheça o Streaming Kivai, uma plataforma gratuita e sem anúncios dedicada à descoberta e divulgação de artistas independentes.",
  alternates: { canonical: "https://streaming.kivai.com.br/quem-somos" },
};

export default function StreamingAboutPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-32 text-foreground sm:px-6 sm:pt-28">
      <Link href="/" className="inline-flex min-h-9 items-center text-sm text-muted-foreground transition hover:text-foreground">
        Voltar ao streaming
      </Link>

      <header className="mt-8 border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Nossa missão</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">Quem Somos</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
          Música merece ser descoberta. Artistas independentes merecem espaço, visibilidade e oportunidades para serem ouvidos.
        </p>
      </header>

      <div className="mt-8 space-y-8 text-sm leading-7 text-muted-foreground sm:text-base">
        <section>
          <h2 className="text-xl font-semibold text-foreground">Sobre o Streaming Kivai</h2>
          <p className="mt-3">
            O Streaming Kivai é uma plataforma gratuita e sem anúncios, criada para divulgar artistas independentes e facilitar
            a descoberta de novas músicas. Queremos aproximar quem cria música de quem gosta de conhecer novos sons,
            oferecendo um espaço digital simples e acessível para explorar artistas, álbuns e estilos musicais. Com o Guia gratuito de Música e Cultura, os ouvintes também podem pesquisar sobre o artista que está tocando e conhecer sua história sem sair da plataforma.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">Por que existimos</h2>
          <p className="mt-3">
            Acreditamos que talento existe em todos os lugares e que a música independente merece ser encontrada por novos
            públicos. Nosso propósito é ampliar as oportunidades de descoberta, dar visibilidade a diferentes trajetórias
            musicais e aproximar artistas e ouvintes.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">O que orienta nosso trabalho</h2>
          <div className="mt-4 space-y-5">
            <div>
              <h3 className="font-semibold text-foreground">Descoberta</h3>
              <p>Facilitar o encontro entre ouvintes, artistas, álbuns, estilos e novos lançamentos — e aproximar o público da história de quem faz música por meio do Guia gratuito de Música e Cultura.</p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Valorização</h3>
              <p>Contribuir para que a diversidade e a criatividade de artistas independentes alcancem novos públicos.</p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Acesso</h3>
              <p>Oferecer uma experiência gratuita, simples e sem anúncios comerciais durante a reprodução das músicas.</p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">Parte do Ecossistema Kivai</h2>
          <p className="mt-3">
            O Streaming Kivai integra o Ecossistema Kivai, uma iniciativa que reúne projetos e soluções digitais.
            Cada projeto tem sua própria finalidade, e o streaming mantém seu compromisso com a música e com a
            divulgação de artistas independentes.
          </p>
        </section>
      </div>

      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/como-funciona" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
          Conhecer a plataforma
        </Link>
        <a href="https://kivai.com.br" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 text-sm font-semibold text-foreground transition hover:border-primary/50 hover:text-primary">
          Conhecer o Ecossistema Kivai
        </a>
      </div>
    </main>
  );
}
