import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function StreamingFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-background/95">
      <div className="mx-auto w-full max-w-none px-4 py-6 pb-36 sm:px-6 md:py-8 md:pb-8">
        <div className="w-full text-center">
          <p className="text-sm font-semibold tracking-tight text-foreground">Streaming Kivai</p>
          <p className="mx-auto mt-2 w-full max-w-none text-xs leading-6 text-muted-foreground md:text-sm">
            Uma plataforma gratuita e sem anúncios, criada para ampliar a descoberta e a divulgação de artistas independentes.
            Nosso propósito é aproximar artistas e ouvintes e dar visibilidade a novos talentos.
          </p>
        </div>

        <nav aria-label="Links institucionais do Streaming Kivai" className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-3 text-[11px] text-muted-foreground md:gap-x-5 md:text-xs">
          <Link href="/quem-somos" className="font-medium text-foreground transition hover:text-primary hover:underline">Quem Somos</Link>
          <span aria-hidden="true" className="text-border">•</span>
          <a href="https://kivai.com.br" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-foreground transition hover:text-primary hover:underline">
            Ecossistema Kivai <ArrowUpRight aria-hidden="true" className="size-3" />
          </a>
          <span aria-hidden="true" className="text-border">•</span>
          <Link href="/privacidade" className="transition hover:text-foreground hover:underline">Privacidade</Link>
          <span aria-hidden="true" className="text-border">•</span>
          <Link href="/termos" className="transition hover:text-foreground hover:underline">Termos de uso</Link>
          <span aria-hidden="true" className="text-border">•</span>
          <Link href="/contato" className="transition hover:text-foreground hover:underline">Contato</Link>
        </nav>

        <p className="mt-4 text-center text-[10px] text-muted-foreground/75">
          © {new Date().getFullYear()} Streaming Kivai. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}
