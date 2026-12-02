"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MusicAlbumListingItem } from "@/lib/music/repository";
import { MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";

type Props = {
  albums: Array<MusicAlbumListingItem & { href: string; highlightNumber: number }>;
};

const MOBILE_PAGE_SIZE = 4;

export function WeeklyHighlights({ albums }: Props) {
  const [mobilePage, setMobilePage] = useState(0);
  const mobilePages = Math.max(1, Math.ceil(albums.length / MOBILE_PAGE_SIZE));
  const mobileAlbums = albums.slice(mobilePage * MOBILE_PAGE_SIZE, (mobilePage + 1) * MOBILE_PAGE_SIZE);


  function renderAlbum(album: (typeof albums)[number]) {
    return (
      <article key={album.id} className="group relative aspect-square min-w-0 overflow-hidden rounded-lg border border-violet-100/35 bg-[#211936] shadow-[0_3px_12px_rgba(0,0,0,0.24)] ring-1 ring-white/10 transition duration-200 hover:-translate-y-0.5 hover:border-amber-200/60 md:rounded-xl">
        <Link href={album.href} aria-label={`${album.title} â€” ${album.artist.name}`} className="absolute inset-0">
          {album.coverUrl ? <Image src={album.coverUrl} alt={`Capa do Ã¡lbum ${album.title}`} fill sizes="(max-width:640px) 46vw, (max-width:1024px) 24vw, 14vw" className="object-cover transition-transform dur¶»§q«^