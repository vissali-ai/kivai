"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, ImagePlus, RefreshCw, Save, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Genre = { id: string; name: string; status: string };
type Track = { title: string; fileName: string; objectKey: string; size: number; durationSeconds: number | null; sourceUrl?: string };
type Payload = { artistName: string; bio: string; genreId?: string; artistPhotoKey: string; albumTitle: string; albumCoverKey: string; tracks: Track[] };
type Submission = {
  id: string;
  status: string;
  payload: Payload;
  review_note: string;
  created_at: string;
  terms_version: string;
  preview: { artistPhotoUrl: string; albumCoverUrl: string; trackUrls: string[] };
};

const labels: Record<string, string> = {
  pending: "Pendente",
  in_review: "Em análise",
  changes_requested: "Correção solicitada",
  rejected: "Reprovado",
  approved: "Aprovado",
};
function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
function formatSize(value: number) {
  return value >= 1024 * 1024 ? (value / 1024 / 1024).toFixed(1) + " MB" : Math.round(value / 1024) + " KB";
}

export function MusicSubmissionsAdmin() {
  const [rows, setRows] = useState<Submission[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<Submission | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const [response, genresResponse] = await Promise.all([
        fetch("/api/admin/music/submissions", { cache: "no-store" }),
        fetch("/api/admin/music", { cache: "no-store" }),
      ]);
      const [result, genresResult] = await Promise.all([response.json(), genresResponse.json()]);
      if (!response.ok) throw new Error(result.error ?? "Não foi possível carregar os envios.");
      if (!genresResponse.ok) throw new Error(genresResult.error ?? "Não foi possível carregar os gêneros musicais.");
      setRows(result.submissions ?? []);
      setGenres(genresResult.genres ?? []);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar os envios.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/music/submissions", { cache: "no-store" }).then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Não foi possível carregar os envios."); return result; }),
      fetch("/api/admin/music", { cache: "no-store" }).then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Não foi possível carregar os gêneros."); return result; }),
    ])
      .then(([result, genresResult]) => { if (active) { setRows(result.submissions ?? []); setGenres(genresResult.genres ?? []); } })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : "Não foi possível carregar os envios.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  function updateRow(id: string, updater: (row: Submission) => Submission) {
    setRows(current => current.map(row => row.id === id ? updater(row) : row));
  }
  function updatePayload(id: string, updater: (payload: Payload) => Payload) {
    updateRow(id, row => ({ ...row, payload: updater(row.payload) }));
  }

  async function save(row: Submission, status = "in_review") {
    setBusyId(row.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/music/submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: row.id, status, payload: row.payload, reviewNote: row.review_note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível salvar as alterações.");
      updateRow(row.id, current => ({ ...current, status }));
      setMessage("Alterações salvas.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar as alterações.");
    } finally {
      setBusyId("");
    }
  }

  async function approve(row: Submission) {
    if (!row.payload.albumTitle.trim()) {
      setMessage("Informe o título do lançamento antes de aprovar.");
      return;
    }
    if (!row.payload.genreId) {
      setMessage("Selecione o gênero musical antes de aprovar.");
      return;
    }
    if (row.payload.tracks.some(track => !track.objectKey)) {
      setMessage("Envie o arquivo MP3 de cada faixa recebida por link antes de adicionar ao catálogo.");
      return;
    }
    setBusyId(row.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/music/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", submissionId: row.id, payload: row.payload }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível adicionar o lançamento ao catálogo.");
      await refresh();
      setMessage("Envio aprovado e adicionado ao catálogo como rascunho. A publicação fica sob seu controle no painel Artistas e Lançamentos.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível aprovar o envio.");
    } finally {
      setBusyId("");
    }
  }

  async function updateStatus(row: Submission, status: "changes_requested" | "rejected") {
    await save(row, status);
  }

  async function removeSubmission(row: Submission) {
    setBusyId(row.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/music/submissions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ submissionId: row.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível remover o histórico.");
      setRows(current => current.filter(item => item.id !== row.id));
      setPendingDelete(null);
      setMessage("Registro do envio removido permanentemente.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível remover o histórico.");
    } finally { setBusyId(""); }
  }

  async function uploadImage(row: Submission, field: "artistPhotoKey" | "albumCoverKey", file?: File) {
    if (!file) return;
    setBusyId(row.id);
    setMessage("");
    try {
      const prepared = await fetch("/api/admin/music/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "upload-image", submissionId: row.id, fileName: file.name, contentType: file.type, size: file.size }),
      });
      const result = await prepared.json();
      if (!prepared.ok) throw new Error(result.error ?? "Não foi possível preparar a imagem.");
      const uploaded = await fetch(result.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!uploaded.ok) throw new Error("O armazenamento recusou a imagem (HTTP " + uploaded.status + ").");
      updateRow(row.id, current => ({
        ...current,
        payload: { ...current.payload, [field]: result.key },
        preview: { ...current.preview, [field === "artistPhotoKey" ? "artistPhotoUrl" : "albumCoverUrl"]: result.previewUrl },
      }));
      setMessage("Imagem enviada. Salve as alterações para aplicar.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível enviar a imagem.");
    } finally {
      setBusyId("");
    }
  }

  async function uploadTrack(row: Submission, index: number, file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".mp3") || file.size > 100 * 1024 * 1024) {
      setMessage("Envie um arquivo MP3 de até 100 MB.");
      return;
    }
    setBusyId(row.id);
    setMessage("");
    try {
      const prepared = await fetch("/api/admin/music/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "upload-track", submissionId: row.id, fileName: file.name, contentType: "audio/mpeg", size: file.size, trackIndex: index }),
      });
      const result = await prepared.json();
      if (!prepared.ok) throw new Error(result.error ?? "Não foi possível preparar o áudio.");
      const uploaded = await fetch(result.uploadUrl, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body: file });
      if (!uploaded.ok) throw new Error("O armazenamento recusou o áudio (HTTP " + uploaded.status + ").");
      updateRow(row.id, current => ({
        ...current,
        payload: { ...current.payload, tracks: current.payload.tracks.map((track, itemIndex) => itemIndex === index ? { ...track, fileName: file.name, objectKey: result.key, size: file.size, sourceUrl: "" } : track) },
        preview: { ...current.preview, trackUrls: current.preview.trackUrls.map((url, itemIndex) => itemIndex === index ? result.previewUrl : url) },
      }));
      setMessage("Áudio enviado. Salve as alterações antes de aprovar.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível enviar o áudio.");
    } finally {
      setBusyId("");
    }
  }

  function moveTrack(row: Submission, index: number, delta: -1 | 1) {
    const next = [...row.payload.tracks];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    updatePayload(row.id, payload => ({ ...payload, tracks: next }));
  }

  return (
    <section className="mb-8 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Envios de artistas</h2>
          <p className="text-xs text-muted-foreground">Revise, edite e adicione ao catálogo. A publicação é feita depois, manualmente, no painel Artistas e Lançamentos.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw className="size-4" /> Atualizar
        </Button>
      </div>
      {message && <p role="status" className="rounded-lg border border-border bg-muted/30 p-3 text-sm">{message}</p>}
      {loading ? <p className="py-8 text-center text-sm text-muted-foreground">Carregando envios...</p> : null}
      {!loading && rows.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nenhum envio aguardando moderação.</p> : null}
      <div className="space-y-3">
        {rows.map(row => (
          <details key={row.id} className="rounded-xl border border-border bg-background p-3 sm:p-4">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3">
              <span className="min-w-0">
                <strong className="block truncate text-sm">{row.payload.artistName || "Artista sem nome"}</strong>
                <small className="text-muted-foreground">{row.payload.tracks?.length ?? 0} faixas · {formatDate(row.created_at)}</small>
              </span>
              <span className="rounded-full border border-border px-2.5 py-1 text-xs">{labels[row.status] ?? row.status}</span>
            </summary>
            <div className="mt-4 space-y-4 border-t border-border pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span>Artista ou banda</span>
                  <Input value={row.payload.artistName} onChange={event => updatePayload(row.id, payload => ({ ...payload, artistName: event.target.value }))} />
                </label>
                <label className="space-y-1 text-sm">
                  <span>Título do lançamento</span>
                  <Input value={row.payload.albumTitle} placeholder="Defina o nome do álbum ou single" onChange={event => updatePayload(row.id, payload => ({ ...payload, albumTitle: event.target.value }))} />
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                <span>Gênero musical *</span>
                <select value={row.payload.genreId ?? ""} onChange={event => updatePayload(row.id, payload => ({ ...payload, genreId: event.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Selecione o gênero</option>
                  {genres.filter(genre => genre.status === "published").map(genre => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span>Biografia</span>
                <textarea rows={3} maxLength={12000} value={row.payload.bio} onChange={event => updatePayload(row.id, payload => ({ ...payload, bio: event.target.value }))} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-sm font-medium">Foto do artista</p>
                  {row.preview.artistPhotoUrl ? <img src={row.preview.artistPhotoUrl} alt="" className="h-28 w-28 rounded-xl border border-border object-cover" /> : <p className="text-xs text-muted-foreground">Sem foto</p>}
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-primary">
                    <ImagePlus className="size-4" /> Substituir foto
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => void uploadImage(row, "artistPhotoKey", event.target.files?.[0])} />
                  </label>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Capa do lançamento</p>
                  {row.preview.albumCoverUrl ? <img src={row.preview.albumCoverUrl} alt="" className="h-28 w-28 rounded-xl border border-border object-cover" /> : <p className="text-xs text-muted-foreground">Sem capa</p>}
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-primary">
                    <ImagePlus className="size-4" /> Substituir capa
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => void uploadImage(row, "albumCoverKey", event.target.files?.[0])} />
                  </label>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Faixas · {row.payload.tracks.length}</p>
                <div className="space-y-3">
                  {row.payload.tracks.map((track, index) => (
                    <div key={track.objectKey || track.sourceUrl || index} className="rounded-lg border border-border p-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 shrink-0 text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                        <Input value={track.title} onChange={event => updatePayload(row.id, payload => ({ ...payload, tracks: payload.tracks.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item) }))} />
                        <Button type="button" size="icon" variant="ghost" aria-label="Mover faixa para cima" disabled={index === 0} onClick={() => moveTrack(row, index, -1)}><ArrowUp className="size-4" /></Button>
                        <Button type="button" size="icon" variant="ghost" aria-label="Mover faixa para baixo" disabled={index === row.payload.tracks.length - 1} onClick={() => moveTrack(row, index, 1)}><ArrowDown className="size-4" /></Button>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <span className="block text-xs text-muted-foreground">{track.fileName}{track.size ? " · " + formatSize(track.size) : ""}</span>
                          {track.sourceUrl && <a href={track.sourceUrl} target="_blank" rel="noreferrer" className="block max-w-full truncate text-xs font-medium text-primary underline underline-offset-2">Abrir link enviado</a>}
                          {!track.objectKey && <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary">
                            <UploadCloud className="size-3.5" /> Enviar MP3 para publicação
                            <input type="file" accept=".mp3,audio/mpeg,audio/mp3" className="sr-only" onChange={event => void uploadTrack(row, index, event.target.files?.[0])} />
                          </label>}
                        </div>
                        {row.preview.trackUrls[index] ? <audio controls preload="none" src={row.preview.trackUrls[index]} className="h-9 max-w-full" /> : <span className="text-xs text-muted-foreground">Áudio ainda não enviado</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <label className="block space-y-1 text-sm">
                <span>Observação para o artista</span>
                <textarea rows={2} maxLength={1200} value={row.review_note ?? ""} onChange={event => updateRow(row.id, current => ({ ...current, review_note: event.target.value }))} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Opcional" />
              </label>
              <p className="text-[11px] text-muted-foreground">Termos aceitos: {row.terms_version}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busyId === row.id} onClick={() => void save(row)}>
                  <Save className="size-4" /> Salvar edição
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={busyId === row.id} onClick={() => void updateStatus(row, "changes_requested")}>
                  Solicitar correção
                </Button>
                <Button type="button" size="sm" variant="destructive" disabled={busyId === row.id} onClick={() => void updateStatus(row, "rejected")}>
                  <X className="size-4" /> Reprovar
                </Button>
                <Button type="button" size="sm" disabled={busyId === row.id || row.status === "approved"} onClick={() => void approve(row)}>
                  <Check className="size-4" /> Aprovar e adicionar ao catálogo
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={busyId === row.id} onClick={() => setPendingDelete(row)}>Remover histórico</Button>
              </div>
            </div>
          </details>
        ))}
      </div>
      {pendingDelete ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busyId) setPendingDelete(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="submission-delete-title" className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-background p-5 shadow-2xl">
          <div><h2 id="submission-delete-title" className="text-lg font-semibold">Remover histórico do envio?</h2><p className="mt-2 text-sm text-muted-foreground">O registro de “{pendingDelete.payload.artistName || "Artista sem nome"}” será excluído permanentemente da lista de Envios de artistas. Esta ação não exclui um artista ou álbum que já esteja no catálogo.</p></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={Boolean(busyId)} onClick={() => setPendingDelete(null)}>Cancelar</Button><Button type="button" variant="destructive" disabled={Boolean(busyId)} onClick={() => void removeSubmission(pendingDelete)}>{busyId === pendingDelete.id ? "Removendo..." : "Remover registro"}</Button></div>
        </section>
      </div> : null}
    </section>
  );
}
