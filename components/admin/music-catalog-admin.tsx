"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MusicArticleAssociation } from "@/components/admin/music-article-association";
import type { MusicAlbum, MusicArtist, MusicTrack } from "@/lib/music/types";
import { slugify } from "@/lib/blog/slug";
import { optimizeImageUpload } from "@/lib/image-upload/optimize-image";

type MusicKind = "artist" | "album" | "track";
type PublishFlow = "multiple" | "full-ep" | "single";
type MusicRow = MusicArtist | MusicAlbum | MusicTrack;
type Catalog = { artists: MusicArtist[]; albums: MusicAlbum[]; tracks: MusicTrack[]; genres: { id: string; name: string }[]; submissionArtistIds?: string[]; submissionAlbumIds?: string[] };
type PendingDelete = { kind: MusicKind; id: string; label: string; impact: string };

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = document.createElement("audio");
    const url = URL.createObjectURL(file);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      URL.revokeObjectURL(url);
      audio.removeAttribute("src");
      duration > 0 ? resolve(duration) : reject(new Error("Não foi possível identificar a duração do MP3."));
    };
    audio.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não foi possível ler os metadados do MP3.")); };
    audio.src = url;
  });
}
function readAudioDurationFromUrl(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      audio.removeAttribute("src");
      audio.load();
      duration > 0 ? resolve(duration) : reject(new Error("Duração indisponível."));
    };
    audio.onerror = () => reject(new Error("Não foi possível ler a duração do áudio."));
    audio.src = url;
  });
}
function putMusicFile(url: string, file: File, mime: string, progress?: (value: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", mime);
    xhr.upload.onprogress = event => { if (event.lengthComputable) progress?.(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Armazenamento recusou o arquivo (HTTP ${xhr.status})${xhr.responseText ? `: ${xhr.responseText.slice(0, 240)}` : "."}`));
    };
    xhr.onerror = () => reject(new Error("Falha de rede/CORS ao enviar para o armazenamento. Verifique a política CORS do bucket R2 para permitir PUT a partir de https://kivai.com.br com o cabeçalho Content-Type."));
    xhr.send(file);
  });
}


const blank: Catalog = { artists: [], albums: [], tracks: [], genres: [] };
const statusLabels = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" };
const kindLabels: Record<MusicKind, string> = { artist: "artista", album: "álbum", track: "faixa" };

export function MusicCatalogAdmin() {
  const [data, setData] = useState(blank);
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState<MusicKind>("artist");
  const [publishFlow, setPublishFlow] = useState<PublishFlow | null>(null);
  const [id, setId] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({ status: "draft" });
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [artistPage, setArtistPage] = useState(1);
  const [artistAlbumSearch, setArtistAlbumSearch] = useState("");
  const [batchAlbumId, setBatchAlbumId] = useState("");
  const [batchFiles, setBatchFiles] = useState<Array<{ file: File; title: string; duration: number }>>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUploadProgress, setAudioUploadProgress] = useState(0);
  const [audioUploadStage, setAudioUploadStage] = useState("");
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, percent: 0, label: "" });
  const [selectionBusy, setSelectionBusy] = useState("");

  async function refresh() {
    const [response, submissionsResponse] = await Promise.all([
      fetch("/api/admin/music", { cache: "no-store" }),
      fetch("/api/admin/music/submissions", { cache: "no-store" }),
    ]);
    if (!response.ok) {
      setMessage("Não foi possível carregar o catálogo. A migração precisa estar aplicada.");
      return;
    }
    const [catalog, submissionsResult] = await Promise.all([
      response.json() as Promise<Catalog>,
      submissionsResponse.ok ? submissionsResponse.json() : Promise.resolve({ submissions: [] }),
    ]);
    const approvedSubmissions = (submissionsResult.submissions ?? []).filter((row: { status?: string; published_artist_id?: string | null; published_album_id?: string | null }) => row.status === "approved");
    catalog.submissionArtistIds = approvedSubmissions.map((row: { published_artist_id?: string | null }) => row.published_artist_id).filter(Boolean);
    catalog.submissionAlbumIds = approvedSubmissions.map((row: { published_album_id?: string | null }) => row.published_album_id).filter(Boolean);
    setData(catalog);

    // Recupera automaticamente a duração de faixas antigas que foram cadastradas sem metadados.
    const missingDurations = catalog.tracks.filter(track => !track.durationSeconds && track.audioUrl);
    for (const track of missingDurations) {
      try {
        const durationSeconds = await readAudioDurationFromUrl(track.audioUrl);
        const saved = await fetch("/api/admin/music", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "track", id: track.id, albumId: track.albumId, title: track.title, trackNumber: track.trackNumber, durationSeconds, audioUrl: track.audioUrl, fullAudio: track.fullAudio, description: track.description, status: track.status }),
        });
        if (saved.ok) {
          setData(current => ({ ...current, tracks: current.tracks.map(item => item.id === track.id ? { ...item, durationSeconds } : item) }));
        }
      } catch {
        // Mantém a faixa intacta quando o arquivo não disponibiliza metadados.
      }
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function updateSelection(selection: "weeklyHighlight" | "startingTrack", rowId: string, selected: boolean) {
    const key = `${selection}:${rowId}`;
    setSelectionBusy(key);
    setMessage("");
    try {
      const response = await fetch("/api/admin/music", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "selection", selection, id: rowId, selected }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível atualizar a seleção.");
      if (selection === "weeklyHighlight") {
        setData(current => ({ ...current, albums: current.albums.map(album => album.id === rowId ? { ...album, weeklyHighlightOrder: result.order ?? null } : album) }));
      } else {
        setData(current => ({ ...current, tracks: current.tracks.map(track => ({ ...track, isStartingTrack: track.id === rowId ? Boolean(result.selected) : false })) }));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar a seleção.");
    } finally {
      setSelectionBusy("");
    }
  }



  function edit(type: MusicKind, row?: MusicRow) {
    setAudioFile(null);
    setAudioUploadProgress(0);
    setAudioUploadStage("");
    setPublishFlow(null);
    setKind(type);
    setId(row?.id ?? "");
    setPendingDelete(null);
    if (!row) {
      setArtistAlbumSearch("");
      setFields({ status: type === "track" ? "published" : "draft", ...(type === "artist" ? { albumIds: "" } : {}), ...(type === "album" ? { weeklyHighlight: "false", releaseType: "music" } : {}), ...(type === "track" ? { trackNumber: String(data.tracks.length + 1) } : {}) });
      return;
    }
    const values = row as unknown as Record<string, unknown>;
    const mapped = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== null && value !== undefined && !Array.isArray(value)).map(([key, value]) => [key, String(value)]));
    if (type === "artist") { const artist = row as MusicArtist; mapped.albumIds = data.albums.filter(album => (album.artistIds ?? [album.artistId]).includes(artist.id)).map(album => album.id).join(","); }
    setArtistAlbumSearch("");
    setFields(mapped);
  }

  function askDelete(type: MusicKind, row: MusicRow) {
    let label: string;
    let impact: string;
    if (type === "artist") {
      const artist = row as MusicArtist;
      const albums = data.albums.filter(album => (album.artistIds ?? [album.artistId]).includes(artist.id));
      const primaryAlbums = albums.filter(album => album.artistId === artist.id);
      const trackCount = data.tracks.filter(track => primaryAlbums.some(album => album.id === track.albumId)).length;
      label = artist.name;
      const guestAlbums = albums.length - primaryAlbums.length;
      impact = `Excluirá ${primaryAlbums.length} álbum(ns) em que é artista principal e ${trackCount} faixa(s). ${guestAlbums ? `${guestAlbums} álbum(ns) em que participa como convidado permanecerão no catálogo.` : ""}`;
    } else if (type === "album") {
      const album = row as MusicAlbum;
      const artist = data.artists.find(item => item.id === album.artistId);
      const trackCount = data.tracks.filter(track => track.albumId === album.id).length;
      label = album.title;
      impact = `Artista: ${artist?.name ?? "não identificado"}. Também excluirá ${trackCount} ${trackCount === 1 ? "faixa" : "faixas"}.`;
    } else {
      const track = row as MusicTrack;
      const album = data.albums.find(item => item.id === track.albumId);
      label = track.title;
      impact = `${album?.title ?? "Álbum não identificado"} · faixa ${track.trackNumber}.`;
    }
    setPendingDelete({ kind: type, id: row.id, label, impact });
    setMessage("");
  }

  async function upload(file?: File, uploadKind = "image") {
    if (!file) return;
    setBusy(true);
    if (uploadKind === "audio") {
      setAudioUploadProgress(0);
      setAudioUploadStage("Preparando o envio do MP3...");
      setMessage("");
    }
    try {
      if (uploadKind === "audio" && !file.name.toLowerCase().endsWith(".mp3")) throw new Error("Selecione um arquivo MP3.");
      let durationSeconds = 0;
      if (uploadKind === "audio") {
        try { durationSeconds = await readAudioDuration(file); } catch { /* Metadados ausentes não bloqueiam o envio. */ }
      }
      const optimizedImage = uploadKind === "audio" ? null : await optimizeImageUpload(file);
      const uploadFile = optimizedImage?.file ?? file;
      const mime = uploadKind === "audio" ? (file.type === "audio/mp3" ? "audio/mp3" : "audio/mpeg") : uploadFile.type;
      const prepared = await fetch("/api/admin/music", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "upload", uploadKind, mime, size: uploadFile.size }) });
      const signed = await prepared.json();
      if (!prepared.ok) throw new Error(signed.error ?? "Não foi possível preparar o upload (HTTP " + prepared.status + ").");
      if (!signed.uploadUrl || !signed.publicUrl) throw new Error("O servidor não retornou os endereços de envio e reprodução do MP3.");
      if (uploadKind === "audio") setAudioUploadStage("Enviando arquivo ao Cloudflare R2...");
      await putMusicFile(signed.uploadUrl, uploadFile, mime, uploadKind === "audio" ? percent => setAudioUploadProgress(percent) : undefined);
      if (uploadKind === "audio") {
        setAudioUploadProgress(100);
        setAudioUploadStage("MP3 enviado ao armazenamento. Agora clique em Salvar para gravar o cadastro.");
      }
      const key = uploadKind === "audio" ? "audioUrl" : uploadKind === "photo" ? "photoUrl" : uploadKind === "genre" ? "imageUrl" : "coverUrl";
      setFields(current => ({ ...current, [key]: signed.publicUrl, ...(uploadKind === "audio" ? { ...(durationSeconds > 0 ? { durationSeconds: String(durationSeconds) } : {}), title: current.title?.trim() ? current.title : file.name.replace(/\.mp3$/i, "").replace(/[_-]+/g, " ") } : {}) }));
      if (uploadKind === "audio") setAudioFile(null);
      setMessage(uploadKind === "audio" ? (durationSeconds > 0 ? `Upload concluído. Duração identificada: ${formatDuration(durationSeconds)}. Agora salve o cadastro.` : "Upload concluído. Não foi possível identificar a duração automaticamente, mas o MP3 foi enviado. Salve o cadastro.") : optimizedImage?.optimized ? `Imagem otimizada (${Math.round((1 - uploadFile.size / optimizedImage.originalSize) * 100)}% menor). Salve o cadastro para aplicar.` : "Upload concluído. Salve o cadastro para aplicar.");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Falha desconhecida no upload.";
      if (uploadKind === "audio") setAudioUploadStage("Falha no envio: " + detail);
      setMessage(detail);
    }
    finally { setBusy(false); }
  }

  async function selectBatchFiles(files: FileList | null) {
    if (!files) return;
    const selected = Array.from(files).filter(file => file.name.toLowerCase().endsWith(".mp3"));
    const items = await Promise.all(selected.map(async file => {
      let duration = 0;
      try { duration = await readAudioDuration(file); } catch { /* exibimos a falha como duração indisponível */ }
      return { file, title: file.name.replace(/\.mp3$/i, "").replace(/[_-]+/g, " "), duration };
    }));
    setBatchFiles(items);
    if (items.length !== selected.length) setMessage("Alguns arquivos foram ignorados. Selecione somente MP3.");
  }

  async function uploadBatch() {
    if (!batchAlbumId || !batchFiles.length || busy) return;
    setBusy(true);
    let nextNumber = Math.max(0, ...data.tracks.filter(track => track.albumId === batchAlbumId).map(track => track.trackNumber)) + 1;
    const failed: typeof batchFiles = [];
    const failures: string[] = [];
    let completed = 0;
    for (let index = 0; index < batchFiles.length; index++) {
      const item = batchFiles[index];
      setBatchProgress({ current: index + 1, total: batchFiles.length, percent: 0, label: item.file.name });
      try {
        let duration = item.duration;
        if (!duration) { try { duration = await readAudioDuration(item.file); } catch { /* A duração pode ficar pendente sem impedir o envio. */ } }
        const mime = item.file.type === "audio/mp3" ? "audio/mp3" : "audio/mpeg";
        const prepared = await fetch("/api/admin/music", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "upload", uploadKind: "audio", mime, size: item.file.size }) });
        const signed = await prepared.json();
        if (!prepared.ok) throw new Error(signed.error ?? "Falha ao preparar upload.");
        await putMusicFile(signed.uploadUrl, item.file, mime, percent => setBatchProgress(current => ({ ...current, percent })));
        const saved = await fetch("/api/admin/music", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "track", albumId: batchAlbumId, title: item.title.trim() || item.file.name.replace(/\.mp3$/i, ""), slug: slugify(`${(item.title.trim() || item.file.name.replace(/\.mp3$/i, "")).replace(/^\s*\d+\s*[-._)]\s*/, "")} ${data.albums.find(album => album.id === batchAlbumId)?.title ?? ""}`), trackNumber: nextNumber, durationSeconds: duration, audioUrl: signed.publicUrl, status: "published" }) });
        const result = await saved.json();
        if (!saved.ok) throw new Error(result.error ?? "Falha ao salvar faixa.");
        nextNumber += 1;
        completed += 1;
      } catch (error) {
        failed.push(item);
        failures.push(`${item.file.name}: ${error instanceof Error ? error.message : "erro desconhecido"}`);
      }
    }
    await refresh();
    setBatchFiles(failed);
    setBatchProgress({ current: batchFiles.length, total: batchFiles.length, percent: 100, label: "" });
    setMessage(failed.length
      ? `${completed} música(s) adicionada(s). ${failed.length} falharam e ficaram disponíveis para nova tentativa. Detalhes: ${failures.slice(0, 3).join(" | ")}`
      : `${completed} música(s) adicionada(s) ao álbum com duração identificada automaticamente.`);
    setBusy(false);
  }

  async function replaceAlbumTrackAudio(track: MusicTrack, file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".mp3")) {
      setMessage("Selecione um arquivo MP3 para substituir esta faixa.");
      return;
    }
    if (!window.confirm(`Substituir o áudio de "${track.title}"? O cadastro e o histórico de reproduções serão preservados.`)) return;

    setBusy(true);
    setMessage(`Preparando a substituição de "${track.title}"...`);
    try {
      const durationSeconds = await readAudioDuration(file);
      const mime = file.type === "audio/mp3" ? "audio/mp3" : "audio/mpeg";
      const prepared = await fetch("/api/admin/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "upload", uploadKind: "audio", mime, size: file.size }),
      });
      const signed = await prepared.json();
      if (!prepared.ok) throw new Error(signed.error ?? `Não foi possível preparar o upload (HTTP ${prepared.status}).`);
      if (!signed.uploadUrl || !signed.publicUrl) throw new Error("O servidor não retornou os endereços de envio e reprodução do MP3.");

      setMessage(`Enviando o novo MP3 de "${track.title}"...`);
      await putMusicFile(signed.uploadUrl, file, mime);

      const saved = await fetch("/api/admin/music", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "track",
          id: track.id,
          albumId: track.albumId,
          title: track.title,
          slug: track.slug,
          trackNumber: track.trackNumber,
          durationSeconds,
          audioUrl: signed.publicUrl,
          fullAudio: track.fullAudio,
          description: track.description,
          status: track.status,
        }),
      });
      const result = await saved.json();
      if (!saved.ok) throw new Error(result.error ?? "O upload terminou, mas não foi possível atualizar o cadastro da faixa.");

      setData(current => ({
        ...current,
        tracks: current.tracks.map(item => item.id === track.id
          ? { ...item, audioUrl: signed.publicUrl, durationSeconds }
          : item),
      }));
      setMessage(`Áudio de "${track.title}" substituído com sucesso. ID, título, posição e histórico de reproduções preservados.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao substituir o áudio da faixa.");
    } finally {
      setBusy(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("Salvando...");
    try {
      const response = await fetch("/api/admin/music", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, ...(kind === "artist" ? { albumIds: (fields.albumIds ?? "").split(",").filter(Boolean) } : {}), id, kind }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Falha ao salvar.");
      if (kind === "album" && publishFlow && result.id) {
        const flow = publishFlow;
        setId("");
        setKind("track");
        setBatchAlbumId(result.id);
        setBatchFiles([]);
        setBatchProgress({ current: 0, total: 0, percent: 0, label: "" });
        setFields({
          status: fields.status ?? "draft",
          albumId: result.id,
          title: flow === "multiple" ? "" : String(fields.title ?? ""),
          trackNumber: "1",
          fullAudio: flow === "full-ep" ? "true" : "false",
          description: "",
        });
        await refresh();
        setMessage(
          flow === "multiple"
            ? "Álbum salvo. Agora selecione os MP3 das músicas; você pode enviar várias faixas de uma vez."
            : flow === "full-ep"
              ? "Lançamento salvo. Agora cadastre o áudio único do EP/LP e preencha a lista de faixas na descrição."
              : "Single salvo. A capa cadastrada será a imagem da música. Agora selecione o MP3 da faixa."
        );
        return;
      }
      setId("");
      setFields({ status: "draft" });
      setPublishFlow(null);
      await refresh();
      setMessage("Cadastro salvo.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!pendingDelete) return;
    setBusy(true);
    setMessage("Excluindo cadastro e mídias...");
    try {
      const response = await fetch("/api/admin/music", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: pendingDelete.kind, id: pendingDelete.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Falha ao excluir.");
      if (id === pendingDelete.id) {
        setId("");
        setFields({ status: "draft" });
      }
      setPendingDelete(null);
      await refresh();
      setMessage(result.failedFiles
        ? `Cadastro excluído. ${result.removedFiles} arquivo(s) removido(s); ${result.failedFiles} arquivo(s) não foi possível remover do Storage.`
        : `Cadastro excluído. ${result.removedFiles} arquivo(s) removido(s) do Storage.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao excluir.");
    } finally {
      setBusy(false);
    }
  }

  const label = (key: string, title: string, type = "text") => (
    <label className="block space-y-1 text-sm"><span>{title}</span><Input type={type} value={fields[key] ?? ""} onChange={event => setFields(current => ({ ...current, [key]: event.target.value }))} /></label>
  );

  const uploadField = (key: string, title: string, accept: string, uploadKind: string, square = false, banner = false) => (
    <div className="block space-y-2 text-sm">
      <span className="block font-medium">{title}</span>
      {square || banner ? (
        <div className="flex flex-wrap items-start gap-4">
          <div className={`relative ${banner ? "aspect-[16/5] w-full max-w-md" : "aspect-square w-40 shrink-0"} overflow-hidden rounded-xl border border-dashed border-border bg-muted`}>
            {fields[key] ? <img src={fields[key]} alt={"Prévia: " + title} className="h-full w-full object-cover" /> : <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center text-muted-foreground"><span className="text-3xl" aria-hidden="true">▧</span><span className="text-xs">{banner ? "Prévia horizontal 16:5" : "Prévia quadrada 1:1"}</span></div>}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <Input type="file" accept={accept} disabled={busy} multiple={uploadKind === "audio" && (publishFlow === "multiple" || publishFlow === null)} onChange={event => { const selected = event.target.files; if (uploadKind === "audio" && publishFlow !== "full-ep" && publishFlow !== "single" && selected && selected.length > 1) { setBatchAlbumId(fields.albumId ?? ""); void selectBatchFiles(selected); } else { setBatchFiles([]); void upload(selected?.[0], uploadKind); } }} />
            <p className="text-xs text-muted-foreground">{banner ? "Proporção recomendada: horizontal 16:5. JPG, PNG ou WebP · até 8 MB." : "Proporção recomendada: 1:1 (quadrada). JPG, PNG ou WebP · até 8 MB."}</p>
            <small className="block break-all text-muted-foreground">{fields[key]}</small>
          </div>
        </div>
      ) : (
        <>
          <span className="block text-xs text-muted-foreground">{fields[key] ? "Arquivo definido" : "Sem arquivo"}</span>
          <Input type="file" accept={accept} multiple={uploadKind === "audio" && !(publishFlow === "full-ep" || publishFlow === "single" || Boolean(id))} disabled={busy} onChange={event => { const selected = event.currentTarget.files; if (uploadKind === "audio" && (publishFlow === "full-ep" || publishFlow === "single" || Boolean(id))) { setAudioFile(selected?.[0] ?? null); setBatchFiles([]); } else if (uploadKind === "audio") { setBatchAlbumId(fields.albumId ?? ""); void selectBatchFiles(selected); } else { void upload(selected?.[0], uploadKind); } }} />
          {uploadKind === "audio" && (publishFlow === "full-ep" || publishFlow === "single" || Boolean(id)) && (
            <div className="space-y-2 rounded-md bg-muted/50 p-3">
              <p className="break-all text-xs text-muted-foreground">{audioFile ? "Selecionado: " + audioFile.name : fields[key] ? "MP3 enviado. Salve o cadastro para concluir." : "Nenhum MP3 enviado."}</p>
              <Button type="button" className="w-full" disabled={busy || !audioFile} onClick={event => { event.preventDefault(); event.stopPropagation(); void upload(audioFile ?? undefined, "audio"); }}>
                {busy ? "Enviando MP3... " + audioUploadProgress + "%" : "Enviar MP3"}
              </Button>
              {(audioUploadStage || audioUploadProgress > 0) && (
                <div className="space-y-1" role="status" aria-live="polite">
                  <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                    <span>{audioUploadStage}</span>
                    {busy && <span>{audioUploadProgress}%</span>}
                  </div>
                  {busy && <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: audioUploadProgress + "%" }} /></div>}
                </div>
              )}
            </div>
          )}
          <small className="block break-all text-muted-foreground">{fields[key]}</small>
        </>
      )}
    </div>
  );

  const filteredArtistAlbums = data.albums.filter(album => {
    const term = artistAlbumSearch.trim().toLocaleLowerCase("pt-BR");
    if (!term) return true;
    const primaryArtist = data.artists.find(artist => artist.id === album.artistId)?.name ?? "";
    return album.title.toLocaleLowerCase("pt-BR").includes(term)
      || primaryArtist.toLocaleLowerCase("pt-BR").includes(term);
  });

  const filteredArtists = data.artists.filter(artist => {
    const term = catalogSearch.trim().toLocaleLowerCase("pt-BR");
    if (!term) return true;
    const genreName = data.genres.find(genre => genre.id === artist.genreId)?.name ?? "";
    const albums = data.albums.filter(album => (album.artistIds ?? [album.artistId]).includes(artist.id));
    return artist.name.toLocaleLowerCase("pt-BR").includes(term)
      || genreName.toLocaleLowerCase("pt-BR").includes(term)
      || albums.some(album => album.title.toLocaleLowerCase("pt-BR").includes(term)
        || data.tracks.some(track => track.albumId === album.id && track.title.toLocaleLowerCase("pt-BR").includes(term)));
  });
  const artistsPerPage = 30;
  const totalArtistPages = Math.max(1, Math.ceil(filteredArtists.length / artistsPerPage));
  const currentArtistPage = Math.min(artistPage, totalArtistPages);
  const visibleArtists = filteredArtists.slice((currentArtistPage - 1) * artistsPerPage, currentArtistPage * artistsPerPage);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="space-y-4" aria-label="Catálogo musical">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Artistas e lançamentos</h2><p className="text-xs text-muted-foreground">Abra cada artista para visualizar os álbuns e suas músicas.</p></div><Button type="button" onClick={() => edit("artist")}>Novo artista</Button></div>
        <Input value={catalogSearch} onChange={event => { setCatalogSearch(event.target.value); setArtistPage(1); }} placeholder="Buscar artista, álbum ou música..." />
        {message && <p role="status" className="rounded-lg border border-border p-3 text-sm">{message}</p>}
        <div className="space-y-3">{visibleArtists.map(artist => {
          const albums = data.albums.filter(album => (album.artistIds ?? [album.artistId]).includes(artist.id));
          const tracksCount = data.tracks.filter(track => albums.some(album => album.id === track.albumId)).length;
          return <details key={artist.id} className="rounded-xl border border-border bg-card p-3">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2"><span><strong>{artist.name}</strong>{data.submissionArtistIds?.includes(artist.id) && <small className="ml-2 rounded-full border border-primary/30 bg-primary/5 px-2 py-0.5 text-[10px] font-medium text-primary">Envio de artista</small>}<small className="ml-2 text-muted-foreground">{albums.length} álbuns · {tracksCount} músicas · {data.tracks.filter(track => albums.some(album => album.id === track.albumId)).reduce((total, track) => total + (track.playCount ?? 0), 0).toLocaleString("pt-BR")} plays</small></span><span className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={event => {event.preventDefault();edit("artist",artist);}}>Editar</Button><Button type="button" size="sm" variant="outline" onClick={event => {event.preventDefault();edit("artist",artist);}}>Associar álbuns</Button><Button type="button" size="sm" variant="outline" onClick={event => {event.preventDefault();setId("");setKind("album");setFields({status:"draft",artistId:artist.id});}}>Novo álbum</Button><Button type="button" size="sm" variant="destructive" onClick={event => {event.preventDefault();event.stopPropagation();askDelete("artist",artist);}}>Excluir artista</Button></span></summary>
            <div className="mt-3 space-y-2 border-l pl-3">{albums.map(album => {
              const tracks = data.tracks.filter(track => track.albumId === album.id).sort((a,b)=>a.trackNumber-b.trackNumber);
              return <details key={album.id} className="rounded-lg border border-border/70 p-3"><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2"><span className="min-w-0"><strong className="text-sm">{album.title}</strong>{data.submissionAlbumIds?.includes(album.id) && <small className="ml-2 rounded-full border border-primary/30 bg-primary/5 px-2 py-0.5 text-[10px] font-medium text-primary">Envio de artista</small>}<small className="ml-2 text-muted-foreground">{tracks.length} músicas · {tracks.reduce((total, track) => total + (track.playCount ?? 0), 0).toLocaleString("pt-BR")} plays · {statusLabels[album.status]}</small></span><span className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-1.5 whitespace-nowrap text-xs" onClick={event => event.stopPropagation()}><input type="checkbox" checked={Boolean(album.weeklyHighlightOrder)} disabled={Boolean(selectionBusy)} onChange={event => void updateSelection("weeklyHighlight", album.id, event.target.checked)} />Destaque da Semana</label><Button type="button" size="sm" variant="outline" onClick={event=>{event.preventDefault();edit("album",album);}}>Editar álbum</Button><Button type="button" size="sm" variant="destructive" onClick={event=>{event.preventDefault();event.stopPropagation();askDelete("album",album);}}>Excluir álbum</Button><Button type="button" size="sm" variant="outline" onClick={event => {
                  event.preventDefault();
                  setId("");
                  setKind("track");
                  setFields({ status: "published", albumId: album.id, trackNumber: String(Math.max(0, ...tracks.map(track => track.trackNumber)) + 1) });
                  setBatchAlbumId(album.id);
                  setBatchFiles([]);
                  setBatchProgress({ current: 0, total: 0, percent: 0, label: "" });
                  setMessage(`Selecione um ou vários arquivos MP3 para o álbum "${album.title}".`);
                }}>Adicionar músicas</Button></span></summary>
                <div className="mt-2 space-y-1">{tracks.map(track=><div key={track.id} className="flex items-center justify-between gap-2 rounded bg-muted/40 px-2 py-1.5 text-sm"><span className="min-w-0 truncate">{String(track.trackNumber).padStart(2,"0")}. {track.title}</span><span className="flex shrink-0 flex-wrap items-center gap-1"><small className="text-muted-foreground">{(track.playCount ?? 0).toLocaleString("pt-BR")} reproduções · {track.durationSeconds?formatDuration(track.durationSeconds):"Duração indisponível"}</small><label className="ml-1 flex items-center gap-1.5 whitespace-nowrap text-xs" onClick={event => event.stopPropagation()}><input type="checkbox" checked={Boolean(track.isStartingTrack)} disabled={Boolean(selectionBusy)} onChange={event => void updateSelection("startingTrack", track.id, event.target.checked)} />Música para começar</label><Button type="button" size="sm" variant="ghost" onClick={()=>edit("track",track)}>Editar</Button><Button type="button" size="sm" variant="destructive" onClick={()=>askDelete("track",track)}>Excluir</Button></span></div>)}</div>
              </details>;
            })}{!albums.length&&<p className="text-xs text-muted-foreground">Este artista ainda não possui álbuns.</p>}</div>
          </details>;
        })}{!filteredArtists.length&&<p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhum artista ou álbum encontrado.</p>}</div>
        {totalArtistPages > 1 && <nav className="flex items-center justify-center gap-3 pt-2" aria-label="Paginação de artistas">
          <Button type="button" size="sm" variant="outline" aria-label="Página anterior" disabled={currentArtistPage <= 1} onClick={() => setArtistPage(currentArtistPage - 1)}>←</Button>
          <span className="text-sm text-muted-foreground">{currentArtistPage} / {totalArtistPages}</span>
          <Button type="button" size="sm" variant="outline" aria-label="Próxima página" disabled={currentArtistPage >= totalArtistPages} onClick={() => setArtistPage(currentArtistPage + 1)}>→</Button>
        </nav>}
        {pendingDelete && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setPendingDelete(null);}}><section role="dialog" aria-modal="true" aria-labelledby="music-delete-title" className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-background p-5 shadow-2xl"><div><h2 id="music-delete-title" className="text-lg font-semibold">Excluir definitivamente “{pendingDelete.label}”?</h2><p className="mt-2 text-sm text-muted-foreground">{pendingDelete.impact}</p><p className="mt-2 text-xs text-muted-foreground">O cadastro e seus registros dependentes serão removidos, incluindo mídias Kivai vinculadas. O histórico do envio relacionado também será removido.</p></div><div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={()=>setPendingDelete(null)}>Cancelar</Button><Button type="button" variant="destructive" disabled={busy} onClick={()=>void remove()}>{busy?"Excluindo...":"Confirmar exclusão"}</Button></div></section></div>}
      </section>

      <div className="space-y-4">
      <form onSubmit={save} className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
        {!id && !publishFlow && <section className="space-y-3">
          <div><h2 className="font-semibold">Como deseja publicar?</h2><p className="mt-1 text-xs text-muted-foreground">Escolha o formato. O painel abrirá as etapas necessárias usando o cadastro musical já existente.</p></div>
          <div className="grid gap-2">
            <button type="button" className="rounded-lg border border-border p-3 text-left transition-colors hover:border-primary hover:bg-primary/5" onClick={() => { setPublishFlow("multiple"); setKind("album"); setId(""); setFields({ status: "draft", releaseType: "ep", weeklyHighlight: "false" }); setBatchFiles([]); }}>
              <strong className="block text-sm">Álbum com várias músicas</strong><span className="mt-1 block text-xs text-muted-foreground">Cadastre o lançamento e depois envie vários MP3s. A numeração das faixas é automática.</span>
            </button>
            <button type="button" className="rounded-lg border border-border p-3 text-left transition-colors hover:border-primary hover:bg-primary/5" onClick={() => { setPublishFlow("full-ep"); setKind("album"); setId(""); setFields({ status: "draft", releaseType: "ep", weeklyHighlight: "false" }); setBatchFiles([]); }}>
              <strong className="block text-sm">EP/LP em um único áudio</strong><span className="mt-1 block text-xs text-muted-foreground">Cadastre o lançamento, envie um único MP3 e mantenha a opção de áudio completo e a lista de faixas.</span>
            </button>
            <button type="button" className="rounded-lg border border-border p-3 text-left transition-colors hover:border-primary hover:bg-primary/5" onClick={() => { setPublishFlow("single"); setKind("album"); setId(""); setFields({ status: "draft", releaseType: "music", weeklyHighlight: "false" }); setBatchFiles([]); }}>
              <strong className="block text-sm">Música avulsa (Single)</strong><span className="mt-1 block text-xs text-muted-foreground">Cadastre uma música independente com imagem própria e um único MP3.</span>
            </button>
          </div>
        </section>}
        {publishFlow && !id && <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/60 p-3">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Fluxo selecionado</p><p className="text-sm font-medium">{publishFlow === "multiple" ? "Álbum com várias músicas" : publishFlow === "full-ep" ? "EP/LP em um único áudio" : "Música avulsa (Single)"}</p><p className="mt-1 text-xs text-muted-foreground">{kind === "album" ? "Etapa 1 de 2 · Dados do lançamento" : "Etapa 2 de 2 · Arquivo e dados da faixa"}</p></div>
          <button type="button" className="text-xs font-medium text-primary underline underline-offset-4" onClick={() => { setPublishFlow(null); setId(""); setKind("artist"); setFields({ status: "draft" }); setBatchFiles([]); }}>Trocar fluxo</button>
        </div>}
        <h2 className="font-semibold">{id ? "Editar" : publishFlow ? (kind === "album" ? "Dados do lançamento" : "Dados da faixa") : "Novo"} {publishFlow ? "" : kindLabels[kind]}</h2>
        {kind === "artist" ? <>{label("name", "Nome")}{label("slug", "Slug")}<label className="block space-y-1 text-sm">Estilo musical<select className="h-10 w-full rounded-md border border-input bg-background px-3" value={fields.genreId ?? ""} onChange={event => setFields(current => ({ ...current, genreId: event.target.value }))}><option value="">Sem estilo definido</option>{data.genres.map(genre => <option key={genre.id} value={genre.id}>{genre.name}</option>)}</select></label>{label("bio", "Biografia")}{label("contactWhatsapp", "WhatsApp para contratação")}{label("contactMessage", "Mensagem inicial para WhatsApp")}{uploadField("photoUrl", "Foto principal do artista", "image/jpeg,image/png,image/webp", "photo", true)}
          {id ? <fieldset className="space-y-2 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-medium">Álbuns associados</legend>
            <p className="text-xs text-muted-foreground">Marque os álbuns dos quais este artista também participa. Os álbuns em que ele é o artista principal ficam selecionados automaticamente.</p>
            <Input value={artistAlbumSearch} onChange={event => setArtistAlbumSearch(event.target.value)} placeholder="Buscar álbum ou artista principal..." aria-label="Buscar álbuns para associar ao artista" />
            <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border border-border/70 p-2">
              {filteredArtistAlbums.map(album => {
                const primary = album.artistId === id;
                const selectedIds = (fields.albumIds ?? "").split(",").filter(Boolean);
                const selected = primary || selectedIds.includes(album.id);
                const primaryName = data.artists.find(artist => artist.id === album.artistId)?.name ?? "Artista não identificado";
                return <label key={album.id} className="flex min-w-0 items-start gap-2 rounded-md p-2 text-sm hover:bg-muted/50">
                  <input type="checkbox" className="mt-1 shrink-0" checked={selected} disabled={primary} onChange={event => setFields(current => {
                    const currentIds = (current.albumIds ?? "").split(",").filter(Boolean);
                    const nextIds = event.target.checked ? [...new Set([...currentIds, album.id])] : currentIds.filter(value => value !== album.id);
                    return { ...current, albumIds: nextIds.join(",") };
                  })} />
                  <span className="min-w-0">
                    <span className="block font-medium">{album.title}</span>
                    <span className="block text-xs text-muted-foreground">{primaryName}{primary ? " · Artista principal" : ""}</span>
                  </span>
                </label>;
              })}
              {!filteredArtistAlbums.length && <p className="py-4 text-center text-xs text-muted-foreground">Nenhum álbum encontrado.</p>}
            </div>
            <p className="text-xs text-muted-foreground">As associações existentes são preservadas. Você pode desmarcar somente os álbuns em que este artista participa como convidado.</p>
          </fieldset> : <p className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">Salve o cadastro do artista primeiro. Depois, edite-o para associar álbuns existentes.</p>}
          {id ? <MusicArticleAssociation kind="artist" musicId={id} /> : null}
        </> : null}
        {kind === "album" ? <>
          <label className="block space-y-1 text-sm">Artista principal<select className="h-10 w-full rounded-md border border-input bg-background px-3" value={fields.artistId ?? ""} onChange={event => setFields(current => ({ ...current, artistId: event.target.value }))}><option value="">Selecione...</option>{data.artists.map(artist => <option key={artist.id} value={artist.id}>{artist.name}</option>)}</select></label>
          {label("title", "Título")}{label("slug", "Slug")}<label className="block space-y-1 text-sm">Tipo de lançamento<select className="h-10 w-full rounded-md border border-input bg-background px-3" value={fields.releaseType ?? "music"} onChange={event => setFields(current => ({ ...current, releaseType: event.target.value }))}><option value="ep">EP</option><option value="music">Música</option></select><span className="text-xs text-muted-foreground">Essa classificação aparece nos cards e no detalhe das faixas deste lançamento.</span></label>{label("description", "Descrição")}{label("releaseDate", "Data de lançamento", "date")}{uploadField("coverUrl", "Capa do álbum", "image/jpeg,image/png,image/webp", "cover", true)}
          {id ? <fieldset className="space-y-3 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-medium">Faixas deste álbum</legend>
            <p className="text-xs text-muted-foreground">Ouça o áudio atual e substitua somente o MP3 da faixa desejada. A atualização é aplicada imediatamente, sem alterar título, posição, cadastro ou histórico de reproduções.</p>
            <div className="space-y-3">
              {data.tracks.filter(track => track.albumId === id).sort((a, b) => a.trackNumber - b.trackNumber).map(track => (
                <div key={track.id} className="space-y-2 rounded-md bg-muted/40 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{String(track.trackNumber).padStart(2, "0")}. {track.title}</p>
                      <p className="text-xs text-muted-foreground">{track.durationSeconds ? formatDuration(track.durationSeconds) : "Duração indisponível"} · {(track.playCount ?? 0).toLocaleString("pt-BR")} reproduções{track.fullAudio ? " · Áudio de EP/LP completo" : ""}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{statusLabels[track.status]}</span>
                  </div>
                  {track.audioUrl ? <audio controls preload="none" src={track.audioUrl} className="w-full" aria-label={`Ouvir áudio atual de ${track.title}`} /> : <p className="text-xs text-muted-foreground">Esta faixa ainda não possui arquivo de áudio.</p>}
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Selecionar novo MP3 para substituir esta faixa</span>
                    <input
                      type="file"
                      accept=".mp3,audio/mpeg"
                      disabled={busy}
                      className="block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
                      onChange={event => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = "";
                        if (file) void replaceAlbumTrackAudio(track, file);
                      }}
                    />
                  </label>
                </div>
              ))}
              {!data.tracks.some(track => track.albumId === id) && <p className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">Este álbum ainda não possui faixas cadastradas. Use “Adicionar músicas” na listagem do catálogo.</p>}
            </div>
          </fieldset> : null}
          {id ? <MusicArticleAssociation kind="album" musicId={id} /> : null}
        </> : null}
        {kind === "track" ? <>
          <label className="block space-y-1 text-sm">Álbum<select className="h-10 w-full rounded-md border border-input bg-background px-3" value={fields.albumId ?? ""} onChange={event => setFields(current => ({ ...current, albumId: event.target.value }))}><option value="">Selecione...</option>{data.albums.map(album => <option key={album.id} value={album.id}>{data.artists.find(artist => artist.id === album.artistId)?.name ?? "Artista"} · {album.title}</option>)}</select></label>
          {label("title", "Título da faixa")}{label("slug", "URL personalizada (slug)")}<p className="text-xs text-muted-foreground">Gerado automaticamente pelo título. Pode ser personalizado; o sistema evita URLs duplicadas dentro do álbum.</p><p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">Para manter as reproduções, edite esta faixa e substitua o MP3 no mesmo cadastro. Se excluir e recriar, o histórico será restaurado quando artista, álbum e título coincidirem. O histórico de uma faixa excluída antes desta proteção não pode ser recuperado.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fields.fullAudio === "true"} onChange={event => setFields(current => ({ ...current, fullAudio: String(event.target.checked) }))} />Este áudio contém um EP/LP completo</label>{fields.fullAudio === "true" && <label className="block space-y-1 text-sm"><span>Descrição do áudio completo</span><textarea rows={8} maxLength={8000} value={fields.description ?? ""} onChange={event => setFields(current => ({ ...current, description: event.target.value }))} placeholder={"EP/LP: nome do lançamento\nArtista: nome do artista\n\nFAIXAS:\n01. Nome da música\n02. Nome da música\n\nCréditos e outras informações..."} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label>}<p className="text-xs text-muted-foreground">A duração é identificada automaticamente pelo MP3.</p>{uploadField("audioUrl", "Arquivo(s) MP3 · até 100 MB por arquivo", "audio/mpeg,.mp3", "audio")}<p className="text-xs text-muted-foreground">{publishFlow === "multiple" || publishFlow === null ? "Você pode selecionar um ou vários arquivos MP3 de uma só vez. Os títulos são preenchidos pelos nomes dos arquivos e a numeração continua automaticamente." : "Neste fluxo, selecione somente um arquivo MP3. A duração será identificada automaticamente."}</p>{batchFiles.length > 0 && <div className="space-y-3 rounded-lg border border-border p-3"><p className="text-sm font-medium">{batchFiles.length} arquivo(s) selecionado(s) para este álbum</p><div className="max-h-48 space-y-2 overflow-auto">{batchFiles.map((item,index)=><div key={item.file.name+index} className="grid grid-cols-[1fr_auto] items-center gap-2"><Input aria-label={`Título da faixa ${index+1}`} value={item.title} onChange={event=>setBatchFiles(current=>current.map((entry,i)=>i===index?{...entry,title:event.target.value}:entry))}/><small className="text-muted-foreground">{item.duration?formatDuration(item.duration):"Duração não lida"}</small></div>)}</div>{batchProgress.total>0&&<div className="space-y-1"><div className="flex justify-between text-xs"><span>{batchProgress.label||"Processamento"}</span><span>{batchProgress.current}/{batchProgress.total} · {batchProgress.percent}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{width:`${batchProgress.percent}%`}}/></div></div>}<Button type="button" className="w-full" disabled={busy||!fields.albumId||!batchFiles.length} onClick={()=>void uploadBatch()}>{busy?"Enviando músicas...":`Enviar ${batchFiles.length} música(s)`}</Button></div>}
        </> : null}
        {kind === "track" && publishFlow && batchAlbumId ? <MusicArticleAssociation kind="album" musicId={batchAlbumId} /> : null}
        <label className="block space-y-1 text-sm">Publicação<select className="h-10 w-full rounded-md border border-input bg-background px-3" value={fields.status ?? "draft"} onChange={event => setFields(current => ({ ...current, status: event.target.value }))}><option value="draft">Rascunho</option><option value="published">Publicado</option><option value="archived">Arquivado</option></select></label>
        {kind !== "track" && <><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fields.indexable === "true"} onChange={event => setFields(current => ({ ...current, indexable: String(event.target.checked) }))} />Indexável</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fields.includeInSitemap === "true"} onChange={event => setFields(current => ({ ...current, includeInSitemap: String(event.target.checked) }))} />Incluir no sitemap</label></>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Salvando..." : "Salvar"}</Button>
      </form>
      </div>
    </div>
  );
}

