import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { MusicSubmissionForm } from "@/components/music/music-submission-form";
import { getPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  const isStreamingHost = host === "streaming.kivai.com.br";
  const pathname = isStreamingHost ? "/divulgue-sua-musica" : "/musica/divulgue-sua-musica";
  return {
    ...getPageMetadata({
      title: "Divulgue sua música independente grátis | Kivai",
      description: isStreamingHost ? "Publique músicas e álbuns gratuitamente no Kivai. Apresente sua biografia e alcance ouvintes que podem conhecer sua história com o Guia gratuito de Música e Cultura." : "Publique músicas e álbuns gratuitamente no Kivai. Envie suas faixas, capa e biografia para avaliação e alcance novos ouvintes.",
      pathname,
    }),
    keywords: [
      "como divulgar música independente de graça",
      "plataforma de streaming sem anúncios para artistas",
      "publicar álbum grátis",
      "enviar música independente gratuitamente",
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
  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-28 text-foreground sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-5xl">
        <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#21113d] text-white shadow-xl">
          <div className="grid min-h-[440px] md:grid-cols-[1.05fr_0.95fr]">
            <div className="relative z-10 flex flex-col items-start justify-center px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FFED15]">Kivai Música</p>
              <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.06] tracking-tight sm:text-5xl lg:text-[3.6rem]">Música independente merece ser ouvida.</h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-white/70 sm:text-lg">Publique seu álbum gratuitamente no Kivai e apresente seu trabalho a novos ouvintes em uma plataforma de streaming sem anúncios.</p>
              <a href="#enviar-musica" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#FFED15] px-7 py-3 text-sm font-bold text-[#3B0B4D] transition hover:bg-[#F5DF00]">Publique sua música</a>
              <p className="mt-3 text-xs text-white/50">Envio gratuito · Publicação após aprovação</p>
            </div>
            <div className="relative flex min-h-[150px] items-center justify-center overflow-hidden px-5 py-7 md:min-h-full">
              <div aria-hidden="true" className="absolute size-52 rounded-full bg-[#FFED15]/[0.06] blur-2xl" />
              <Image
                src="/music-assets/artist-community-circles.webp"
                alt="Artistas e público celebrando a música"
                width={432}
                height={72}
                priority
                unoptimized
                className="relative h-auto w-full max-w-[432px] object-contain"
              />
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-4xl gap-8 py-10 md:grid-cols-2 md:py-14">
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Como divulgar música independente de graça?</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              No Kivai, qualquer pessoa pode enviar músicas e solicitar a publicação de um álbum sem pagar pelo envio. Basta informar os dados do artista, adicionar as faixas, incluir uma imagem e, se desejar, uma biografia. A pessoa responsável pelo envio deve possuir autorização para disponibilizar o conteúdo. A equipe analisa o material antes da publicação.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Envio aberto a qualquer pessoa</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Qualquer pessoa pode realizar o cadastro e enviar arquivos musicais para análise, mesmo que não seja o próprio artista. Quem faz o envio precisa ter autorização do artista ou dos titulares dos direitos para disponibilizar o conteúdo. A publicação acontece somente após aprovação editorial.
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
                <li key={item} className="border-l-2 border-[#FFED15]/70 py-1 pl-3 text-sm leading-6 text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {host === "streaming.kivai.com.br" ? (
          <section className="mb-6 rounded-2xl border border-primary/25 bg-primary/[0.045] p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Mais do que publicar músicas</p>
            <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Ajude o público a conhecer a história por trás do seu som.</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              No Streaming Kivai, ouvintes podem abrir o Guia de Música e Cultura enquanto escutam uma faixa e pesquisar sobre o artista que está tocando — conhecer sua história, trajetória, carreira, curiosidades e discografia sem sair da plataforma. Esse recurso é gratuito para todos os ouvintes, sem assinatura ou créditos. Por isso, capriche na biografia e nas informações do seu perfil: elas ajudam a apresentar seu trabalho a quem está descobrindo sua música.
            </p>
          </section>
        ) : null}
        <section id="enviar-musica" className="scroll-mt-28 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-7">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Envie seu álbum para o Kivai</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Qualquer pessoa pode preencher os dados e enviar as músicas, desde que tenha autorização para disponibilizar o conteúdo. Aceite os termos de distribuição; o material será revisado antes de entrar no catálogo.
            </p>
          </div>
          <MusicSubmissionForm isStreamingHost={host === "streaming.kivai.com.br"} />
        </section>

        <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-5 text-muted-foreground">
          O envio não garante publicação automática. Cada submissão passa por análise. Consulte os <Link href={termsHref} className="font-medium text-primary underline underline-offset-2">termos de distribuição musical</Link>.
        </p>
      </div>
    </main>
  );
}
