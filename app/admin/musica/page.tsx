import type { Metadata } from "next";
import { MusicCatalogAdmin } from "@/components/admin/music-catalog-admin";
import { MusicPlatformPlayStats } from "@/components/admin/music-platform-play-stats";
import { MusicCommentsAdmin } from "@/components/admin/music-comments-admin";
import { MusicSubmissionsAdmin } from "@/components/admin/music-submissions-admin";
import { MusicGenresAdmin } from "@/components/admin/music-genres-admin";
import { noIndexRobots } from "@/lib/seo";

export const metadata: Metadata = { title: "Catálogo de música", robots: noIndexRobots };

export default function AdminMusicPage() {
  return <main>
    <header className="mb-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-primary">Site inteiro</p><h1 className="mt-1 text-3xl font-semibold">Catálogo de música</h1></header>
    <MusicPlatformPlayStats />
    <MusicSubmissionsAdmin />
    <MusicCatalogAdmin />
    <MusicGenresAdmin />
    <MusicCommentsAdmin />
  </main>;
}
