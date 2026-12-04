import type { Metadata } from "next";
import { headers } from "next/headers";
import { Hero } from "@/components/marketing/hero";
import { FeaturedToolsSection } from "@/components/marketing/featured-tools-section";
import { ToolsSection } from "@/components/marketing/tools-section";
import { HomePlansSection } from "@/components/marketing/home-plans-section";
import { ManagedContentLinks } from "@/components/site-cms/managed-content-links";
import MusicPage from "@/app/musica/page";
import { MusicPlayerProvider } from "@/components/music/music-player-provider";
import { listWeeklyHighlightAlbums } from "@/lib/music/repository";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  if (host !== "streaming.kivai.com.br") return {};
  return {
    title: "Streaming Kivai | Música independente",
    description: "Descubra artistas independentes, ouça álbuns e divulgue sua música gratuitamente no Streaming Kivai, uma plataforma de streaming sem anúncios.",
    alternates: { canonical: "https://streaming.kivai.com.br" },
    openGraph: {
      title: "Streaming Kivai | Música independente",
      description: "Descubra artistas independentes e publique sua música gratuitamente no Kivai.",
      url: "https://streaming.kivai.com.br",
      type: "website",
    },
  };
}

async function StreamingHome() {
  const albums = await listWeeklyHighlightAlbums(14);
  const seedAlbum = albums.find(album => album.tracks?.some(track => track.audioUrl));
  const initialQueue = seedAlbum
    ? (seedAlbum.tracks ?? []).filter(track => track.audioUrl).map(track => ({
        ...track,
        artistName: seedAlbum.artist.name,
        albumTitle: seedAlbum.title,
        coverUrl: seedAlbum.coverUrl,
      }))
    : [];
  return (
    <MusicPlayerProvider isStreamingHost initialQueue={initialQueue}>
      <MusicPage />
    </MusicPlayerProvider>
  );
}

export default async function Home() {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  if (host === "streaming.kivai.com.br") return <StreamingHome />;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Hero />
      <FeaturedToolsSection />
      <ToolsSection />
      <HomePlansSection />
      <ManagedContentLinks location="home" title="Conteúdos em destaque" />
    </main>
  );
}
