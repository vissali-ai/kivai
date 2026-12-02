"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MusicArtist, MusicGenre } from "@/lib/music/types";
import { getMusicGenreIcon } from "@/lib/music/genre-icon";
import { MusicEntitySave, MusicAlbumSave } from "@/components/music/music-account-features";
import { AlbumPlayButton } from "@/components/music/album-play-button";
import type { MusicTrack } from "@/lib/music/types";

type AlbumItem = {
  id: string;
  slug: string;
  title: string;
  coverUrl: string;
  artist: { name: string; slug: string };
  href: string;
  artistHref: string;
  tracks?: MusicTrack[];
};
type ArtistItem = MusicArtist & { href: string };
type GenreItem = MusicGenre & { href: string; artistCount: number };
type Props = {
  albums: AlbumItem[];
  artists: ArtistItem[];
  genres: GenreItem[];
  allAlbumsHref: string;
  allArtistsHref: string;
  allGenresHref: string;
};

const PAGE_SIZE = 5;
const MAX_PAGES = 10;

function SectionHeader({ title, page, pages, previous, next, actionHref }: {
  title: string; page: number; pages: number; previous: () => void; next: () => void; actionHref?: string;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2"><h2 className="min-w-0 truncate text-xl font-semibold md:text-2xl">{title}</h2>{actionHref ? <PageLink href={actionHref} className="shrink-0 ¶»§q«^