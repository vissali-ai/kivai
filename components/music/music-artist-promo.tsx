import Link from "next/link";
import { ArrowUpRight, Music2 } from "lucide-react";

export function MusicArtistPromo({ href = "/divulgue-sua-musica" }: { href?: string }) {
  return (
    <section aria-label="Publique sua música no Kivai" className="my-8 sm:my-10">
      <Link href={href} className="group mx-auto flex max-w-5xl flex-col gap-3 rounded-2xl border border-violet-300/30 bg-gradient-to-r from-[#21113d] via-[#281743] to-[#1b1833] p-4 text-white shadow-sm transition hover:border-violet-300/60 hover:shadow-lg sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-5">
        <span className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-violet-200"><Music2 className="size-5" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold sm:text-base">É artista ou produtor?</span>
            <span className="mt-1 block text-xs leading-5 text-white/75 sm:text-sm">Publique seu álbum gratuitamente no Kivai e alcance novos ouvintes.</span>
          </span>
        </span>
        <span className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold transition group-hover:bg-white/15 sm:self-center sm:text-sm">
          Divulgar minha música <ArrowUpRight className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </section>
  );
}
