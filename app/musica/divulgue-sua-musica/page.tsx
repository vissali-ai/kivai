import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, CheckCircle2, Disc3, Headphones, Music2, UploadCloud } from "lucide-react";
import { MusicSubmissionForm } from "@/components/music/music-submission-form";
import { getPageMetadata } from "@/lib/seo";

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
  return (
    <main className="min-h-screen bg-background px-4 pb-20 pt-28 text-foreground sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-5xl">
        <section className="relative overflow-hidden rounded-3xl border border-violet-300/20 bg-gradient-to-br from-[#21113d] via-[#2b1747] to-[#17152f] px-5 py-8 text-white shadow-xl sm:px-9 sm:py-11">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-violet-500/20 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/4 size-64 rounded-full bg-fuchsia-500/10 blur-3xl" />
          <div className="relative grid gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-violet-100">
                <Music2 className="size-3.5" /> Kivai para artistas independentes
              </span>
              <h1 className="mt-5 max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Divulgue sua música independente gratuitamente
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/75 sm:text-base sm:leading-7">
                Publique seu álbum no Kivai, apresente seu trabalho a novos ouvintes e tenha suas músicas disponíveis em uma plataforma de streaming gratuita e sem anúncios.
              </p>
              <a href="#enviar-musica" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#28143f] transition hover:bg-violet-100">
                Enviar minha música <ArrowRight className="size-4" />
              </a>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                <UploadCloud className="size-6 text-violet-200" />
                <p className="mt-3 text-sm font-semibold">Envio gratuito</p>
                <p className="mt-1 text-xs leading-5 text-white/65">Envie suas faixas para avaliação.</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                <Headphones className="size-6 text-violet-200" />
                <p className="mt-3 text-sm font-semibold">Sem anúncios</p>
                <p className="mt-1 text-xs leading-5 text-white/65">Uma experiência de streaming focada na música.</p>
              </div>
              <div className="col-span-2 rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                <Disc3 className="size-6 text-violet-200" />
                <p className="mt-3 text-sm font-semibold">Álbuns e artistas independentes</p>
                <p className="mt-1 text-xs leading-5 text-white/65">Apresente sua identidade, biografia e repertório em um só lugar.</p>
              </div>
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
                <li key={item} className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
                  <CheckCircle2 className="mt-1 size-4 shrink-0 text-primary" /> {item}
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
