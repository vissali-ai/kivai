import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getMusicCatalogByArtist } from "@/lib/music/repository";
import { MusicArtistComments } from "@/components/music/music-artist-comments";
import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { MusicShareButton } from "@/components/music/music-share-button";
import { listSiteHubs } from "@/lib/site-cms/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { MusicEntitySave, MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";

export async function generateMetadata({ params }: { params: Promise<{ artist: string }> }): Promise<Metadata> {
  const { artist: slug } = await params;
  const catalog = await getMusicCatalogByArtist(slug);
  if (!catalog) return { title: "Artista nÃ£o encontrado | Kivai MÃºsica", robots: { index: false, follow: false } };
  const hubs = await listSiteHubs();
  const musicHub = hubs.find((hub) => hub.slug === "musica");
  const hubIsIndexable = Boolean(musicHub && musicHub.status === "published" && musicHub.indexable);
  const { artist } = catalog;
  const canonical = `https://streaming.kivai.com.br/${artist.slug}`;
  const title = `${artist.name} | Kivai MÃºsica`;
  const description = artist.bio?.slice(0, 300) || `ConheÃ§a ${artist.name} e ouÃ§a seus Ã¡lbuns no Kivai MÃºsica.`;
  retu¶»§q«^