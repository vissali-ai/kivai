"use client";

import { useEffect, useState } from "react";

type Stats = {
  lifetimeTotal: number;
  periodTotal: number;
  last30Days: number;
  last90Days: number;
  monthly: Array<{ month: string; plays: number }>;
  topArtists: Array<{ id: string; name: string; plays: number }>;
  topGenres: Array<{ id: string; name: string; plays: number }>;
};

const number = (value: number) => new Intl.NumberFormat("pt-BR").format(value);

export function MusicPlatformPlayStats() {
  const [period, setPeriod] = useState<"all" | 30 | 90>("all");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/admin/music/play-stats?period=${period}`, { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Não foi possível carregar os indicadores de plays.");
        return response.json() as Promise<Stats>;
      })
      .then(data => { if (active) { setStats(data); setError(""); } })
      .catch(() => { if (active) setError("Não foi possível carregar os indicadores agora."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period]);


  return <section className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Audiência do streaming</p><h2 className="mt-1 text-xl font-semibold">Plays da plataforma</h2><p className="mt-1 text-sm text-muted-foreground">Reproduções registradas no player do Kivai Música.</p></div>
      <div className="inline-flex flex-wrap rounded-lg border border-border p-1" aria-label="Período dos indicadores">
        <button type="button" onClick={() => setPeriod("all")} className={`rounded-md px-3 py-1.5 text-sm ${period === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Total</button>
        <button type="button" onClick={() => setPeriod(30)} className={`rounded-md px-3 py-1.5 text-sm ${period === 30 ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>30 dias</button>
        <button type="button" onClick={() => setPeriod(90)} className={`rounded-md px-3 py-1.5 text-sm ${period === 90 ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>90 dias</button>
      </div>
    </div>
    {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : <div className="mt-4 rounded-lg bg-muted/50 p-4"><p className="text-sm text-muted-foreground">{period === "all" ? "Histórico total desde o início do projeto" : `Histórico dos últimos ${period} dias`}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{loading ? "…" : number(stats?.periodTotal ?? 0)}</p></div>}
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold">Artistas mais escutados · {period === "all" ? "desde o início do projeto" : `nos últimos ${period} dias`}</h3>
        {loading ? <p className="mt-3 text-sm text-muted-foreground">Carregando…</p> : stats?.topArtists.length ? <ol className="mt-3 space-y-2">{stats.topArtists.map((artist, index) => <li key={artist.id} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0"><span className="mr-2 text-muted-foreground">{index + 1}.</span>{artist.name}</span><strong className="shrink-0 tabular-nums">{number(artist.plays)}</strong></li>)}</ol> : <p className="mt-3 text-sm text-muted-foreground">Ainda não há plays registrados neste período.</p>}
      </div>
      <div className="rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold">Estilos mais escutados · {period === "all" ? "desde o início do projeto" : `nos últimos ${period} dias`}</h3>
        {loading ? <p className="mt-3 text-sm text-muted-foreground">Carregando…</p> : stats?.topGenres.length ? <ol className="mt-3 space-y-2">{stats.topGenres.map((genre, index) => <li key={genre.id} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0"><span className="mr-2 text-muted-foreground">{index + 1}.</span>{genre.name}</span><strong className="shrink-0 tabular-nums">{number(genre.plays)}</strong></li>)}</ol> : <p className="mt-3 text-sm text-muted-foreground">Ainda não há plays registrados neste período.</p>}
      </div>
    </div>
  </section>;
}
