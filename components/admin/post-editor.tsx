"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Save, Send } from "lucide-react";
import { CoverImageUpload } from "@/components/admin/cover-image-upload";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { EditorialAiPanel } from "@/components/admin/editorial-ai-panel";
import type { EditorialAiArticle, EditorialBase } from "@/lib/blog/editorial-ai";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/blog/slug";
import type { Category, Media, Post, PostInput, PostStatus } from "@/lib/blog/types";

type ToolOption = { slug: string; name: string };
const blank: PostInput = {
  publicationTarget: "kivai_blog",
  title: "", subtitle: "", slug: "", excerpt: "", content: "<p></p>", status: "draft", author: "Kivai",
  sourceName: "", sourceUrl: "", originalPublishedAt: null, categoryId: null, coverMediaId: null,
  coverAlt: "", coverCaption: "", coverCredit: "", coverSource: "", coverSourceUrl: "",
  seoTitle: "", metaDescription: "", canonicalUrl: "", ogTitle: "", ogDescription: "", ogImage: "",
  relatedToolSlugs: [], recommendedMusicTrackIds: [], featured: false, featuredOrder: null, scheduledAt: null, tagNames: [],
  origin: "manual", reviewStatus: "not-required", generationModel: "", needsCover: false,
  primarySourceUrl: "", originalContribution: "", relevanceScore: 0, reviewedBy: "", reviewedAt: null,
};

function fromPost(post?: Post | null): PostInput {
  if (!post) return blank;
  const isUntouchedRssDraft = post.origin === "rss-agent"
    && post.generationModel === "source-only"
    && post.reviewStatus === "collected"
    && post.status === "draft"
    && Math.abs(new Date(post.updatedAt).getTime() - new Date(post.createdAt).getTime()) < 1_000;
  return {
    ...post,
    id: post.id,
    title: isUntouchedRssDraft ? "" : post.title,
    slug: isUntouchedRssDraft ? "" : post.slug,
    tagNames: post.tags.map((tag) => tag.name),
  };
}

function scheduledLocalValue(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export function PostEditor({ post, categories, tools, initialPublicationTarget = "kivai_blog" }: { post?: Post | null; categories: Category[]; tools: ToolOption[]; initialPublicationTarget?: "kivai_blog" | "kivai_streaming" }) {
  const router = useRouter();
  const [form, setForm] = useState<PostInput>(() => ({ ...fromPost(post), publicationTarget: post?.publicationTarget ?? initialPublicationTarget }));
  const [tagText, setTagText] = useState(() => form.tagNames.join(", "));
  const [cover, setCover] = useState<Media | null>(post?.cover ?? null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [musicOptions, setMusicOptions] = useState<Array<{ id: string; title: string; artist: string; albumTitle: string; genre: string }>>([]);
  const [musicSearch, setMusicSearch] = useState("");
  useEffect(() => {
    if (form.publicationTarget !== "kivai_streaming") return;
    let active = true;
    fetch("/api/admin/music", { cache: "no-store" }).then(response => response.ok ? response.json() : null).then(catalog => {
      if (!active || !catalog) return;
      const artists = new Map<string, string>((catalog.artists ?? []).map((artist: { id: string; name: string }) => [artist.id, artist.name] as const));
      const genres = new Map<string, string>((catalog.genres ?? []).map((genre: { id: string; name: string }) => [genre.id, genre.name] as const));
      const artistGenres = new Map<string, string>((catalog.artists ?? []).map((artist: { id: string; genreId?: string | null }) => [artist.id, artist.genreId ? genres.get(artist.genreId) ?? "" : ""] as const));
      const albums = new Map<string, { albumTitle: string; artist: string; genre: string }>((catalog.albums ?? []).map((album: { id: string; title: string; artistId: string }) => [album.id, { albumTitle: album.title, artist: artists.get(album.artistId) ?? "Artista", genre: artistGenres.get(album.artistId) ?? "" }] as const));
      setMusicOptions((catalog.tracks ?? []).filter((track: { status: string; albumId: string }) => track.status === "published" && albums.has(track.albumId)).map((track: { id: string; title: string; albumId: string }) => ({ id: track.id, title: track.title, ...albums.get(track.albumId)! })));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [form.publicationTarget]);
  const endpoint = form.id ? `/api/admin/posts/${form.id}` : "/api/admin/posts";
  const update = <K extends keyof PostInput>(key: K, value: PostInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  const tags = useMemo(() => tagText.split(",").map((tag) => tag.trim()).filter(Boolean), [tagText]);
  const selectedMusicOptions = useMemo(() => musicOptions.filter(track => (form.recommendedMusicTrackIds ?? []).includes(track.id)), [musicOptions, form.recommendedMusicTrackIds]);
  const filteredMusicOptions = useMemo(() => { const query = musicSearch.trim().toLocaleLowerCase("pt-BR"); if (query.length < 2) return []; return musicOptions.filter(track => `${track.title} ${track.artist} ${track.albumTitle} ${track.genre}`.toLocaleLowerCase("pt-BR").includes(query)).slice(0, 20); }, [musicOptions, musicSearch]);
  const sortedTools = useMemo(
    () => [...tools].sort((left, right) => left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" })),
    [tools],
  );
  async function save(status: PostStatus = form.status, preview = false) {
    setSaving(true); setMessage(status === "published" ? "Publicando..." : "Salvando...");
    const payload = { ...form, status, tagNames: tags };
    const response = await fetch(endpoint, { method: form.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) { setMessage(data.error ?? "Erro ao salvar"); return; }
    setForm((current) => ({ ...current, ...data, id: data.id, tagNames: tags }));
    setMessage("Salvo");
    if (preview) window.open(`/admin/blog/${data.id}/preview`, "_blank", "noopener,noreferrer");
    if ((status === "published" || status === "scheduled") && !preview) {
      router.push(`/admin/blog?status=${status}&channel=${form.publicationTarget ?? "kivai_blog"}`);
      router.refresh();
      return;
    }
    if (!form.id) router.replace(`/admin/blog/${data.id}`);
    router.refresh();
  }
  function applyEditorialArticle(article: EditorialAiArticle) {
    setForm((current) => ({
      ...current,
      title: article.title,
      subtitle: article.subtitle,
      excerpt: article.excerpt,
      content: article.contentHtml,
      seoTitle: article.seoTitle,
      metaDescription: article.metaDescription,
      slug: current.status === "draft" ? slugify(article.title) : current.slug,
      generationModel: article.model,
      author: "Marcus Vissali",
    }));
    setTagText(article.tags.join(", "));
  }
  function applyEditorialBase(base: EditorialBase) {
    setForm((current) => ({
      ...current, title: base.baseTitle, subtitle: base.baseSubtitle,
      excerpt: base.baseExcerpt, content: base.baseHtml,
      slug: current.status === "draft" ? slugify(base.baseTitle) : current.slug,
    }));
  }
  const inputClass = "h-10";
  const primaryStatus: PostStatus = form.status === "scheduled" ? "scheduled" : "published";
  return <main className="min-w-0 max-w-full overflow-x-hidden"><header className="mb-6 flex min-w-0 flex-wrap items-end justify-between gap-4"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Editor</p><h1 className="mt-1 text-3xl font-semibold">{form.id ? "Editar matéria" : "Nova matéria"}</h1><p className="mt-2 text-sm text-muted-foreground">O salvamento padrão mantém a matéria como rascunho.</p></div><div className="flex min-w-0 flex-wrap items-center gap-2"><span className={`text-xs ${message.includes("Erro") || message.includes("obrigatório") ? "text-red-400" : "text-muted-foreground"}`}>{message}</span><Button variant="outline" disabled={saving} onClick={() => save(form.status, true)}><Eye />Pré-visualizar</Button><Button variant="secondary" disabled={saving} onClick={() => save("draft")}><Save />Salvar rascunho</Button><Button disabled={saving} onClick={() => save(primaryStatus)}><Send />{primaryStatus === "scheduled" ? "Agendar publicação" : "Publicar"}</Button></div></header>
    {form.origin === "rss-agent" ? <div className="mb-5 border border-primary/30 bg-primary/10 p-4 text-sm"><strong>Esta é apenas uma pauta de referência.</strong><p className="mt-1 text-muted-foreground">Substitua o título e escreva sua matéria original. Ao publicar ou agendar, o sistema a transformará em uma nova publicação manual, redefinirá as datas e removerá a origem RSS, o marcador do agente e os dados de revisão.</p><p className="mt-1 text-muted-foreground">A fonte informada continuará visível como transparência editorial, sem indicar que o texto nasceu de um rascunho.</p></div> : null}
    <div className="min-w-0 space-y-5">
      {form.id && form.sourceUrl ? <EditorialAiPanel postId={form.id} sourceUrl={form.sourceUrl}
        onApplyArticle={applyEditorialArticle} onApplyBase={applyEditorialBase} /> : null}
      <section className="min-w-0 space-y-4 border border-border bg-card p-5"><h2 className="font-semibold">Conteúdo</h2><label className="block space-y-1.5 text-sm"><span>Título *</span><Input value={form.title} onChange={(e) => update("title", e.target.value)} className={inputClass} /></label><label className="block space-y-1.5 text-sm"><span>Subtítulo ou linha fina</span><Input value={form.subtitle} onChange={(e) => update("subtitle", e.target.value)} className={inputClass} /></label><label className="block space-y-1.5 text-sm"><span>Slug *</span><Input value={form.slug} onChange={(e) => update("slug", slugify(e.target.value))} className={inputClass} /></label><label className="block space-y-1.5 text-sm"><span>Resumo *</span><textarea value={form.excerpt} maxLength={320} onChange={(e) => update("excerpt", e.target.value)} className="min-h-24 w-full border border-input bg-background p-3 text-sm outline-none focus:border-ring" /><small className="text-muted-foreground">{form.excerpt.length}/320</small></label><div><span className="mb-1.5 block text-sm">Texto da matéria *</span><RichTextEditor value={form.content} onChange={(value) => update("content", value)} /></div></section>
      <section className="space-y-4 border border-border bg-card p-5"><h2 className="font-semibold">Fonte editorial</h2><p className="text-xs leading-5 text-muted-foreground">Informe a melhor fonte que sustenta o fato central. Ela aparece ao final da matéria como referência jornalística e não como origem do texto.</p><div className="grid gap-4 md:grid-cols-2"><label className="space-y-1.5 text-sm"><span>Fonte principal</span><Input value={form.sourceName} onChange={(e) => update("sourceName", e.target.value)} /></label><label className="space-y-1.5 text-sm"><span>URL da fonte</span><Input type="url" value={form.sourceUrl} onChange={(e) => update("sourceUrl", e.target.value)} /></label></div></section>
      <section className="space-y-4 border border-border bg-card p-5"><h2 className="font-semibold">SEO</h2><label className="block space-y-1.5 text-sm"><span>SEO Title</span><Input value={form.seoTitle} maxLength={70} onChange={(e) => update("seoTitle", e.target.value)} /><small className="text-muted-foreground">{form.seoTitle.length}/60 recomendado. Vazio usa o título.</small></label><label className="block space-y-1.5 text-sm"><span>Meta Description</span><textarea value={form.metaDescription} maxLength={180} onChange={(e) => update("metaDescription", e.target.value)} className="min-h-20 w-full border border-input bg-background p-3 text-sm" /><small className="text-muted-foreground">{form.metaDescription.length}/160 recomendado</small></label><label className="block space-y-1.5 text-sm"><span>Canonical</span><Input type="url" value={form.canonicalUrl} onChange={(e) => update("canonicalUrl", e.target.value)} placeholder="Vazio usa a URL da matéria" /></label><div className="grid gap-4 md:grid-cols-2"><label className="space-y-1.5 text-sm"><span>OG Title</span><Input value={form.ogTitle} onChange={(e) => update("ogTitle", e.target.value)} /></label><label className="space-y-1.5 text-sm"><span>OG Image</span><Input type="url" value={form.ogImage} onChange={(e) => update("ogImage", e.target.value)} /></label></div><label className="block space-y-1.5 text-sm"><span>OG Description</span><textarea value={form.ogDescription} onChange={(e) => update("ogDescription", e.target.value)} className="min-h-20 w-full border border-input bg-background p-3 text-sm" /></label></section>
      <section className="space-y-4 border border-border bg-card p-5"><h2 className="font-semibold">Publicação</h2><label className="block space-y-1.5 text-sm"><span>Destino da publicação *</span><select value={form.publicationTarget ?? "kivai_blog"} onChange={(e) => update("publicationTarget", e.target.value as "kivai_blog" | "kivai_streaming")} className="h-10 w-full border border-input bg-background px-3"><option value="kivai_blog">Postar no kivai.com.br</option><option value="kivai_streaming">Postar no streaming.kivai.com.br</option></select><small className="text-muted-foreground">A notícia será exibida exclusivamente no canal selecionado.</small></label><label className="block space-y-1.5 text-sm"><span>Status</span><select value={form.status} onChange={(e) => update("status", e.target.value as PostStatus)} className="h-10 w-full border border-input bg-background px-3"><option value="draft">Rascunho</option><option value="published">Publicada</option><option value="scheduled">Agendada</option><option value="archived">Arquivada</option></select></label>{form.status === "scheduled" ? <label className="block space-y-1.5 text-sm"><span>Publicar em</span><Input type="datetime-local" value={scheduledLocalValue(form.scheduledAt)} onChange={(e) => update("scheduledAt", e.target.value ? new Date(e.target.value).toISOString() : null)} /><small className="text-muted-foreground">Horário de Brasília</small></label> : null}<label className="block space-y-1.5 text-sm"><span>Autor *</span><Input value={form.author} onChange={(e) => update("author", e.target.value)} /></label><label className="block space-y-1.5 text-sm"><span>Categoria</span><select value={form.categoryId ?? ""} onChange={(e) => update("categoryId", e.target.value || null)} className="h-10 w-full border border-input bg-background px-3"><option value="">Sem categoria</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="block space-y-1.5 text-sm"><span>Tags</span><Input value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="Google, Gemini, Android" /><small className="text-muted-foreground">Separe por vírgulas.</small></label></section>
      <section className="space-y-4 border border-border bg-card p-5"><h2 className="font-semibold">Foto da matéria</h2><CoverImageUpload media={cover} onUploaded={(media) => { setCover(media); setForm((current) => ({ ...current, coverMediaId: media.id, coverAlt: current.coverAlt || media.alt, coverCaption: current.coverCaption || media.caption, coverCredit: current.coverCredit || media.credit, coverSource: current.coverSource || media.source, coverSourceUrl: current.coverSourceUrl || media.sourceUrl, needsCover: false })); }} /><label className="block space-y-1.5 text-sm"><span>Texto alternativo</span><Input value={form.coverAlt} onChange={(e) => update("coverAlt", e.target.value)} placeholder="Descreva brevemente o que aparece na foto" /></label><label className="block space-y-1.5 text-sm"><span>Legenda</span><Input value={form.coverCaption} onChange={(e) => update("coverCaption", e.target.value)} /></label><label className="block space-y-1.5 text-sm"><span>Crédito</span><Input value={form.coverCredit} onChange={(e) => update("coverCredit", e.target.value)} /></label><label className="block space-y-1.5 text-sm"><span>Origem</span><Input value={form.coverSource} onChange={(e) => update("coverSource", e.target.value)} /></label><label className="block space-y-1.5 text-sm"><span>URL da origem</span><Input type="url" value={form.coverSourceUrl} onChange={(e) => update("coverSourceUrl", e.target.value)} /></label></section>
      {form.publicationTarget === "kivai_streaming" ? <section className="space-y-4 border border-border bg-card p-5"><div><h2 className="font-semibold">Você também pode gostar</h2><p className="mt-1 text-xs text-muted-foreground">Pesquise por música, artista, álbum ou estilo musical e selecione as faixas que deseja recomendar ao final desta matéria.</p></div><Input value={musicSearch} onChange={event => setMusicSearch(event.target.value)} placeholder="Pesquisar por música, artista, álbum ou estilo musical..." aria-label="Pesquisar músicas, artistas, álbuns ou estilos musicais para recomendar" /><div className="space-y-2">{musicSearch.trim().length < 2 ? <p className="text-xs text-muted-foreground">Digite pelo menos 2 caracteres para pesquisar por música, artista, álbum ou estilo musical.</p> : filteredMusicOptions.length ? <div className="max-h-60 space-y-1 overflow-y-auto rounded-md border border-border p-2">{filteredMusicOptions.map(track => <label key={track.id} className="flex cursor-pointer items-start gap-3 rounded-md p-2 text-sm hover:bg-muted/60"><input className="mt-1" type="checkbox" checked={(form.recommendedMusicTrackIds ?? []).includes(track.id)} onChange={event => update("recommendedMusicTrackIds", event.target.checked ? [...(form.recommendedMusicTrackIds ?? []), track.id] : (form.recommendedMusicTrackIds ?? []).filter(id => id !== track.id))} /><span className="min-w-0"><strong className="block">{track.title}</strong><small className="block text-muted-foreground">{track.artist} · {track.albumTitle}{track.genre ? ` · ${track.genre}` : ""}</small></span></label>)}</div> : <p className="text-xs text-muted-foreground">Nenhuma música encontrada para essa pesquisa.</p>}</div><div className="space-y-2 border-t border-border pt-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Prévia das recomendações</h3><span className="text-xs text-muted-foreground">{selectedMusicOptions.length} selecionada(s)</span></div>{selectedMusicOptions.length ? <div className="space-y-2">{selectedMusicOptions.map(track => <div key={track.id} className="flex min-w-0 items-center justify-between gap-3 rounded-md bg-muted/50 p-3"><div className="min-w-0"><strong className="block truncate text-sm">{track.title}</strong><span className="block truncate text-xs text-muted-foreground">{track.artist} · {track.albumTitle}</span></div><Button type="button" size="sm" variant="ghost" onClick={() => update("recommendedMusicTrackIds", (form.recommendedMusicTrackIds ?? []).filter(id => id !== track.id))}>Remover</Button></div>)}</div> : <p className="text-xs text-muted-foreground">As músicas selecionadas aparecerão aqui.</p>}</div></section> : null}{form.publicationTarget === "kivai_blog" ? <section className="space-y-3 border border-border bg-card p-5"><h2 className="font-semibold">Ferramentas relacionadas</h2><div className="max-h-64 space-y-2 overflow-auto">{sortedTools.map((tool) => <label key={tool.slug} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.relatedToolSlugs.includes(tool.slug)} onChange={(e) => update("relatedToolSlugs", e.target.checked ? [...form.relatedToolSlugs, tool.slug] : form.relatedToolSlugs.filter((slug) => slug !== tool.slug))} />{tool.name}</label>)}</div></section> : null}<Button className="w-full" disabled={saving} onClick={() => save(primaryStatus)}><Send />{primaryStatus === "scheduled" ? "Agendar publicação" : "Publicar"}</Button></div>
  </main>;
}
