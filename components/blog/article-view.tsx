import Link from "next/link";
import Image from "next/image";
import { CalendarDays, ExternalLink, Tag as TagIcon, UserRound } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { sanitizePostHtml } from "@/lib/blog/sanitize";
import type { Post } from "@/lib/blog/types";
import { CopyArticleLinkButton } from "@/components/blog/copy-article-link-button";
import { listMusicCatalog } from "@/lib/music/repository";
import { listMusicArticleRecommendationIds } from "@/lib/music/article-recommendations";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";

const fullDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export async function ArticleView({ post, preview = false, blockVisibility = {}, sectionHref = "/blog", sectionLabel = "Blog", siteUrl = "https://www.kivai.com.br" }: { post: Post; preview?: boolean; blockVisibility?: Record<string, boolean>; sectionHref?: string; sectionLabel?: string; siteUrl?: string }) {
  const relatedTools = post.relatedToolSlugs.flatMap((slug) => { const tool = getToolBySlug(slug); return tool ? [tool] : []; });
  const musicEntityRecommendationIds = post.publicationTarget === "kivai_streaming"
    ? await listMusicArticleRecommendationIds(post.id)
    : [];
  const hasMusicRecommendations = post.publicationTarget === "kivai_streaming"
    && Boolean(post.recommendedMusicTrackIds?.length || musicEntityRecommendationIds.length);
  const musicCatalog = hasMusicRecommendations ? await listMusicCatalog() : [];
  const musicRecommendations = post.recommendedMusicTrackIds?.length
    ? musicCatalog.flatMap(item => item.albums.flatMap(album => album.tracks.filter(track => post.recommendedMusicTrackIds.includes(track.id)).map(track => ({ track, album, artist: item.artist }))))
    : [];
  const albumRecommendations = musicEntityRecommendationIds.flatMap(item => {
    if (!item.albumId) return [];
    const catalogItem = musicCatalog.find(entry => entry.albums.some(candidate => candidate.id === item.albumId && candidate.artistId === entry.artist.id));
    const album = catalogItem?.albums.find(candidate => candidate.id === item.albumId);
    return album && catalogItem ? [{ album, artist: catalogItem.artist }] : [];
  });
  const artistRecommendations = musicEntityRecommendationIds.flatMap(item => {
    if (!item.artistId) return [];
    const artist = musicCatalog.find(catalogItem => catalogItem.artist.id === item.artistId)?.artist;
    return artist ? [artist] : [];
  });
  const hasVisibleMusicRecommendations = musicRecommendations.length || albumRecommendations.length || artistRecommendations.length;
  const musicPrefix = hasVisibleMusicRecommendations ? await getMusicPathPrefix() : "";
  const published = post.originalPublishedAt ?? post.publishedAt ?? post.scheduledAt ?? post.createdAt;
  const visible = (key: string) => blockVisibility[key] !== false;
  return <main className={`mx-auto w-full max-w-5xl flex-1 px-4 pb-10 sm:px-6 lg:pb-16 ${post.publicationTarget === "kivai_streaming" ? "pt-52 sm:pt-28" : "pt-10 lg:pt-14"}`}>
    {preview ? <div className="mb-6 space-y-2 rounded-md border border-primary/25 bg-primary/5 p-4 text-sm"><p className="font-semibold text-foreground">Pré-visualização privada. Esta página não é indexável.</p>{post.status === "scheduled" && post.scheduledAt ? <p className="flex flex-wrap items-center gap-2 text-foreground"><CalendarDays className="size-4 text-primary" /><strong>Publicação agendada:</strong><time dateTime={post.scheduledAt}>{fullDate.format(new Date(post.scheduledAt))} (horário de Brasília)</time></p> : <p className="text-muted-foreground">Status: {post.status === "published" ? "Publicada" : post.status === "draft" ? "Rascunho" : "Arquivada"}</p>}</div> : null}
    <nav aria-label="Breadcrumb" className="mb-8 text-xs text-muted-foreground"><Link href="/">Início</Link><span className="mx-2">/</span><Link href={sectionHref}>{sectionLabel}</Link>{post.category ? <><span className="mx-2">/</span><Link href={`${sectionHref}/categoria/${post.category.slug}`}>{post.category.name}</Link></> : null}</nav>
    <article>{visible("header") ? <header className="mx-auto max-w-4xl"><div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">{post.category ? <Link href={`${sectionHref}/categoria/${post.category.slug}`} className="border border-primary/30 bg-primary/10 px-2 py-1 text-primary">{post.category.name}</Link> : null}<span className="flex items-center gap-1"><UserRound className="size-3.5" />{post.author}</span><time className="flex items-center gap-1" dateTime={published}><CalendarDays className="size-3.5" />{fullDate.format(new Date(published))}</time></div><h1 className="text-balance text-3xl font-semibold leading-tight sm:text-5xl">{post.title}</h1>{visible("subtitle") && post.subtitle ? <p className="mt-5 text-lg leading-relaxed text-muted-foreground sm:text-xl">{post.subtitle}</p> : null}</header> : null}
      {post.publicationTarget === "kivai_streaming" && !preview && visible("share") ? <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-end gap-2">
        <span className="mr-1 text-xs text-muted-foreground">Compartilhar</span>
        <CopyArticleLinkButton className="inline-flex items-center gap-2 border border-border px-3 py-2 text-xs font-medium text-muted-foreground transition hover:border-primary hover:text-foreground" />
        <a className="border border-border px-3 py-2 text-xs transition hover:border-primary" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${siteUrl}${sectionHref}/${post.slug}`)}`} target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a className="border border-border px-3 py-2 text-xs transition hover:border-primary" href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${siteUrl}${sectionHref}/${post.slug}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      </div> : null}
      {visible("cover") && post.cover ? <figure className="my-10"><Image src={post.cover.url} alt={post.coverAlt || post.cover.alt} width={post.cover.width} height={post.cover.height} unoptimized sizes="(max-width: 1024px) 100vw, 1024px" className="max-h-[620px] w-full object-cover" /><figcaption className="mt-2 text-xs text-muted-foreground">{post.coverCaption || post.cover.caption}{post.coverCredit || post.cover.credit ? <span> · {post.coverCredit || post.cover.credit}</span> : null}</figcaption></figure> : null}
      {visible("content") ? <div className="blog-article mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: sanitizePostHtml(post.content) }} /> : null}
      {visible("source") && (post.sourceName || post.sourceUrl) ? <section className="mx-auto mt-10 max-w-3xl border-l-2 border-primary bg-muted/70 p-4"><h2 className="text-sm font-semibold">Fonte</h2><p className="mt-1 text-sm text-muted-foreground">{post.sourceUrl ? <a href={post.sourceUrl} rel="nofollow noopener noreferrer" target="_blank" className="inline-flex items-center gap-1 text-primary hover:underline">{post.sourceName || new URL(post.sourceUrl).hostname}<ExternalLink className="size-3" /></a> : post.sourceName}</p></section> : null}
      {visible("tags") && post.tags.length ? <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center gap-2"><TagIcon className="size-4 text-muted-foreground" />{post.tags.map((tag) => <span key={tag.id} className="border border-border px-2 py-1 text-xs text-muted-foreground">{tag.name}</span>)}</div> : null}
      {post.publicationTarget !== "kivai_streaming" && visible("relatedTools") && relatedTools.length ? <section className="mx-auto mt-12 max-w-3xl border-t border-border pt-8"><h2 className="text-xl font-semibold">Ferramentas relacionadas</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{relatedTools.map((tool) => <Link key={tool.slug} href={`/ferramentas/${tool.slug}`} className="border border-border bg-card p-4 transition hover:border-primary"><strong className="text-sm">{tool.name}</strong><p className="mt-1 text-xs text-muted-foreground">{tool.description}</p></Link>)}</div></section> : null}
      {post.publicationTarget === "kivai_streaming" && hasVisibleMusicRecommendations ? <section className="mx-auto mt-12 max-w-3xl border-t border-border pt-8"><h2 className="text-xl font-semibold">Você também pode gostar</h2><p className="mt-1 text-sm text-muted-foreground">Continue descobrindo músicas no streaming do Kivai.</p><div className="mt-4 grid gap-3 sm:grid-cols-2">
        {albumRecommendations.map(({album,artist}) => <Link key={`album-${album.id}`} href={musicPath(musicPrefix, artist.slug, album.slug)} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition hover:border-primary"><div className="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">{album.coverUrl ? <Image src={album.coverUrl} alt={`Capa de ${album.title}`} width={64} height={64} unoptimized className="size-full object-cover" /> : null}</div><span className="min-w-0"><strong className="block truncate text-sm">{album.title}</strong><span className="block truncate text-xs text-muted-foreground">{artist.name} · Álbum</span><span className="mt-1 inline-block text-xs font-semibold text-primary">Ver álbum</span></span></Link>)}
        {artistRecommendations.map(artist => <Link key={`artist-${artist.id}`} href={musicPath(musicPrefix, artist.slug)} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition hover:border-primary"><div className="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">{artist.photoUrl ? <Image src={artist.photoUrl} alt={`Foto de ${artist.name}`} width={64} height={64} unoptimized className="size-full object-cover" /> : null}</div><span className="min-w-0"><strong className="block truncate text-sm">{artist.name}</strong><span className="block truncate text-xs text-muted-foreground">Artista</span><span className="mt-1 inline-block text-xs font-semibold text-primary">Conhecer artista</span></span></Link>)}
        {musicRecommendations.map(({track,album,artist}) => <Link key={track.id} href={musicPath(musicPrefix,artist.slug,album.slug,track.slug)} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition hover:border-primary"><div className="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">{album.coverUrl ? <Image src={album.coverUrl} alt="" width={64} height={64} unoptimized className="size-full object-cover" /> : null}</div><span className="min-w-0"><strong className="block truncate text-sm">{track.title}</strong><span className="block truncate text-xs text-muted-foreground">{artist.name} · {album.title}</span><span className="mt-1 inline-block text-xs font-semibold text-primary">Ouvir no streaming</span></span></Link>)}
      </div></section> : null}
      {!preview && visible("share") ? <section className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center gap-2 border-t border-border pt-6"><span className="mr-2 text-xs text-muted-foreground">Compartilhar</span><CopyArticleLinkButton className="inline-flex items-center gap-2 border border-border px-3 py-2 text-xs hover:border-primary" /><a className="border border-border px-3 py-2 text-xs hover:border-primary" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${siteUrl}${sectionHref}/${post.slug}`)}`} target="_blank" rel="noopener noreferrer">LinkedIn</a><a className="border border-border px-3 py-2 text-xs hover:border-primary" href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${siteUrl}${sectionHref}/${post.slug}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></section> : null}
    </article>
  </main>;
}
