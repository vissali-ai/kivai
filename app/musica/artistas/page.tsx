import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listMusicArtists } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";

type PageProps = {
  searchParams: Promise<{ page?: string }>;
};

export const metadata: Metadata = {
  title: "Todos os artistas | Kivai Música",
  description: "Explore todos os artistas publicados no Kivai Música.",
  alternates: { canonical: "/musica/artistas" },
};

export default async function MusicArtistsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const currentPage = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const [artists, pathPrefix] = await Promise.all([
    listMusicArtists(),
    getMusicPathPrefix(),
  ]);
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(artists.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleArtists = artists.slice((safePage - 1) * pageSize, safePage * pageSize);
  const basePath = musicPath(pathPrefix, "artistas");
  const pageHref = (page: number) => page === 1 ? basePath : `${basePath}?page=${page}`;

  return (
    <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6 sm:pt-20">
      <div className="mx-auto max-w-6xl">
        <Link href={pathPrefix || "/"} className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground">
          <ChevronLeft className="size-4" /> Voltar para músicas
        </Link>

        <header className="mb-7 mt-5">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Catálogo completo</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Todos os artistas</h1>
          <p className="mt-2 text-sm text-muted-foreground">{artists.length} {artists.length === 1 ? "artista publicado" : "artistas publicados"}</p>
        </header>

        {visibleArtists.length ? (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-5">
              {visibleArtists.map((artist) => (
                <Link key={artist.id} href={musicPath(pathPrefix, artist.slug)} className="group min-w-0">
                  <div className="relative mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-full bg-muted">
                    {artist.photoUrl ? (
                      <Image src={artist.photoUrl} alt={artist.name} fill sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 18vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-5xl font-semibold text-muted-foreground">{artist.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}</span>
                    )}
                  </div>
                  <h2 className="mt-3 truncate text-center text-sm font-semibold">{artist.name}</h2>
                </Link>
              ))}
            </div>

            {totalPages > 1 ? (
              <nav aria-label="Paginação dos artistas" className="mt-10 flex items-center justify-between border-t border-border pt-5">
                {safePage > 1 ? (
                  <Link href={pageHref(safePage - 1)} rel="prev" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium transition hover:bg-muted">
                    <ChevronLeft className="size-4" /> Anterior
                  </Link>
                ) : <span />}
                <span className="text-sm tabular-nums text-muted-foreground">Página {safePage} de {totalPages}</span>
                {safePage < totalPages ? (
                  <Link href={pageHref(safePage + 1)} rel="next" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm font-medium transition hover:bg-muted">
                    Próxima <ChevronRight className="size-4" />
                  </Link>
                ) : <span />}
              </nav>
            ) : null}
          </>
        ) : (
          <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Ainda não há artistas publicados.</p>
        )}
      </div>
    </main>
  );
}
