import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { MusicSubmissionForm } from "@/components/music/music-submission-form";
import { getPageMetadata } from "@/lib/seo";
import { listWeeklyHighlightAlbums } from "@/lib/music/repository";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  const isStreamingHost = host === "streaming.kivai.com.br";
  const pathname = isStreamingHost ? "/divulgue-sua-musica" : "/musica/divulgue-sua-musica";
  return {
    ...getPageMetadata({
      title: "Divulgue sua música independente grátis | Kivai",
      description: "Publique músicas e álbuns gratuitamente no Kivai. Envie suas faixas, capa e biografia para avaliação e alcance novos ouvintes em uma plataforma de streaming sem anúncios.",
      pathname,
    }),
    keywords: [
      "como divulgar música independente de graça",
      "alternativa gratuita ao Palco MP3",
      "plataforma de streaming sem anúncios para artistas",
      "publicar álbum grátis",
      "divulgar música independente",
    ],
  };
}

const benefits = [
  "Envio gratuito para avaliação",
  "Você envia músicas, capa e informações do artista",
  "Todos os lançamentos passam por moderação",
  "Após a aprovação, seu álbum entra no catálogo do Kivai",
];

export default async function DivulgueSuaMusicaPage() {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  const termsHref = host === "streaming.kivai.com.br" ? "/termos-de-distribuicao" : "/musica/termos-de-distribuicao";
  const featuredAlbums = (await listWeeklyHighlightAlbums(3)).filter(album => Boolean(album.coverUrl)).slice(0, 3);
  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-28 text-foreground sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-5xl">
        <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#171717] text-white shadow-xl">
          <div className="grid min-h-[440px] md:grid-cols-[1.05fr_0.95fr]">
            <div className="relative z-10 flex flex-col items-start justify-center px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#ff7955]">Kivai Música</p>
              <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.6rem]">Música independente merece ser ouvida.</h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-white/70 sm:text-lg">Publique seu álbum gratuitamente no Kivai e apresente seu trabalho a novos ouvintes em uma plataforma de streaming sem anúncios.</p>
              <a href="#enviar-musica" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#f04b24] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#ff6038]">Publique sua música</a>
              <p className="mt-3 text-xs text-white/50">Envio gratuito · Publicação após aprovação</p>
            </div>
            <div className="relative min-h-[280px] overflow-hidden md:min-h-full">
              {featuredAlbums[0]?.coverUrl ? (
                <Image src={featuredAlbums[0].coverUrl} alt="Capa de álbum de artista independente disponível no Kivai" fill priority sizes="(max-width: 768px) 100vw, 48vw" unoptimized className="object-cover object-center" />
              ) : <div className="absolute inset-0 bg-[#292929]" />}
              <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/70 via-transparent to-transparent md:bg-gradient-to-r md:from-[#171717]/35 md:via-transparent md:to-transparent" />
              {featuredAlbums.length > 1 && (
                <div className="absolute bottom-6 right-6 flex -space-x-5">
                  {featuredAlbums.slice(1, 3).map((album, index) => (
                    <span key={album.id} className={"relative block size-20 overflow-hidden rounded-xl border-2 border-[#171717] shadow-xl sm:size-24 " + (index === 0 ? "-rotate-6" : "rotate-6")}>
                      <Image src={album.coverUrl} alt="" fill sizes="96px" unoptimized className="object-cover" />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-4xl gap-8 py-10 md:grid-cols-2 md:py-14">
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Como divulgar música independente de graça?</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              No Kivai, artistas independentes podem enviar suas músicas e solicitar a publicação de um álbum sem pagar pelo envio. Basta informar o nome artístico, adicionar as faixas, incluir uma imagem e, se desejar, uma biografia. A equipe analisa o material antes da publicação.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Uma alternativa gratuita ao Palco MP3</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Se você procura outra plataforma para apresentar seu trabalho, o Kivai oferece um processo de envio gratuito para artistas independentes. O catálogo é organizado por artistas, álbuns e músicas, com publicação após aprovação editorial.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Plataforma de streaming sem anúncios para artistas</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              O Streaming Kivai é dedicado à descoberta musical e oferece uma experiência de audição sem anúncios. Os artistas podem enviar seus lançamentos para avaliação e, quando aprovados, passam a integrar o catálogo disponível aos ouvintes.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Como funciona a publicação?</h2>
            <ul className="mt-3 space-y-2.5">
              {benefits.map(item => (
                <li key={item} className="border-l-2 border-[#f04b24]/60 py-1 pl-3 text-sm leading-6 text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="enviar-musica" className="scroll-mt-28 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-7">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Envie seu álbum para o Kivai</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Preencha os dados essenciais, envie suas músicas e aceite os termos de distribuição. Seu material será revisado antes de entrar no catálogo.
            </p>
          </div>
          <MusicSubmissionForm />
        </section>

        <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-5 text-muted-foreground">
          O envio não garante publicação automática. Cada submissão passa por análise. Consulte os <Link href={termsHref} className="font-medium text-primary underline underline-offset-2">termos de distribuição musical</Link>.
        </p>
      </div>
    </main>
  );
}
