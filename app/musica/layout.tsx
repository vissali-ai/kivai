import type { Metadata } from "next";
import { MusicPlayerProvider } from "@/components/music/music-player-provider";
import { getCmsHubMetadata, getPageMetadata } from "@/lib/seo";
import { listWeeklyHighlightAlbums } from "@/lib/music/repository";
import { headers } from "next/headers";

const baseMetadata = getPageMetadata({
  title: "Kivai Música | Artistas independentes",
  description: "Descubra artistas independentes e ouça seus álbuns no Kivai.",
  pathname: "/musica",
});

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await getCmsHubMetadata("musica", baseMetadata);
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();

  if (host !== "streaming.kivai.com.br") return metadata;

  const canonical = "https://streaming.kivai.com.br";
  return {
    ...metadata,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      title: "Streaming Kivai",
      statusBarStyle: "black-translucent",
    },
    alternates: { canonical },
    openGraph: { ...metadata.openGraph, url: canonical },
  };
}

export default async function MusicLayout({ children }: { children: React.ReactNode }) {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  const isStreamingHost = host === "streaming.kivai.com.br";
  const highlightedAlbums = isStreamingHost ? await listWeeklyHighlightAlbums(14) : [];
  const seedAlbum = highlightedAlbums.find(album => album.tracks?.some(track => track.audioUrl));
  const initialQueue = seedAlbum
    ? (seedAlbum.tracks ?? []).filter(track => track.audioUrl).map(track => ({
        ...track,
        artistName: seedAlbum.artist.name,
        albumTitle: seedAlbum.title,
        coverUrl: seedAlbum.coverUrl,
      }))
    : [];
  return (
    <MusicPlayerProvider isStreamingHost={isStreamingHost} initialQueue={initialQueue}>
      {children}
    </MusicPlayerProvider>
  );
}
