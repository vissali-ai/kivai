import Link from "next/link";

export function StreamingFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-background/95">
      <div className="mx-auto w-full max-w-none px-4 py-5 pb-32 sm:px-6 md:py-7 md:pb-8">
        <div className="w-full text-center">
          <p className="text-sm font-semibold tracking-tight text-foreground">Streaming Kivai</p>
          <p className="mx-auto mt-1.5 w-full max-w-none text-xs leading-5 text-muted-foreground md:mt-2 md:text-sm md:leading-6">
            Plataforma gratuita e sem anúncios dedicada à descoberta e divulgação de artistas independentes.
            Ouça suas músicas, conheça a história de quem está tocando com o Guia gratuito de Música e Cultura e descubra novos talentos sem sair daqui.
          </p>
        </div>

        <div className="mt-4 flex justify-center md:mt-5">
          <Link href="/divulgue-sua-musica" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Enviar música
          </Link>
        </div>

        <nav aria-label="Links institucionais do Streaming Kivai" className="mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-muted-foreground md:mt-5 md:gap-x-6 md:text-xs">
          <Link href="/quem-somos" className="font-medium text-foreground transition hover:text-primary hover:underline">Quem Somos</Link>
          <Link href="/como-funciona" className="font-medium text-foreground transition hover:text-primary hover:underline">Como Funciona</Link>
          <Link href="/contato" className="font-medium text-foreground transition hover:text-primary hover:underline">Contato</Link>
          <details className="relative">
            <summary className="cursor-pointer list-none font-medium text-foreground transition hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              Informações legais
            </summary>
            <div className="absolute bottom-full left-1/2 z-20 mb-2 flex min-w-40 -translate-x-1/2 flex-col rounded-lg border border-border bg-card p-2 text-left shadow-lg">
              <Link href="/privacidade" className="rounded px-3 py-2 transition hover:bg-muted hover:text-foreground">Privacidade</Link>
              <Link href="/termos" className="rounded px-3 py-2 transition hover:bg-muted hover:text-foreground">Termos de uso</Link>
            </div>
          </details>
        </nav>

        <p className="mt-3 text-center text-[10px] text-muted-foreground/75 md:mt-4">
          © {new Date().getFullYear()} Streaming Kivai. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}
