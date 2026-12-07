import type { Metadata } from "next";
import { MusicPlayerProvider } from "@/components/music/music-player-provider";
import { MusicSubmissionPopup } from "@/components/music/music-submission-popup";
import { getCmsHubMetadata, getPageMetadata } from "@/lib/seo";
import { listWeeklyHighlightAlbums } from "@/lib/music/repository";
import { headers } from "next/headers";

const baseMetadata = getPageMetadata({
  title: "Kivai Música | Artistas independentes",
  description: "Descubra artistas independentes, ouça álbuns e conheça trajetórias musicais com o Guia de Música e Cultura do Kivai.",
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
      title: "Streaming Kivai | Música, artistas e cultura",
      statusBarStyle: "black-translucent",
    },
    description: "Streaming gratuito e sem anúncios para descobrir música independente. Pesquise sobre o artista que está tocando, conheça sua história e explore música e cultura sem sair da plataforma.",
    alternates: { canonical },
    openGraph: {
      ...metadata.openGraph,
      title: "Streaming Kivai | Música, artistas e cultura",
      description: "Ouça música independente grátis e conheça a história do artista que está tocando com o Guia gratuito de Música e Cultura.",
      url: canonical,
    },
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
      {isStreamingHost ? <MusicSubmissionPopup /> : null}
    </MusicPlayerProvider>
  );
}
