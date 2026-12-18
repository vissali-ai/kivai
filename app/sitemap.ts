import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { filterIndexablePosts } from "@/lib/blog/indexing";
import { listBlogSitemapSlugs } from "@/lib/blog/publication-controls";
import { listCategories, listPublishedPosts } from "@/lib/blog/repository";
import { SITE_URL } from "@/lib/seo";
import { isToolIndexable, tools } from "@/lib/tools";
import { listSiteHubs, listSitemapSiteContent, listStoredSiteContents } from "@/lib/site-cms/repository";
import { listSitemapSiteServices, listStoredSiteServices } from "@/lib/site-cms/service-repository";
import { listMusicCatalog, listMusicGenres } from "@/lib/music/repository";
import { FREE_PUBLIC_MODE } from "@/lib/billing/availability";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  if (host === "trafego.kivai.com.br") return [{ url: "https://trafego.kivai.com.br", changeFrequency: "weekly", priority: 1 }];

  if (host === "streaming.kivai.com.br") {
    const [musicCatalog, musicGenres, allHubs, streamingNews, streamingNewsSlugs, streamingCategories] = await Promise.all([listMusicCatalog(), listMusicGenres(), listSiteHubs(), listPublishedPosts("kivai_streaming"), listBlogSitemapSlugs("kivai_streaming"), listCategories()]);
    const musicHub = allHubs.find((hub) => hub.slug === "musica");
    const hubAllowsIndexing = Boolean(musicHub && musicHub.status === "published" && musicHub.indexable && musicHub.includeInSitemap);
    const indexableStreamingNews = filterIndexablePosts(streamingNews).filter((post) => streamingNewsSlugs.has(post.slug));
    return [
      ...(hubAllowsIndexing
        ? [{ url: "https://streaming.kivai.com.br", changeFrequency: "weekly" as const, priority: 1 }]
        : []),
      { url: "https://streaming.kivai.com.br/divulgue-sua-musica", changeFrequency: "monthly" as const, priority: 0.9 },
      ...(hubAllowsIndexing ? musicGenres.filter((genre) => musicCatalog.some(({ artist }) => artist.genreId === genre.id)).map((genre) => ({
        url: `https://streaming.kivai.com.br/estilo/${genre.slug}`, lastModified: new Date(genre.updatedAt), changeFrequency: "weekly" as const, priority: 0.7,
      })) : []),
      ...(hubAllowsIndexing ? musicCatalog.flatMap(({ artist, albums }) => [
        ...(artist.indexable && artist.includeInSitemap ? [{ url: `https://streaming.kivai.com.br/${artist.slug}`, lastModified: new Date(artist.updatedAt), changeFrequency: "weekly" as const, priority: 0.8 }] : []),
        ...albums.filter((album) => album.indexable && album.includeInSitemap).flatMap((album) => [{ url: `https://streaming.kivai.com.br/${artist.slug}/${album.slug}`, lastModified: new Date(album.updatedAt), changeFrequency: "weekly" as const, priority: 0.7 }, ...album.tracks.map((track) => ({ url: `https://streaming.kivai.com.br/${artist.slug}/${album.slug}/${track.slug}`, lastModified: new Date(album.updatedAt), changeFrequency: "weekly" as const, priority: 0.6 }))]),
      ]) : []),
      { url: "https://streaming.kivai.com.br/noticias", ...(indexableStreamingNews[0]?.updatedAt ? { lastModified: new Date(indexableStreamingNews[0].updatedAt) } : {}), changeFrequency: "daily" as const, priority: 0.8 },
      ...indexableStreamingNews.map((post) => ({ url: `https://streaming.kivai.com.br/noticias/${post.slug}`, lastModified: new Date(post.updatedAt), changeFrequency: "weekly" as const, priority: 0.8 })),
      ...streamingCategories.flatMap((category) => { const categoryPosts = indexableStreamingNews.filter((post) => post.categoryId === category.id); if (!categoryPosts.length) return []; const latest = categoryPosts.reduce((current, post) => new Date(post.updatedAt) > new Date(current.updatedAt) ? post : current); return [{ url: `https://streaming.kivai.com.br/noticias/categoria/${category.slug}`, lastModified: new Date(latest.updatedAt), changeFrequency: "weekly" as const, priority: 0.6 }]; }),
    ];
  }

  const [blogPosts, categories, blogSitemapSlugs, managedSitemap, storedSiteContents, allHubs, managedServices, storedServices] = await Promise.all([
    listPublishedPosts(), listCategories(), listBlogSitemapSlugs(), listSitemapSiteContent(), listStoredSiteContents(), listSiteHubs(), listSitemapSiteServices(), listStoredSiteServices(),
  ]);
  const indexableBlogPosts = filterIndexablePosts(blogPosts).filter((post) => blogSitemapSlugs.has(post.slug));
  const hubSettings = new Map(allHubs.map((hub) => [hub.slug, hub]));

  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/ferramentas`, changeFrequency: "weekly", priority: 0.9 },
    ...["imagens", "pdfs", "calculadoras", "texto", "social-media", "videos", "audio", "arquivos", "empresas"].filter((slug) => { const hub = hubSettings.get(slug); return !hub || (hub.status === "published" && hub.indexable && hub.includeInSitemap); }).map((slug) => ({ url: `${SITE_URL}/ferramentas/${slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/servicos`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/servicos/gestao-de-trafego`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/servicos/social-media`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/servicos/divulgacao-artistas`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/servicos/criacao-de-landing-pages`, changeFrequency: "monthly", priority: 0.9 },
    ...["automacao-de-processos", "presenca-local-no-google", "consultoria-para-e-commerce", "criacao-de-loja-virtual", "seo-local", "dashboards-e-relatorios", "sistemas-e-automacoes-personalizadas"].map((slug) => ({ url: `${SITE_URL}/servicos/${slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
    { url: `${SITE_URL}/planos`, changeFrequency: "monthly", priority: 0.8 }, { url: `${SITE_URL}/sobre`, changeFrequency: "yearly", priority: 0.6 }, { url: `${SITE_URL}/metodologia`, changeFrequency: "yearly", priority: 0.6 }, { url: `${SITE_URL}/ajuda`, changeFrequency: "monthly", priority: 0.6 }, { url: `${SITE_URL}/seguranca`, changeFrequency: "yearly", priority: 0.6 }, { url: `${SITE_URL}/termos`, changeFrequency: "yearly", priority: 0.4 }, { url: `${SITE_URL}/privacidade`, changeFrequency: "yearly", priority: 0.4 }, { url: `${SITE_URL}/contato`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/blog`, ...(indexableBlogPosts[0]?.updatedAt ? { lastModified: new Date(indexableBlogPosts[0].updatedAt) } : {}), changeFrequency: "daily", priority: 0.8 },
    ...indexableBlogPosts.map((post) => ({ url: `${SITE_URL}/blog/${post.slug}`, lastModified: new Date(post.updatedAt), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...categories.flatMap((category) => { const categoryPosts = indexableBlogPosts.filter((post) => post.categoryId === category.id); if (categoryPosts.length === 0) return []; const latestUpdate = categoryPosts.reduce((latest, post) => new Date(post.updatedAt) > new Date(latest.updatedAt) ? post : latest); return [{ url: `${SITE_URL}/blog/categoria/${category.slug}`, lastModified: new Date(latestUpdate.updatedAt), changeFrequency: "weekly" as const, priority: 0.6 }]; }),
  ];

  const toolPages: MetadataRoute.Sitemap = tools.filter((tool) => { const override = storedSiteContents.find((item) => item.existingToolSlug === tool.slug); if (!override || override.status === "draft") return isToolIndexable(tool.slug); return override.status === "published" && override.indexable && override.includeInSitemap; }).map((tool) => ({ url: `${SITE_URL}/ferramentas/${tool.slug}`, changeFrequency: "weekly", priority: tool.featured ? 0.9 : 0.8 }));
  const removedTvPaths = new Set(["/ferramentas/kivai-connect", "/ferramentas/smart-tv-tv-box"]);
  const managedPages: MetadataRoute.Sitemap = [...managedSitemap.hubs.filter((hub) => !removedTvPaths.has(hub.path) && hub.path !== "/musica").map((hub) => ({ url: `${SITE_URL}${hub.path}`, lastModified: new Date(hub.updatedAt), changeFrequency: "weekly" as const, priority: 0.7 })), ...managedSitemap.contents.filter((item) => !removedTvPaths.has(item.path) && !item.path.startsWith("/musica/")).map((item) => ({ url: `${SITE_URL}${item.path}`, lastModified: new Date(item.updatedAt), changeFrequency: "weekly" as const, priority: item.contentType === "tool" ? 0.8 : 0.6 })), ...managedServices.filter((item) => item.slug !== "trafego-kivai").map((item) => ({ url: `${SITE_URL}${item.path}`, lastModified: new Date(item.updatedAt), changeFrequency: "monthly" as const, priority: 0.8 }))];
  const serviceOverrides = new Map(storedServices.filter((item) => item.existingServiceSlug).map((item) => [item.existingServiceSlug, item]));
  const allowedPages = pages.filter((item) => { if (item.url === `${SITE_URL}/planos`) { if (FREE_PUBLIC_MODE) return false; const planPage = storedSiteContents.find(content => content.path === "/planos"); return !planPage || (planPage.status === "published" && planPage.indexable && planPage.includeInSitemap); } const match = item.url.match(/\\/servicos\\/([^/]+)$/); if (!match) return true; const override = serviceOverrides.get(match[1]); return !override || (override.status === "published" && override.indexable && override.includeInSitemap); });
  return [...new Map([...allowedPages, ...toolPages, ...managedPages].map((item) => [item.url, item])).values()];
}

