"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

type StoredObject = { name: string; size: number; updatedAt: string | null; url: string; bucket: string; provider: "supabase" | "r2" };
type Inventory = { objects: StoredObject[]; totals: { count: number; bytes: number; supabaseCount: number; r2Count: number }; errors: string[]; r2Status: string; r2Truncated: boolean };
const formatBytes = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : bytes >= 1024 ? `${(bytes / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} KB` : `${bytes} B`;
const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "avif", "bmp", "svg", "heic", "heif", "tif", "tiff"]);
const FILE_LABELS: Record<string, string> = { pdf: "PDF", mp4: "VÍDEO", mov: "VÍDEO", webm: "VÍDEO", mp3: "ÁUDIO", wav: "ÁUDIO", m4a: "ÁUDIO", doc: "DOC", docx: "DOC", xls: "XLS", xlsx: "XLS", zip: "ZIP" };
function extension(name: string) { return name.split(".").pop()?.toLowerCase() ?? ""; }
function isImage(item: StoredObject) { return IMAGE_EXTENSIONS.has(extension(item.name)); }

function FileThumbnail({ item, large = false }: { item: StoredObject; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const ext = extension(item.name);
  const image = isImage(item);
  const size = large ? "h-64 w-full" : "h-14 w-14";
  if (image && !failed) {
    return <img src={item.url} alt={item.name} loading="lazy" onError={() => setFailed(true)} className={`${size} shrink-0 rounded-md border border-border bg-muted object-cover ${large ? "object-contain" : ""}`} />;
  }
  return <div className={`${size} flex shrink-0 items-center justify-center rounded-md border border-border bg-muted px-1 text-center text-[10px] font-semibold text-muted-foreground`} aria-label={image ? "Pré-visualização indisponível" : `Arquivo ${ext || "sem extensão"}`}>{image ? "IMG" : FILE_LABELS[ext] ?? (ext ? ext.toUpperCase().slice(0, 5) : "ARQ")}</div>;
}

export function MediaStorageAdmin() {
  const [data, setData] = useState<Inventory | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [provider, setProvider] = useState("all");
  const [bucket, setBucket] = useState("all");
  const [selected, setSelected] = useState<StoredObject | null>(null);
  const [confirm, setConfirm] = useState("");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/admin/storage-inventory", { cache: "no-store" });
      const result = await response.json() as Inventory & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Não foi possível consultar o armazenamento.");
      setData(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha na consulta.");
    } finally { setLoading(false); }
  }

  async function remove() {
    if (!selected || confirm !== "EXCLUIR DEFINITIVAMENTE") return;
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/admin/storage-inventory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bucket: selected.bucket, name: selected.name, provider: selected.provider, confirm }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Não foi possível excluir o arquivo.");
      setSelected(null); setConfirm(""); setShowDeleteDialog(false); setMessage("Arquivo removido definitivamente.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha na exclusão.");
    } finally { setLoading(false); }
  }

  const buckets = useMemo(() => [...new Set((data?.objects ?? []).map(item => item.bucket))].sort(), [data]);
  const filtered = (data?.objects ?? []).filter(item => {
    const matchesQuery = `${item.name} ${item.bucket} ${item.provider}`.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"));
    return matchesQuery && (provider === "all" || item.provider === provider) && (bucket === "all" || item.bucket === bucket);
  });

  return <section className="space-y-4 border border-border bg-card p-5" aria-label="Biblioteca central de arquivos">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Biblioteca de arquivos</h2><p className="mt-1 text-sm text-muted-foreground">Inventário dos buckets do Supabase e dos objetos no Cloudflare R2. Imagens exibem miniaturas e podem ser ampliadas para conferência. A exclusão é bloqueada quando o arquivo possui vínculo conhecido com um cadastro.</p></div>
      <Button variant="outline" disabled={loading} onClick={() => void load()}>{loading ? "Consultando…" : "Atualizar inventário"}</Button>
    </div>
    {message && <p role="status" className="rounded border border-border p-3 text-sm">{message}</p>}
    {data && <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Arquivos", data.totals.count.toLocaleString("pt-BR")],
          ["Espaço listado", formatBytes(data.totals.bytes)],
          ["Supabase Storage", data.totals.supabaseCount.toLocaleString("pt-BR")],
          ["Cloudflare R2", data.totals.r2Count.toLocaleString("pt-BR")],
        ].map(([label, value]) => <div key={label} className="border border-border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold">{value}</p></div>)}
      </div>
      {data.errors.length > 0 && <div className="space-y-1 rounded border border-amber-500/30 bg-amber-500/5 p-3 text-xs"><p className="font-semibold">Algumas fontes não puderam ser consultadas:</p>{data.errors.map(error => <p key={error}>{error}</p>)}</div>}
      {data.r2Truncated && <p className="text-xs text-muted-foreground">O R2 possui mais de 1.000 objetos. Esta consulta mostra os primeiros 1.000; a paginação será disponibilizada em uma próxima melhoria.</p>}
      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_180px_220px]">
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar arquivo ou caminho…" className="h-10 min-w-0 rounded border border-border bg-background px-3 text-sm" />
        <select value={provider} onChange={event => setProvider(event.target.value)} className="h-10 rounded border border-border bg-background px-3 text-sm"><option value="all">Todos os provedores</option><option value="supabase">Supabase</option><option value="r2">Cloudflare R2</option></select>
        <select value={bucket} onChange={event => setBucket(event.target.value)} className="h-10 rounded border border-border bg-background px-3 text-sm"><option value="all">Todos os buckets</option>{buckets.map(item => <option key={item} value={item}>{item}</option>)}</select>
      </div>
      <div className="max-h-[520px] space-y-2 overflow-y-auto">
        {filtered.map(item => <div key={item.provider + item.bucket + item.name} className="flex flex-wrap items-center gap-3 border border-border p-3">
          <button type="button" onClick={() => setSelected(item)} className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={isImage(item) ? `Ampliar imagem ${item.name}` : `Ver detalhes de ${item.name}`}>
            <FileThumbnail item={item} />
          </button>
          <div className="min-w-0 flex-1"><p className="break-all text-sm font-medium">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.bucket} · {item.provider === "r2" ? "Cloudflare R2" : "Supabase Storage"} · {formatBytes(item.size)}{item.updatedAt ? ` · ${new Date(item.updatedAt).toLocaleDateString("pt-BR")}` : ""}</p></div>
          <a className="text-xs font-medium text-primary underline" href={item.url} target="_blank" rel="noreferrer">Abrir arquivo</a>
          <Button size="sm" variant="destructive" onClick={() => { setSelected(item); setConfirm(""); setShowDeleteDialog(true); }}>Excluir</Button>
        </div>)}
        {filtered.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Nenhum arquivo encontrado. Clique em Atualizar inventário para consultar os armazenamentos.</p>}
      </div>
    </>}
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Detalhes do arquivo" onMouseDown={event => { if (event.target === event.currentTarget) { setSelected(null); setConfirm(""); setShowDeleteDialog(false); } }}>
      <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-lg border border-border bg-card p-4 shadow-xl">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold">{showDeleteDialog ? "Confirmar exclusão" : "Pré-visualização do arquivo"}</h3><p className="mt-1 break-all text-xs text-muted-foreground">{selected.name}</p></div><Button size="sm" variant="outline" onClick={() => { setSelected(null); setConfirm(""); setShowDeleteDialog(false); }}>Fechar</Button></div>
        {!showDeleteDialog && <div className="flex justify-center rounded-md bg-muted/40 p-3"><FileThumbnail key={selected.url} item={selected} large /></div>}
        <p className="text-xs text-muted-foreground">{selected.bucket} · {selected.provider === "r2" ? "Cloudflare R2" : "Supabase Storage"} · {formatBytes(selected.size)}</p>
        {showDeleteDialog && <>
          <p className="text-sm font-semibold">Excluir definitivamente este arquivo?</p>
          <p className="text-xs text-muted-foreground">Arquivos vinculados a artistas, álbuns, faixas, matérias, anexos ou outros cadastros serão protegidos. Use o módulo de origem para remover esses vínculos.</p>
          <label className="block text-sm">Digite EXCLUIR DEFINITIVAMENTE<input value={confirm} onChange={event => setConfirm(event.target.value)} className="mt-1 w-full rounded border border-border bg-background p-2" /></label>
          <div className="flex gap-2"><Button variant="destructive" disabled={loading || confirm !== "EXCLUIR DEFINITIVAMENTE"} onClick={() => void remove()}>Excluir permanentemente</Button><Button variant="outline" disabled={loading} onClick={() => { setSelected(null); setConfirm(""); setShowDeleteDialog(false); }}>Cancelar</Button></div>
        </>}
        {!showDeleteDialog && <div className="flex flex-wrap gap-2"><a className="text-sm font-medium text-primary underline" href={selected.url} target="_blank" rel="noreferrer">Abrir arquivo original</a><Button size="sm" variant="destructive" onClick={() => { setShowDeleteDialog(true); setConfirm(""); }}>Excluir arquivo</Button></div>}
      </div>
    </div>}
  </section>;
}
