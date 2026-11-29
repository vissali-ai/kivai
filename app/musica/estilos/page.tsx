import Link from "next/link";
import { ArrowLeft, Disc3 } from "lucide-react";
import { listMusicArtists, listMusicGenres } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { getMusicGenreIcon } from "@/lib/music/genre-icon";

export const metadata = {
  title: "Estilos musicais | Kivai Streaming",
  description: "Explore os estilos musicais disponíveis no Kivai Streaming.",
};

export default async function MusicGenresPage() {
  const [genres, artists, prefix] = await Promise.all([
    listMusicGenres(),
    listMusicArtists(),
    getMusicPathPrefix(),
  ]);
  const counts = new Map<string, number>();
  for (const artist of artists) {
    if (artist.genreId) counts.set(artist.genreId, (counts.get(artist.genreId) ?? 0) + 1);
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6">
      <div className="mx-auto max-w-6xl">
        <nav aria-label="Navegação" className="flex flex-wrap items-center gap-2">
          <Link href={prefix || "/"} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border px-3 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground">
            <ArrowLeft className="size-4" /> Voltar para o início
          </Link>
          <Link href={musicPath(prefix, "lancamentos")} className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-foreground">
            Todos os Álbuns
          </Link>
        </nav>

        <header className="mt-7">
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-primary">Kivai Streaming</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Estilos musicais</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Explore os estilos disponíveis e descubra artistas e álbuns de cada gênero.
          </p>
        </header>

        {genres.length ? (
          <section aria-label="Todos os estilos musicais" className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {genres.map((genre) => {
              const GenreIcon = getMusicGenreIcon(genre.name);
              const count = counts.get(genre.id) ?? 0;
              return (
                <Link
                  key={genre.id}
                  href={musicPath(prefix, "estilo", genre.slug)}
                  className="group flex min-h-32 flex-col justify-between rounded-2xl border border-border bg-card p-4 transition hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                    <GenreIcon className="size-5" strokeWidth={1.7} />
                  </span>
                  <span className="mt-5 min-w-0">
                    <span className="block truncate text-sm font-semibold">{genre.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {count} {count === 1 ? "artista" : "artistas"}
                    </span>
                  </span>
                </Link>
              );
            })}
          </section>
        ) : (
          <div className="mt-7 rounded-2xl border border-dashed border-border p-8 text-center">
            <Disc3 className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Nenhum estilo musical disponível no momento</p>
            <p className="mt-1 text-xs text-muted-foreground">Novos estilos serão publicados em breve.</p>
          </div>
        )}
      </div>
    </main>
  );
}
