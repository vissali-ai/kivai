"use client";

import { useMemo, useState } from "react";
import { Activity, Archive, Database, RefreshCw, ShieldCheck, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InventoryItem = {
  table: string; name: string; module: string; estimatedRows: number; sizeBytes: number;
  lastVacuum: string | null; lastAnalyze: string | null;
};
type CleanupItem = { action: string; label: string; description: string; count: number; risk: "low" | "medium" | "high" };
type AuditItem = { id: number; actor_email: string; action: string; target: string; details: Record<string, unknown>; created_at: string };
type DashboardData = { inventory: InventoryItem[]; cleanup: CleanupItem[]; audit: AuditItem[] };
const formatBytes = (bytes: number) => bytes >= 1024 * 1024
  ? (bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB"
  : bytes >= 1024 ? (bytes / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " KB" : bytes + " B";

export function DataGovernanceAdmin() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CleanupItem | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/admin/data-governance", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Falha ao consultar os dados.");
      setData(result as DashboardData);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível consultar os dados.");
    } finally { setLoading(false); }
  }

  async function clean() {
    if (!selected || confirmation !== "CONFIRMAR LIMPEZA") return;
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/admin/data-governance", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: selected.action, confirmation }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Falha na limpeza.");
      setMessage(result.removed + " registro(s) removido(s) de " + result.target + ". Limite por execução: " + result.batchLimit + ".");
      setSelected(null); setConfirmation("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível concluir a limpeza.");
    } finally { setLoading(false); }
  }

  const modules = useMemo(() => {
    const grouped = new Map<string, { tables: number; rows: number; bytes: number }>();
    for (const item of data?.inventory ?? []) {
      const current = grouped.get(item.module) ?? { tables: 0, rows: 0, bytes: 0 };
      current.tables += 1; current.rows += item.estimatedRows; current.bytes += item.sizeBytes;
      grouped.set(item.module, current);
    }
    return [...grouped.entries()].map(([name, value]) => ({ name, ...value })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [data]);

  const filteredTables = (data?.inventory ?? []).filter(item =>
    (item.name + " " + item.table + " " + item.module).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))
  );
  const totalBytes = (data?.inventory ?? []).reduce((sum, item) => sum + item.sizeBytes, 0);
  const totalRows = (data?.inventory ?? []).reduce((sum, item) => sum + item.estimatedRows, 0);

  return <section className="space-y-5 border border-border bg-card p-5" aria-label="Centro global de governança de dados">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /><h2 className="text-xl font-semibold">Centro global de dados</h2></div>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">Visão consolidada das tabelas e dos dados de todos os módulos do Kivai, com limpeza controlada de registros temporários. Contas, conteúdo, histórico de uso, pagamentos e registros financeiros não são apagados por estas rotinas.</p>
      </div>
      <Button variant="outline" disabled={loading} onClick={() => void load()}><RefreshCw className="mr-2 size-4" />{loading ? "Atualizando…" : data ? "Atualizar inventário" : "Carregar inventário"}</Button>
    </div>

    {message && <p role="status" className="border border-border p-3 text-sm">{message}</p>}

    {data && <>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="border border-border p-3"><p className="text-xs text-muted-foreground">Tabelas monitoradas</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.inventory.length}</p></div>
        <div className="border border-border p-3"><p className="text-xs text-muted-foreground">Registros estimados</p><p className="mt-1 text-2xl font-semibold tabular-nums">{totalRows.toLocaleString("pt-BR")}</p></div>
        <div className="border border-border p-3"><p className="text-xs text-muted-foreground">Espaço das tabelas</p><p className="mt-1 text-2xl font-semibold tabular-nums">{formatBytes(totalBytes)}</p></div>
      </div>
      <div className="space-y-3">
        <h3 className="font-semibold">Dados por módulo</h3>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map(module => <div key={module.name} className="border border-border p-3">
            <p className="font-medium">{module.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{module.tables} tabelas · {module.rows.toLocaleString("pt-BR")} registros estimados · {formatBytes(module.bytes)}</p>
          </div>)}
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-2"><Database className="size-4 text-primary" /><h3 className="font-semibold">Inventário detalhado</h3></div>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar tabela ou módulo…" className="h-10 w-full rounded border border-border bg-background px-3 text-sm" />
        <div className="max-h-[420px] overflow-auto border border-border">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground"><tr><th className="p-3">Tabela</th><th className="p-3">Módulo</th><th className="p-3 text-right">Registros*</th><th className="p-3 text-right">Tamanho</th></tr></thead>
            <tbody>{filteredTables.map(item => <tr key={item.table} className="border-t border-border"><td className="p-3 font-mono text-xs">{item.name}</td><td className="p-3 text-xs">{item.module}</td><td className="p-3 text-right tabular-nums">{item.estimatedRows.toLocaleString("pt-BR")}</td><td className="p-3 text-right tabular-nums">{formatBytes(item.sizeBytes)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="text-[11px] text-muted-foreground">* A quantidade de registros é uma estimativa do PostgreSQL, não uma contagem exata. O tamanho inclui tabela, índices e dados auxiliares.</p>
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-2"><Trash2 className="size-4 text-primary" /><h3 className="font-semibold">Limpeza segura de dados temporários</h3></div>
        <p className="text-xs leading-5 text-muted-foreground">As rotinas abaixo aceitam somente dados temporários expirados. Cada execução remove até 500 registros e gera um registro de auditoria. Atualize o inventário para conferir o resultado e repetir o lote, se necessário.</p>
        <div className="grid gap-2 lg:grid-cols-3">
          {data.cleanup.map(item => <div key={item.action} className="flex flex-col border border-border p-3">
            <p className="font-medium">{item.label}</p><p className="mt-1 flex-1 text-xs leading-5 text-muted-foreground">{item.description}</p>
            <p className="mt-3 text-lg font-semibold tabular-nums">{item.count.toLocaleString("pt-BR")} <span className="text-xs font-normal text-muted-foreground">elegíveis</span></p>
            <Button className="mt-3" size="sm" variant="outline" disabled={loading || item.count === 0} onClick={() => { setSelected(item); setConfirmation(""); }}>Revisar limpeza</Button>
          </div>)}
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-2"><Activity className="size-4 text-primary" /><h3 className="font-semibold">Auditoria administrativa</h3></div>
        {data.audit.length ? <div className="max-h-64 space-y-2 overflow-auto">{data.audit.map(item => <div key={item.id} className="border border-border p-3 text-xs">
          <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{item.action === "cleanup" ? "Limpeza de dados" : item.action}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString("pt-BR")}</time></div>
          <p className="mt-1 text-muted-foreground">{item.target} · {String(item.details.removed ?? 0)} registro(s) · {item.actor_email}</p>
        </div>)}</div> : <p className="text-sm text-muted-foreground">Nenhuma operação registrada até o momento.</p>}
      </div>
    </>}

    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onMouseDown={event => { if (event.target === event.currentTarget && !loading) { setSelected(null); setConfirmation(""); } }}>
      <div className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-background p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="cleanup-dialog-title">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2"><Archive className="size-5 text-amber-600" /><h3 id="cleanup-dialog-title" className="text-lg font-semibold">Revisar: {selected.label}</h3></div>
          <Button variant="ghost" size="icon" aria-label="Fechar" disabled={loading} onClick={() => { setSelected(null); setConfirmation(""); }}><X className="size-4" /></Button>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">{selected.description}</p>
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">Registros elegíveis na prévia: <strong>{selected.count.toLocaleString("pt-BR")}</strong>. O banco revalida a condição e remove no máximo 500 por execução.</div>
        <label className="block text-sm font-medium">Digite CONFIRMAR LIMPEZA
          <input autoFocus value={confirmation} onChange={event => setConfirmation(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-border bg-background px-3 font-normal" />
        </label>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="outline" disabled={loading} onClick={() => { setSelected(null); setConfirmation(""); }}>Cancelar</Button>
          <Button variant="destructive" disabled={loading || confirmation !== "CONFIRMAR LIMPEZA"} onClick={() => void clean()}>{loading ? "Executando…" : "Executar limpeza"}</Button>
        </div>
      </div>
    </div>}
  </section>;
}
