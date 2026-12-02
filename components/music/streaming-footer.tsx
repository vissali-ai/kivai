import Link from "next/link";

export function StreamingFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-background/95">
      <div className="mx-auto w-full max-w-none px-4 py-5 pb-32 sm:px-6 md:py-7 md:pb-8">
        <div className="w-full text-center">
          <p className="text-sm font-semibold tracking-tight text-foreground">Streaming Kivai</p>
          <p className="mx-auto mt-1.5 w-full max-w-none text-xs leading-5 text-muted-foreground md:mt-2 md:text-sm md:leading-6">
            Plataforma gratuita e sem anúncios dedicada à descoberta e divulgação de artistas independentes.
            Conectamos artistas e ouvintes para dar visibilidade a novos talentos.
          </p>
        </div>

        <nav aria-label="Links institucionais do Streaming Kivai" className="mx-auto mt-4 grid max-w-md grid-cols-2 items-center justify-items-center gap-x-3 gap-y-2.5 text-[11px] text-muted-foreground md:mt-5 md:flex md:max-w-none md:flex-wrap md:justify-center md:gap-x-5 md:gap-y-2 md:text-xs">
          <Link href="/quem-somos" className="font-medium text-foreground transition hover:text-primary hover:underline">Quem Somos</Link>
          <Link href="/como-funciona" className="font-medium text-foreground transition hover:text-primary hover:underline">Como Funciona</Link>
          <a href="https://kivai.com.br" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground transition hover:text-primary hover:underline">
            Ecossistema Kivai
          </a>
          <Link href="/privacidade" className="transition hover:text-foreground hover:underline">Privacidade</Link>
          <Link href="/termos" className="transition hover:text-foreground hover:underline">Termos de uso</Link>
          <Link href="/contato" className="col-span-2 justify-self-center transition hover:text-foreground hover:underline md:col-span-1">Contato</Link>
        </nav>

        <p className="mt-3 text-center text-[10px] text-muted-foreground/75 md:mt-4">
          © {new Date().getFullYear()} Streaming Kivai. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
}
