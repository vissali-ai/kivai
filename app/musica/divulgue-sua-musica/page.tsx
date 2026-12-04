import type { Metadata } from "next";
import { headers } from "next/headers";
import { MusicSubmissionForm } from "@/components/music/music-submission-form";
import { Music2 } from "lucide-react";
import { getPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")?.split(":")[0]?.toLowerCase();
  return getPageMetadata({
    title: "Envie sua música para o Kivai",
    description: "Envie suas músicas para avaliação e publicação no Streaming Kivai.",
    pathname: host === "streaming.kivai.com.br" ? "/divulgue-sua-musica" : "/musica/divulgue-sua-musica",
  });
}

export default function DivulgueSuaMusicaPage() {
  return (
    <main className="min-h-screen bg-background px-4 pb-24 pt-28 text-foreground sm:px-6 sm:pt-24">
      <div className="mx-auto max-w-2xl">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Music2 className="size-5" /></span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Envie sua música</h1>
            <p className="mt-1 text-sm text-muted-foreground">Artistas e bandas · Kivai Música</p>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <MusicSubmissionForm />
        </div>
      </div>
    </main>
  );
}
