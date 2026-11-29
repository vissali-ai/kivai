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
  const [days, setDays] = useState<30 | 90>(30);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/admin/music/play-stats?days=${days}`, { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Não foi possível carregar os indicadores de plays.");
        return response.json() as Promise<Stats>;
      })
      .then(data => { if (active) { setStats(data); setError(""); } })
      .catch(() => { if (active) setError("Não foi possível carregar os indicadores agora."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days]);

  const monthlyMax = Math.max(1, ...(stats?.monthly ?? []).map(item => item.plays));

  return <section className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Audiência do streaming</p><h2 className="mt-1 text-xl font-semibold">Plays da plataforma</h2><p className="mt-1 text-sm text-muted-foreground">Reproduções registradas no player do Kivai Música.</p></div>
      <div className="inline-flex rounded-lg border border-border p-1" aria-label="Período dos indicadores">
        <button type="button" onClick={() => setDays(30)} className={`rounded-md px-3 py-1.5 text-sm ${days === 30 ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>30 dias</button>
        <button type="button" onClick={() => setDays(90)} className={`rounded-md px-3 py-1.5 text-sm ${days === 90 ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>90 dias</button>
      </div>
    </div>
    {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Total histórico</p><p className="mt-1 text-2xl font-semibold tabular-nums">{loading ? "…" : number(stats?.lifetimeTotal ?? 0)}</p><p className="mt-1 text-xs text-muted-foreground">Soma acumulada das faixas cadastradas</p></div>
      <div className="rounded-lg bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Últimos {days} dias</p><p className="mt-1 text-2xl font-semibold tabular-nums">{loading ? "…" : number(stats?.periodTotal ?? 0)}</p><p className="mt-1 text-xs text-muted-foreground">Plays registrados desde a ativação do histórico diário</p></div>
    </div>}
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold">Artistas mais escutados · últimos {days} dias</h3>
        {loading ? <p className="mt-3 text-sm text-muted-foreground">Carregando…</p> : stats?.topArtists.length ? <ol className="mt-3 space-y-2">{stats.topArtists.map((artist, index) => <li key={artist.id} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0"><span className="mr-2 text-muted-foreground">{index + 1}.</span>{artist.name}</span><strong className="shrink-0 tabular-nums">{number(artist.plays)}</strong></li>)}</ol> : <p className="mt-3 text-sm text-muted-foreground">Ainda não há plays registrados neste período.</p>}
      </div>
      <div className="rounded-lg border border-border p-4">
        <h3 className="text-sm font-semibold">Estilos mais escutados · últimos {days} dias</h3>
        {loading ? <p className="mt-3 text-sm text-muted-foreground">Carregando…</p> : stats?.topGenres.length ? <ol className="mt-3 space-y-2">{stats.topGenres.map((genre, index) => <li key={genre.id} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0"><span className="mr-2 text-muted-foreground">{index + 1}.</span>{genre.name}</span><strong className="shrink-0 tabular-nums">{number(genre.plays)}</strong></li>)}</ol> : <p className="mt-3 text-sm text-muted-foreground">Ainda não há plays registrados neste período.</p>}
      </div>
    </div>
    <div className="mt-4 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">Plays por mês · últimos 90 dias</h3>
      {loading ? <p className="mt-3 text-sm text-muted-foreground">Carregando histórico…</p> : stats?.monthly.length ? <div className="mt-3 space-y-3">{stats.monthly.map(item => <div key={item.month} className="grid grid-cols-[84px_1fr_72px] items-center gap-3 text-sm"><span className="text-muted-foreground">{new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${item.month}-01T00:00:00Z`))}</span><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, item.plays / monthlyMax * 100)}%` }} /></div><strong className="text-right tabular-nums">{number(item.plays)}</strong></div>)}</div> : null}
    </div>
  </section>;
}
