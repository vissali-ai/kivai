import "server-only";

import type { Category, DashboardFilters, Media, MediaUsage, Post, PostInput, Tag } from "@/lib/blog/types";
import { isBlogDatabaseConfigured } from "@/lib/blog/config";
import { sanitizePostHtml, plainText } from "@/lib/blog/sanitize";
import { slugify } from "@/lib/blog/slug";
import { supabaseRest } from "@/lib/blog/supabase";

type DbCategory = { id: string; name: string; slug: string; description: string | null; created_at: string };
type DbTag = { id: string; name: string; slug: string };
type DbMedia = {
  id: string; url: string; storage_path: string; filename: string; mime_type: string;
  width: number; height: number; size: number; alt: string | null; caption: string | null;
  credit: string | null; source: Media["source"]; source_url: string | null;
  content_hash: string; created_at: string;
};
type DbPost = {
  id: string; publication_target?: Post["publicationTarget"]; title: string; subtitle: string | null; slug: string; excerpt: string;
  content: string; status: Post["status"]; author: string; source_name: string | null;
  source_url: string | null; original_published_at: string | null; category_id: string | null;
  cover_media_id: string | null; cover_alt: string | null; cover_caption: string | null;
  cover_credit: string | null; cover_source: string | null; cover_source_url: string | null;
  seo_title: string | null; meta_description: string | null; canonical_url: string | null;
  og_title: string | null; og_description: string | null; og_image: string | null;
  related_tool_slugs: string[] | null; recommended_music_track_ids: string[] | null; created_at: string; updated_at: string;
  featured: boolean | null; featured_order: number | null;
  origin: Post["origin"] | null; review_status: Post["reviewStatus"] | null;
  generation_model: string | null; needs_cover: boolean | null;
  primary_source_url: string | null; original_contribution: string | null;
  relevance_score: number | null; reviewed_by: string | null; reviewed_at: string | null;
  published_at: string | null; scheduled_at: string | null;
  category?: DbCategory | null; cover?: DbMedia | null;
  post_tags?: { tag: DbTag | null }[];
};
type DbScheduledPost = Pick<DbPost, "id" | "title" | "slug" | "excerpt" | "scheduled_at" | "origin" | "review_status">;

const postSelect = "*,category:blog_categories(*),cover:blog_media(*),post_tags:blog_post_tags(tag:blog_tags(*))";

// Scheduled publishing is traffic-triggered for compatibility with Hobby cron limits.
// Coalesce checks within each warm instance so a page view does not query and write
// the scheduled-post table on every request.
let lastScheduledPublishCheckAt = 0;
let scheduledPublishCheck: Promise<number> | null = null;

async function publishDueScheduledPostsIfNeeded() {
  if (scheduledPublishCheck) return scheduledPublishCheck;
  if (Date.now() - lastScheduledPublishCheckAt < 60_000) return 0;

  lastScheduledPublishCheckAt = Date.now();
  scheduledPublishCheck = publishDueScheduledPosts();
  try {
    return await scheduledPublishCheck;
  } finally {
    scheduledPublishCheck = null;
  }
}

function mapCategory(row: DbCategory): Category {
  return { id: row.id, name: row.name, slug: row.slug, description: row.description ?? "", createdAt: row.created_at };
}

function mapTag(row: DbTag): Tag { return { id: row.id, name: row.name, slug: row.slug }; }

function mapMedia(row: DbMedia): Media {
  return {
    id: row.id, url: row.url, storagePath: row.storage_path, filename: row.filename,
    mimeType: row.mime_type, width: row.width, height: row.height, size: row.size,
    alt: row.alt ?? "", caption: row.caption ?? "", credit: row.credit ?? "",
    source: row.source, sourceUrl: row.source_url ?? "", contentHash: row.content_hash,
    createdAt: row.created_at,
  };
}

function mapPost(row: DbPost): Post {
  return {
    id: row.id, publicationTarget: row.publication_target ?? "kivai_blog", title: row.title, subtitle: row.subtitle ?? "", slug: row.slug,
    excerpt: row.excerpt, content: row.content, status: row.status, author: row.author,
    sourceName: row.source_name ?? "", sourceUrl: row.source_url ?? "",
    originalPublishedAt: row.original_published_at, categoryId: row.category_id,
    category: row.category ? mapCategory(row.category) : null,
    tags: (row.post_tags ?? []).flatMap((item) => item.tag ? [mapTag(item.tag)] : []),
    coverMediaId: row.cover_media_id, cover: row.cover ? mapMedia(row.cover) : null,
    coverAlt: row.cover_alt ?? "", coverCaption: row.cover_caption ?? "",
    coverCredit: row.cover_credit ?? "", coverSource: row.cover_source ?? "",
    coverSourceUrl: row.cover_source_url ?? "", seoTitle: row.seo_title ?? "",
    metaDescription: row.meta_description ?? "", canonicalUrl: row.canonical_url ?? "",
    ogTitle: row.og_title ?? "", ogDescription: row.og_description ?? "",
    ogImage: row.og_image ?? "", relatedToolSlugs: row.related_tool_slugs ?? [], recommendedMusicTrackIds: row.recommended_music_track_ids ?? [],
    featured: row.featured ?? false, featuredOrder: row.featured_order ?? null,
    origin: row.origin ?? "manual", reviewStatus: row.review_status ?? "not-required",
    generationModel: row.generation_model ?? "", needsCover: row.needs_cover ?? false,
    primarySourceUrl: row.primary_source_url ?? "", originalContribution: row.original_contribution ?? "",
    relevanceScore: row.relevance_score ?? 0, reviewedBy: row.reviewed_by ?? "", reviewedAt: row.reviewed_at,
    createdAt: row.created_at, updatedAt: row.updated_at, publishedAt: row.published_at,
    scheduledAt: row.scheduled_at,
  };
}

function encode(value: string) { return encodeURIComponent(value); }

export async function listCategories() {
  const rows = await supabaseRest<DbCategory[]>("blog_categories?select=*&order=name.asc", { allowMissingConfig: true });
  return rows.map(mapCategory);
}

export async function listPublicCategories() {
  const rows = await supabaseRest<DbCategory[]>(
    "blog_categories?select=*&order=name.asc",
    { allowMissingConfig: true, next: { revalidate: 300 } },
  );
  return rows.map(mapCategory);
}

export async function createCategory(input: { name: string; slug?: string; description?: string }) {
  const name = input.name.trim();
  const slug = slugify(input.slug || name);
  if (!name || !slug) throw new Error("Nome e slug da categoria são obrigatórios.");
  const rows = await supabaseRest<DbCategory[]>("blog_categories", {
    method: "POST", body: JSON.stringify({ name, slug, description: input.description?.trim() || null }),
  });
  return mapCategory(rows[0]);
}

export async function updateCategory(id: string, input: { name: string; slug?: string; description?: string }) {
  const name = input.name.trim();
  const slug = slugify(input.slug || name);
  if (!name || !slug) throw new Error("Nome e slug da categoria são obrigatórios.");
  const rows = await supabaseRest<DbCategory[]>(`blog_categories?id=eq.${encode(id)}`, {
    method: "PATCH", body: JSON.stringify({ name, slug, description: input.description?.trim() || null }),
  });
  return mapCategory(rows[0]);
}

export async function deleteCategory(id: string) {
  await supabaseRest(`blog_categories?id=eq.${encode(id)}`, { method: "DELETE" });
}

export async function listPosts(filters: DashboardFilters = {}) {
  if (!isBlogDatabaseConfigured()) return [];
  const rows = await supabaseRest<DbPost[]>(`blog_posts?select=${encode(postSelect)}&publication_target=eq.${filters.publicationTarget ?? "kivai_blog"}&order=updated_at.desc`);
  let posts = rows.map(mapPost);
  const target = filters.publicationTarget ?? "kivai_blog";
  posts = posts.filter((post) => post.publicationTarget === target);
  if (filters.query) posts = posts.filter((post) => post.title.toLocaleLowerCase("pt-BR").includes(filters.query!.toLocaleLowerCase("pt-BR")));
  if (filters.status && filters.status !== "all") posts = posts.filter((post) => post.status === filters.status);
  if (filters.origin && filters.origin !== "all") posts = posts.filter((post) => post.origin === filters.origin);
  if (filters.categoryId) posts = posts.filter((post) => post.categoryId === filters.categoryId);
  const pageSize = filters.pageSize ?? 20;
  const start = ((filters.page ?? 1) - 1) * pageSize;
  return posts.slice(start, start + pageSize);
}

export async function listAllPosts(publicationTarget: Post["publicationTarget"] = "kivai_blog") {
  if (!isBlogDatabaseConfigured()) return [];
  const rows = await supabaseRest<DbPost[]>(`blog_posts?select=${encode(postSelect)}&publication_target=eq.${publicationTarget}&order=updated_at.desc`);
  return rows.map(mapPost).filter((post) => post.publicationTarget === publicationTarget);
}

export async function publishDueScheduledPosts() {
  if (!isBlogDatabaseConfigured()) return 0;
  const now = new Date().toISOString();
  const rows = await supabaseRest<DbScheduledPost[]>(
    `blog_posts?select=id,title,slug,excerpt,scheduled_at,origin,review_status&status=eq.scheduled&scheduled_at=lte.${encode(now)}`,
  );
  const eligible = rows.filter((post) => post.origin === "manual" || post.review_status === "approved");
  await Promise.all(eligible.map(async (post) => {
    const publishedAt = post.scheduled_at || now;
    await supabaseRest(`blog_posts?id=eq.${encode(post.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "published", published_at: publishedAt, scheduled_at: null }),
    });
  }));
  return eligible.length;
}

export async function listPublishedPosts(publicationTarget: Post["publicationTarget"] = "kivai_blog") {
  await publishDueScheduledPostsIfNeeded();
  if (!isBlogDatabaseConfigured()) return [];
  const rows = await supabaseRest<DbPost[]>(
    `blog_posts?select=${encode(postSelect)}&status=eq.published&publication_target=eq.${publicationTarget}&order=published_at.desc.nullslast,created_at.desc`,
    { allowMissingConfig: true, next: { revalidate: 30 } },
  );
  return rows.map(mapPost).filter((post) => post.publicationTarget === publicationTarget);
}

export async function listFeaturedPosts() {
  const posts = await listPublishedPosts();
  return posts
    .filter((post) => post.featured)
    .sort((left, right) => (left.featuredOrder ?? 99) - (right.featuredOrder ?? 99) || new Date(right.publishedAt ?? right.createdAt).getTime() - new Date(left.publishedAt ?? left.createdAt).getTime())
    .slice(0, 12);
}

export async function getPostById(id: string) {
  if (!isBlogDatabaseConfigured()) return null;
  const rows = await supabaseRest<DbPost[]>(`blog_posts?select=${encode(postSelect)}&id=eq.${encode(id)}&limit=1`);
  return rows[0] ? mapPost(rows[0]) : null;
}

export async function getPublishedPostBySlug(slug: string, publicationTarget: Post["publicationTarget"] = "kivai_blog") {
  if (!isBlogDatabaseConfigured()) return null;
  const rows = await supabaseRest<DbPost[]>(
    `blog_posts?select=${encode(postSelect)}&status=eq.published&slug=eq.${encode(slug)}&publication_target=eq.${publicationTarget}&limit=1`,
    { allowMissingConfig: true, next: { revalidate: 30 } },
  );
  const post = rows[0] ? mapPost(rows[0]) : null;
  return post?.publicationTarget === publicationTarget ? post : null;
}

export async function isSlugAvailable(slug: string, excludedId?: string) {
  if (!isBlogDatabaseConfigured()) return true;
  const rows = await supabaseRest<{ id: string }[]>(`blog_posts?select=id&slug=eq.${encode(slug)}&limit=1`);
  return !rows[0] || rows[0].id === excludedId;
}

function validatePost(input: PostInput) {
  const title = input.title.trim();
  const slug = slugify(input.slug || title);
  const excerpt = input.excerpt.trim();
  const author = input.author.trim();
  const content = sanitizePostHtml(input.content);
  if (!title || !slug) throw new Error("Título e slug são obrigatórios.");
  if (!["draft", "archived"].includes(input.status) && (!excerpt || !author || !plainText(content))) {
    throw new Error("Resumo, autor e conteúdo são obrigatórios para publicar ou agendar.");
  }
  if (!["draft", "archived"].includes(input.status) && !input.categoryId) {
    throw new Error("Escolha uma categoria antes de publicar ou agendar.");
  }
  if (input.status === "scheduled" && !input.scheduledAt) throw new Error("Defina a data do agendamento.");
  if (input.featured && (!input.featuredOrder || input.featuredOrder < 1 || input.featuredOrder > 12)) {
    throw new Error("Defina uma posição de destaque entre 1 e 12.");
  }
  if (input.origin === "rss-agent" && !["draft", "archived"].includes(input.status) && !input.coverMediaId) {
    throw new Error("Adicione uma imagem de capa antes de publicar uma matéria preparada pelo agente.");
  }
  return { title, slug, excerpt, author, content };
}

function toPostRow(input: PostInput) {
  const clean = validatePost(input);
  const publishNow = input.status === "published";
  const convertSuggestion = input.origin === "rss-agent" && ["published", "scheduled"].includes(input.status);
  const conversionDate = convertSuggestion ? new Date().toISOString() : null;
  return {
    publication_target: input.publicationTarget ?? "kivai_blog",
    title: clean.title, subtitle: input.subtitle.trim() || null, slug: clean.slug,
    excerpt: clean.excerpt, content: clean.content, status: input.status, author: clean.author || "Kivai",
    source_name: input.sourceName.trim() || null, source_url: input.sourceUrl.trim() || null,
    original_published_at: convertSuggestion ? null : input.originalPublishedAt || null, category_id: input.categoryId || null,
    cover_media_id: input.coverMediaId || null, cover_alt: input.coverAlt.trim() || null,
    cover_caption: input.coverCaption.trim() || null, cover_credit: input.coverCredit.trim() || null,
    cover_source: input.coverSource.trim() || null, cover_source_url: input.coverSourceUrl.trim() || null,
    seo_title: input.seoTitle.trim() || null, meta_description: input.metaDescription.trim() || null,
    canonical_url: input.canonicalUrl.trim() || null, og_title: input.ogTitle.trim() || null,
    og_description: input.ogDescription.trim() || null, og_image: input.ogImage.trim() || null,
    related_tool_slugs: input.relatedToolSlugs, recommended_music_track_ids: input.publicationTarget === "kivai_streaming" ? (input.recommendedMusicTrackIds ?? []).slice(0, 12) : [], scheduled_at: input.status === "scheduled" ? input.scheduledAt : null,
    featured: input.featured, featured_order: input.featured ? input.featuredOrder : null,
    origin: convertSuggestion ? "manual" : input.origin,
    review_status: convertSuggestion ? "not-required" : input.reviewStatus,
    generation_model: convertSuggestion ? null : input.generationModel || null,
    needs_cover: convertSuggestion ? false : input.origin === "rss-agent" ? !input.coverMediaId : false,
    primary_source_url: convertSuggestion ? null : input.primarySourceUrl.trim() || null,
    original_contribution: convertSuggestion ? null : input.originalContribution.trim() || null,
    relevance_score: convertSuggestion ? 0 : input.relevanceScore,
    reviewed_by: convertSuggestion ? null : input.reviewStatus === "approved" ? input.reviewedBy.trim() : null,
    reviewed_at: convertSuggestion ? null : input.reviewStatus === "approved" ? (input.reviewedAt || new Date().toISOString()) : null,
    created_at: conversionDate ?? undefined,
    published_at: publishNow ? (conversionDate || input.publishedAt || new Date().toISOString()) : input.status === "archived" ? input.publishedAt : null,
  };
}

async function syncPostTags(postId: string, names: string[]) {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))].slice(0, 20);
  await supabaseRest(`blog_post_tags?post_id=eq.${encode(postId)}`, { method: "DELETE" });
  if (!unique.length) return;
  const slugs = unique.map(slugify);
  await supabaseRest<DbTag[]>("blog_tags?on_conflict=slug", {
    method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(unique.map((name, index) => ({ name, slug: slugs[index] }))),
  });
  const tags = await supabaseRest<DbTag[]>(`blog_tags?select=*&slug=in.(${slugs.map(encode).join(",")})`);
  await supabaseRest("blog_post_tags", {
    method: "POST", body: JSON.stringify(tags.map((tag) => ({ post_id: postId, tag_id: tag.id }))),
  });
}

export async function savePost(input: PostInput) {
  const previous = input.id ? await getPostById(input.id) : null;
  const row = toPostRow(input);
  if (row.featured) {
    const posts = await listAllPosts();
    const featuredCount = posts.filter((post) => post.featured && post.id !== input.id).length;
    if (featuredCount >= 12) throw new Error("O limite de 12 notícias em destaque já foi atingido.");
  }
  if (!(await isSlugAvailable(row.slug, input.id))) throw new Error("Este slug já está em uso por outra matéria.");
  const rows = input.id
    ? await supabaseRest<DbPost[]>(`blog_posts?id=eq.${encode(input.id)}`, { method: "PATCH", body: JSON.stringify(row) })
    : await supabaseRest<DbPost[]>("blog_posts", { method: "POST", body: JSON.stringify(row) });
  if (!rows[0]) throw new Error("Não foi possível salvar a matéria.");
  await syncPostTags(rows[0].id, input.tagNames);
  const saved = await getPostById(rows[0].id);
  return saved;
}

export async function setPostStatus(id: string, status: Post["status"]) {
  const post = await getPostById(id);
  if (!post) throw new Error("Matéria não encontrada.");
  return savePost({
    ...post,
    id,
    status,
    featured: status === "archived" ? false : post.featured,
    featuredOrder: status === "archived" ? null : post.featuredOrder,
    tagNames: post.tags.map((tag) => tag.name),
    publishedAt: post.publishedAt,
  });
}

export async function deletePost(id: string) {
  await supabaseRest(`blog_posts?id=eq.${encode(id)}`, { method: "DELETE" });
}

export async function listMedia(query = "") {
  if (!isBlogDatabaseConfigured()) return [];
  const rows = await supabaseRest<DbMedia[]>("blog_media?select=*&order=created_at.desc");
  const media = rows.map(mapMedia);
  return query ? media.filter((item) => item.filename.toLocaleLowerCase().includes(query.toLocaleLowerCase())) : media;
}

export async function findMediaByHash(hash: string) {
  if (!isBlogDatabaseConfigured()) return null;
  const rows = await supabaseRest<DbMedia[]>(`blog_media?select=*&content_hash=eq.${encode(hash)}&limit=1`);
  return rows[0] ? mapMedia(rows[0]) : null;
}

export async function createMedia(input: Omit<Media, "id" | "createdAt">) {
  const rows = await supabaseRest<DbMedia[]>("blog_media", { method: "POST", body: JSON.stringify({
    url: input.url, storage_path: input.storagePath, filename: input.filename, mime_type: input.mimeType,
    width: input.width, height: input.height, size: input.size, alt: input.alt || null,
    caption: input.caption || null, credit: input.credit || null, source: input.source,
    source_url: input.sourceUrl || null, content_hash: input.contentHash,
  }) });
  return mapMedia(rows[0]);
}

export async function updateMedia(id: string, input: Pick<Media, "alt" | "caption" | "credit" | "source" | "sourceUrl">) {
  const rows = await supabaseRest<DbMedia[]>(`blog_media?id=eq.${encode(id)}`, { method: "PATCH", body: JSON.stringify({
    alt: input.alt.trim() || null, caption: input.caption.trim() || null, credit: input.credit.trim() || null,
    source: input.source, source_url: input.sourceUrl.trim() || null,
  }) });
  return mapMedia(rows[0]);
}

export async function mediaUsageCount(id: string) {
  return (await listMediaUsage()).find((item) => item.mediaId === id)?.count ?? 0;
}

export async function listMediaUsage(mediaItems?: Media[]): Promise<MediaUsage[]> {
  const media = mediaItems ?? await listMedia();
  const posts = await supabaseRest<Array<{ id: string; title: string; slug: string; cover_media_id: string | null; content: string }>>("blog_posts?select=id,title,slug,cover_media_id,content");
  return media.map((item) => {
    const references: MediaUsage["references"] = [];
    for (const post of posts) {
      if (post.cover_media_id === item.id) references.push({ postId: post.id, title: post.title, href: `/admin/blog/${post.id}`, location: "Capa" });
      if (post.content.includes(item.url)) references.push({ postId: post.id, title: post.title, href: `/admin/blog/${post.id}`, location: "Conteúdo" });
    }
    return { mediaId: item.id, count: references.length, references };
  });
}

export async function deleteMediaRecord(id: string) {
  await supabaseRest(`blog_media?id=eq.${encode(id)}`, { method: "DELETE" });
}
