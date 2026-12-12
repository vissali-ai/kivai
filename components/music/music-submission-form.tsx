"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileAudio, ImagePlus, Music2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getStoredSession } from "@/lib/user-auth";
import type { MusicGenre } from "@/lib/music/types";
import { optimizeImageUpload } from "@/lib/image-upload/optimize-image";
import { MUSIC_SUBMISSION_MAX_IMAGE_SIZE, MUSIC_SUBMISSION_MAX_TOTAL_SIZE, MUSIC_SUBMISSION_MAX_TRACKS, MUSIC_SUBMISSION_MAX_TRACK_SIZE, MUSIC_SUBMISSION_TERMS_VERSION } from "@/lib/music/submission-constants";

type SelectedFile = File | null;

function formatSize(bytes: number) {
  if (bytes <= 0) return "0 MB";
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " MB"
    : Math.max(1, Math.round(bytes / 1024)) + " KB";
}
function uploadFile(url: string, file: File, contentType: string, onProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.timeout = 5 * 60 * 1000;
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      const detail = xhr.responseText?.replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim().slice(0, 180);
      reject(new Error(
        "O armazenamento recusou o arquivo (HTTP " + xhr.status + ")." +
        (detail ? " Detalhe: " + detail : " Tente novamente ou envie o link da música.")
      ));
    };
    xhr.onerror = () => reject(new Error(
      "O navegador não conseguiu estabelecer conexão com o armazenamento de músicas. " +
      "Atualize a página e tente novamente. Se persistir, envie o link da música."
    ));
    xhr.ontimeout = () => reject(new Error("O envio demorou mais que o esperado e foi interrompido. Tente novamente com uma conexão estável."));
    xhr.onabort = () => reject(new Error("O envio do arquivo foi interrompido. Tente novamente."));
    xhr.send(file);
  });
}

export function MusicSubmissionForm({ isStreamingHost = false }: { isStreamingHost?: boolean }) {
  const [loggedIn, setLoggedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [artistName, setArtistName] = useState("");
  const [bio, setBio] = useState("");
  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [genreId, setGenreId] = useState("");
  const [genresLoading, setGenresLoading] = useState(true);
  const [tracks, setTracks] = useState<File[]>([]);
  const [sourceLink, setSourceLink] = useState("");
  const [artistPhoto, setArtistPhoto] = useState<SelectedFile>(null);
  const [albumCover, setAlbumCover] = useState<SelectedFile>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/music/genres", { cache: "no-store" })
      .then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Não foi possível carregar os gêneros musicais."); if (active) setGenres(result.genres ?? []); })
      .catch(() => { if (active) setError("Não foi possível carregar os gêneros musicais. Atualize a página e tente novamente."); })
      .finally(() => { if (active) setGenresLoading(false); });
    Promise.resolve().then(() => {
      if (!active) return;
      setLoggedIn(Boolean(getStoredSession()?.access_token));
      setAuthReady(true);
    });
    return () => { active = false; };
  }, []);

  const totalSize = tracks.reduce((sum, file) => sum + file.size, 0) +
    (artistPhoto?.size ?? 0) + (albumCover?.size ?? 0);

  function chooseTracks(files: FileList | null) {
    if (!files) return;
    setError("");
    const selected = Array.from(files);
    if (selected.length) setSourceLink("");
    if (selected.some(file => !file.name.toLowerCase().endsWith(".mp3") || file.size > MUSIC_SUBMISSION_MAX_TRACK_SIZE)) {
      setError("Selecione arquivos MP3 de até 100 MB cada.");
      return;
    }
    const merged = [...tracks, ...selected];
    if (merged.length > MUSIC_SUBMISSION_MAX_TRACKS) {
      setError("O limite é de 20 músicas por envio.");
      return;
    }
    const size = merged.reduce((sum, file) => sum + file.size, 0) + (artistPhoto?.size ?? 0) + (albumCover?.size ?? 0);
    if (size > MUSIC_SUBMISSION_MAX_TOTAL_SIZE) {
      setError("O envio não pode ultrapassar 500 MB.");
      return;
    }
    setTracks(merged);
  }

  async function chooseImage(file: File | undefined, kind: "artist" | "cover") {
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MUSIC_SUBMISSION_MAX_IMAGE_SIZE) {
      setError("Use JPG, PNG ou WebP de até 8 MB.");
      return;
    }
    try {
      const optimized = await optimizeImageUpload(file);
      const uploadFile = optimized.file;
      const nextSize = tracks.reduce((sum, item) => sum + item.size, 0) +
        (kind === "artist" ? uploadFile.size : artistPhoto?.size ?? 0) +
        (kind === "cover" ? uploadFile.size : albumCover?.size ?? 0);
      if (nextSize > MUSIC_SUBMISSION_MAX_TOTAL_SIZE) {
        setError("O envio não pode ultrapassar 500 MB.");
        return;
      }
      if (kind === "artist") setArtistPhoto(uploadFile);
      else setAlbumCover(uploadFile);
      if (optimized.optimized) setError(`Imagem otimizada: ${Math.round((1 - uploadFile.size / optimized.originalSize) * 100)}% menor.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível processar a imagem.");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(false);
    if (artistName.trim().length < 2) { setError("Informe o nome do artista ou da banda."); return; }
    if (!genreId) { setError("Selecione o gênero musical do artista."); return; }
    const normalizedLink = sourceLink.trim();
    if (!tracks.length && !normalizedLink) { setError("Adicione uma música em MP3 ou informe um link."); return; }
    if (tracks.length && normalizedLink) { setError("Escolha apenas uma opção: arquivo MP3 ou link."); return; }
    if (normalizedLink) {
      try {
        const parsed = new URL(normalizedLink);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      } catch { setError("Informe um link válido começando com https:// ou http://."); return; }
    }
    if (!acceptedTerms) { setError("Aceite os termos para continuar."); return; }
    const session = getStoredSession();
    if (!session?.access_token) { setLoggedIn(false); setError("Entre na sua conta para enviar músicas."); return; }

    setBusy(true);
    let submissionId = "";
    try {
      const files = [
        ...(artistPhoto ? [{ kind: "artistPhoto", file: artistPhoto }] : []),
        ...(albumCover ? [{ kind: "albumCover", file: albumCover }] : []),
        ...tracks.map(file => ({ kind: "track", file })),
      ];
      const response = await fetch("/api/music/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({
          artistName,
          bio,
          genreId,
          artistPhoto: artistPhoto ? { fileName: artistPhoto.name, size: artistPhoto.size, contentType: artistPhoto.type } : null,
          albumCover: albumCover ? { fileName: albumCover.name, size: albumCover.size, contentType: albumCover.type } : null,
          tracks: tracks.map(file => ({ fileName: file.name, size: file.size, contentType: file.type || "audio/mpeg" })),
          sourceLink: normalizedLink || null,
          termsAccepted: true,
          termsVersion: MUSIC_SUBMISSION_TERMS_VERSION,
        }),
      });
      const prepared = await response.json();
      if (!response.ok) throw new Error(prepared.error ?? "Não foi possível iniciar o envio.");
      submissionId = String(prepared.submissionId ?? "");
      const uploads = Array.isArray(prepared.uploads) ? prepared.uploads as Array<{ uploadUrl: string; key: string }> : [];
      if (!submissionId || uploads.length !== files.length) throw new Error("Não foi possível preparar todos os arquivos.");

      for (let index = 0; index < uploads.length; index += 1) {
        const item = files[index];
        const contentType = item.kind === "track" ? "audio/mpeg" : item.file.type;
        setProgress("Enviando " + (index + 1) + " de " + uploads.length);
        await uploadFile(uploads[index].uploadUrl, item.file, contentType, percent => {
          setProgress("Enviando " + (index + 1) + " de " + uploads.length + " · " + percent + "%");
        });
      }

      setProgress("Finalizando envio");
      const completed = await fetch("/api/music/submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ submissionId }),
      });
      const result = await completed.json();
      if (!completed.ok) throw new Error(result.error ?? "Não foi possível finalizar o envio.");
      setSuccess(true);
      setArtistName("");
      setBio("");
      setGenreId("");
      setTracks([]);
      setSourceLink("");
      setArtistPhoto(null);
      setAlbumCover(null);
      setAcceptedTerms(false);
    } catch (cause) {
      if (submissionId) {
        await fetch("/api/music/submissions", {
          method: "DELETE",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + (session.access_token ?? "") },
          body: JSON.stringify({ submissionId }),
        }).catch(() => undefined);
      }
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar as músicas.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  if (!authReady) return <div className="h-32 animate-pulse rounded-2xl bg-muted/40" />;
  if (!loggedIn) {
    return <div className="rounded-2xl border border-border bg-card p-6 text-center">
      <p className="font-medium">Entre na sua conta para enviar músicas.</p>
      <Button asChild className="mt-4">
        <Link href="/conta/login?next=%2Fdivulgue-sua-musica">Entrar</Link>
      </Button>
    </div>;
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {isStreamingHost ? (
        <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4 text-sm leading-6 text-muted-foreground">
          <p className="font-semibold text-foreground">Conte sua história para quem vai ouvir sua música.</p>
          <p className="mt-1">Preencha a biografia com a trajetória do artista ou da banda. Ela ficará disponível no perfil público e ajuda os ouvintes a conhecerem melhor seu trabalho. No Streaming Kivai, todos também podem usar gratuitamente o Guia de Música e Cultura para pesquisar sobre o artista que está tocando, descobrir sua história e explorar sua carreira sem sair da plataforma.</p>
        </div>
      ) : null}
      <div className="space-y-2">
        <label htmlFor="artist-name" className="text-sm font-medium">Artista ou banda *</label>
        <Input id="artist-name" value={artistName} onChange={event => setArtistName(event.target.value)} maxLength={120} required placeholder="Nome artístico ou da banda" />
      </div>

      <div className="space-y-2">
        <label htmlFor="music-genre" className="text-sm font-medium">Gênero musical *</label>
        <select id="music-genre" value={genreId} onChange={event => setGenreId(event.target.value)} required disabled={genresLoading || genres.length === 0 || busy} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="">{genresLoading ? "Carregando gêneros..." : genres.length ? "Selecione o gênero musical" : "Nenhum gênero disponível"}</option>
          {genres.map(genre => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">Escolha o estilo que melhor representa o artista ou banda.</p>
      </div>

      <div className="space-y-2">
        <label htmlFor="artist-bio" className="text-sm font-medium">Biografia <span className="font-normal text-muted-foreground">· opcional</span></label>
        <textarea id="artist-bio" value={bio} onChange={event => setBio(event.target.value)} maxLength={12000} rows={3} placeholder="Conte a história, trajetória, influências e momentos importantes do artista ou banda" className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="artist-photo" className="text-sm font-medium">Foto do artista <span className="font-normal text-muted-foreground">· opcional</span></label>
          <label htmlFor="artist-photo" className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center transition hover:border-primary/50">
            <ImagePlus className="size-5 text-muted-foreground" />
            <span className="max-w-full truncate text-xs text-muted-foreground">{artistPhoto?.name ?? "Adicionar imagem"}</span>
          </label>
          <input id="artist-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => chooseImage(event.target.files?.[0], "artist")} />
        </div>
        <div className="space-y-2">
          <label htmlFor="album-cover" className="text-sm font-medium">Capa do lançamento <span className="font-normal text-muted-foreground">· opcional</span></label>
          <label htmlFor="album-cover" className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center transition hover:border-primary/50">
            <ImagePlus className="size-5 text-muted-foreground" />
            <span className="max-w-full truncate text-xs text-muted-foreground">{albumCover?.name ?? "Adicionar capa"}</span>
          </label>
          <input id="album-cover" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => chooseImage(event.target.files?.[0], "cover")} />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="music-files" className="text-sm font-medium">Músicas em MP3 <span className="font-normal text-muted-foreground">· opcional se informar um link</span></label>
          <span className="text-xs text-muted-foreground">{tracks.length}/20</span>
        </div>
        <label htmlFor="music-files" className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/[0.035] p-5 text-center transition hover:bg-primary/[0.07]">
          <UploadCloud className="size-6 text-primary" />
          <span className="text-sm font-medium">Adicionar músicas</span>
          <span className="text-xs text-muted-foreground">Selecione uma ou várias faixas</span>
        </label>
        <input id="music-files" type="file" accept=".mp3,audio/mpeg,audio/mp3" multiple className="sr-only" onChange={event => chooseTracks(event.target.files)} />
        {tracks.length > 0 && <div className="divide-y divide-border rounded-xl border border-border">
          {tracks.map((file, index) => (
            <div key={file.name + "-" + file.size + "-" + index} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
              <FileAudio className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{file.name}</p>
                <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
              </div>
              <button type="button" aria-label={"Remover " + file.name} onClick={() => setTracks(current => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>}
      </div>

      <div className="space-y-2">
        <label htmlFor="music-source-link" className="text-sm font-medium">Ou informe o link da música</label>
        <Input id="music-source-link" type="url" value={sourceLink} onChange={event => { setSourceLink(event.target.value); if (event.target.value.trim()) setTracks([]); }} maxLength={2048} placeholder="Cole aqui o link da música" disabled={tracks.length > 0} />
        <p className="text-xs text-muted-foreground">Se preferir, você pode enviar um link em vez de anexar o arquivo.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{tracks.length} músicas · {formatSize(totalSize)}</span>
        <span>Até 100 MB por música</span>
      </div>

      <label className="flex items-start gap-2.5 text-xs leading-5 text-muted-foreground">
        <input type="checkbox" checked={acceptedTerms} onChange={event => setAcceptedTerms(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
        <span>Declaro que tenho autorização para enviar as músicas e materiais e aceito os <Link href="/termos-de-distribuicao" target="_blank" className="font-medium text-primary underline underline-offset-2">termos de distribuição</Link>.</span>
      </label>

      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
      {success && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-3 text-sm text-emerald-700">Envio recebido. Suas músicas estão aguardando aprovação.</div>}
      {busy && <p className="text-xs text-muted-foreground">{progress}</p>}
      <Button type="submit" className="h-12 w-full" disabled={busy || genresLoading || !genres.length || !genreId || (!tracks.length && !sourceLink.trim()) || !acceptedTerms}>
        <Music2 className="size-4" /> {busy ? "Enviando..." : "Enviar para aprovação"}
      </Button>
    </form>
  );
}
