import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Como Funciona | Streaming Kivai",
  description: "Saiba como descobrir músicas, ouvir álbuns, salvar favoritos e criar playlists personalizadas no Streaming Kivai.",
  alternates: { canonical: "https://streaming.kivai.com.br/como-funciona" },
};

export default function HowStreamingWorksPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-32 text-foreground sm:px-6 sm:pt-28">
      <Link href="/" className="inline-flex min-h-9 items-center text-sm text-muted-foreground transition hover:text-foreground">
        Voltar ao streaming
      </Link>

      <header className="mt-8 border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Guia de uso</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">Como Funciona</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
          Descubra artistas, escolha o que quer ouvir e organize suas músicas. O Streaming Kivai foi pensado para ser simples de usar.
        </p>
      </header>

      <div className="mt-8 space-y-8 text-sm leading-7 text-muted-foreground sm:text-base">
        <section>
          <h2 className="text-xl font-semibold text-foreground">1. Encontre o que deseja ouvir</h2>
          <p className="mt-3">
            Explore os artistas em destaque, os lançamentos, os álbuns recomendados e os estilos musicais.
            Se já tiver algo em mente, use a busca para localizar artistas, álbuns ou músicas.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">2. Escolha e reproduza</h2>
          <p className="mt-3">
            Abra um artista ou álbum e selecione a faixa que deseja ouvir. Os controles de reprodução permitem
            pausar, continuar, avançar, voltar e acompanhar o progresso da música. Ao terminar uma faixa, a próxima
            segue a sequência disponível no álbum ou na playlist, sem embaralhamento automático.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">3. Crie sua conta e monte suas playlists</h2>
          <p className="mt-3">
            Faça login para acessar sua biblioteca pessoal. Nela, você pode criar playlists com os nomes que preferir,
            adicionar músicas, remover faixas, excluir playlists e reproduzir a sequência que organizou.
          </p>
          <p className="mt-3">
            Enquanto navega, também pode salvar álbuns, artistas, estilos e músicas nos favoritos para encontrá-los
            com mais facilidade depois.
          </p>
          <p className="mt-4">
            <Link href="/conta/login?next=%2Fminha-biblioteca" className="font-semibold text-primary underline-offset-4 hover:underline">
              Entrar ou criar uma conta
            </Link>
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">4. Ouça sem comerciais no meio das músicas</h2>
          <p className="mt-3">
            O Streaming Kivai é gratuito e não exibe anúncios comerciais durante a reprodução das faixas.
            Assim, você pode acompanhar um álbum ou playlist sem pausas publicitárias entre as músicas.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">5. Use no computador ou no celular</h2>
          <p className="mt-3">
            A plataforma se adapta a diferentes tamanhos de tela. Você pode navegar, pesquisar e ouvir pelo computador,
            tablet ou celular, com os controles de reprodução disponíveis durante a navegação.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">Recursos disponíveis</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Busca de artistas, álbuns e músicas.</li>
            <li>Álbuns recomendados, lançamentos e navegação por estilos musicais.</li>
            <li>Reprodução com controles de pausa, avanço, retorno e progresso.</li>
            <li>Continuidade da sequência de faixas, sem embaralhamento automático.</li>
            <li>Conta pessoal e biblioteca de playlists.</li>
            <li>Criação e gerenciamento de playlists personalizadas.</li>
            <li>Favoritos para salvar músicas, álbuns, artistas e estilos.</li>
            <li>Experiência gratuita e sem anúncios comerciais durante as músicas.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-foreground">E para quem é artista?</h2>
          <p className="mt-3">
            O Streaming Kivai também existe para ampliar a descoberta de artistas independentes.
            Se você deseja divulgar seu trabalho pela plataforma, utilize o canal de contato indicado no site.
          </p>
        </section>
      </div>

      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
          Explorar músicas
        </Link>
        <Link href="/minha-biblioteca" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 text-sm font-semibold text-foreground transition hover:border-primary/50 hover:text-primary">
          Acessar minha biblioteca
        </Link>
      </div>
    </main>
  );
}
