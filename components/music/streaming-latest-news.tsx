import Image from "next/image";
import Link from "next/link";
import type { Post } from "@/lib/blog/types";
import { ArrowRight, Newspaper } from "lucide-react";

function formatPublishedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function StreamingLatestNews({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;

  return (
    <section aria-labelledby="streaming-latest-news-title" className="mt-10 border-t border-border pt-8 md:mt-12 md:pt-10">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary md:text-xs">Música e entretenimento</p>
          <h2 id="streaming-latest-news-title" className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">Últimas notícias</h2>
          <p className="mt-1 text-xs text-muted-foreground md:text-sm">Fique por dentro do que acontece no universo musical.</p>
        </div>
        <Link href="/noticias" className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold text-primary transition hover:bg-primary/10 hover:underline md:text-sm">
          Ver todas <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {posts.slice(0, 4).map((post) => {
          const imageUrl = post.cover?.url || post.ogImage;
          const publishedDate = formatPublishedDate(post.publishedAt || post.createdAt);
          return (
            <article key={post.id} className="group min-w-0 overflow-hidden rounded-xl border border-border bg-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
              <Link href={`/noticias/${post.slug}`} className="flex h-full flex-col rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                  {imageUrl ? (
                    <Image
                      src={imageUrl}
                      alt={post.coverAlt || post.title}
                      fill
                      unoptimized
                      sizes="(max-width: 767px) 46vw, (max-width: 1200px) 23vw, 280px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/15 via-muted to-muted-foreground/10">
                      <Newspaper aria-hidden="true" className="size-8 text-muted-foreground/60" />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3 md:p-4">
                  <div className="flex min-h-4 items-center justify-between gap-2">
                    <span className="truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-primary md:text-[10px]">{post.category?.name || "Notícias"}</span>
                    {publishedDate ? <time dateTime={post.publishedAt || post.createdAt} className="shrink-0 text-[9px] text-muted-foreground md:text-[10px]">{publishedDate}</time> : null}
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-foreground group-hover:text-primary md:text-sm">{post.title}</h3>
                  <p className="mt-1.5 line-clamp-3 text-[10px] leading-relaxed text-muted-foreground md:text-xs">{post.excerpt}</p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[10px] font-semibold text-primary md:text-xs">
                    Ler notícia <ArrowRight aria-hidden="true" className="size-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            </article>
          );
        })}
      </div>
      <div className="mt-5 text-center md:hidden">
        <Link href="/noticias" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:text-primary">
          Ver mais notícias <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}
