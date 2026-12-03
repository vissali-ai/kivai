"use client";

import { useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { Download, FileAudio, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToolPageShell } from "@/components/tools/tool-page-shell";
import { ToolProcessingStatus, type ToolStatus } from "@/components/tools/tool-processing-status";
import { ToolUploadArea } from "@/components/tools/tool-upload-area";
import { downloadBlob } from "@/lib/image-tools/canvas";
import { formatFileSize } from "@/lib/tool-files";

const MAX_AUDIO_SIZE = 150 * 1024 * 1024;
const AI_UPLOAD_CHUNK_SIZE = 8 * 1024 * 1024;
const MIN_SEGMENT_SECONDS = 30;
const SUPPORTED_EXTENSIONS = new Set(["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus", "webm"]);

type TimeRange = { start: number; end: number };
type TrackMetadata = { title: string; artist: string; album: string };
type AudioPart = TimeRange & TrackMetadata & { blob: Blob; url: string };

function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds)) return "--:--";
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const rest = wholeSeconds % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}` : `${minutes}:${String(rest).padStart(2, "0")}`;
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "").normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 100) || "audio";
}

function rmsDecibels(buffer: AudioBuffer) {
  let sum = 0;
  let count = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < samples.length; index++) {
      sum += samples[index] * samples[index];
      count++;
    }
  }
  const rms = count ? Math.sqrt(sum / count) : 0;
  return rms > 0 ? 20 * Math.log10(rms) : -100;
}

function findSegments(silence: TimeRange[], duration: number, minSilence: number) {
  const pauses = silence.filter((item) => item.end - item.start >= minSilence);
  let usablePauses = [...pauses];

  // Pausas muito próximas podem criar fragmentos que não são músicas. Remova o
  // corte anterior até que cada faixa sugerida tenha duração suficiente.
  while (usablePauses.length) {
    let cursor = 0;
    let shortSegmentIndex = -1;
    for (let index = 0; index <= usablePauses.length; index++) {
      const end = index < usablePauses.length ? usablePauses[index].start : duration;
      if (end - cursor < MIN_SEGMENT_SECONDS) {
        shortSegmentIndex = index;
        break;
      }
      if (index < usablePauses.length) cursor = usablePauses[index].end;
    }
    if (shortSegmentIndex < 0) break;
    usablePauses.splice(Math.max(0, shortSegmentIndex - 1), 1);
  }

  const segments: TimeRange[] = [];
  let cursor = 0;
  for (const pause of usablePauses) {
    if (pause.start > cursor) segments.push({ start: cursor, end: pause.start });
    cursor = pause.end;
  }
  if (duration > cursor) segments.push({ start: cursor, end: duration });
  return segments.length ? segments : [{ start: 0, end: duration }];
}

function triggerDownload(blob: Blob, filename: string) {
  downloadBlob(blob, filename);
}

function safeFilename(value: string) {
  return value.normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/[. ]+$/g, "").trim().slice(0, 120) || "faixa";
}

function suggestedFilename(track: TrackMetadata, index: number) {
  const number = String(index + 1).padStart(2, "0");
  const enteredTitle = track.title.trim() || `Faixa ${number}`;
  const title = enteredTitle.replace(new RegExp(`^${number}\\s*[-_.]\\s*`), "").trim() || `Faixa ${number}`;
  const artist = track.artist.trim();
  return `${number} - ${safeFilename(artist ? `${title} - ${artist}` : title)}.mp3`;
}

export default function SeparateAudioBySilenceClient() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [thresholdDb, setThresholdDb] = useState(-42);
  const [minimumSilence, setMinimumSilence] = useState(2.0);
  const [recordingPreset, setRecordingPreset] = useState("live");
  const [preserveFullAudio, setPreserveFullAudio] = useState(false);
  const [status, setStatus] = useState<ToolStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("Analisando o áudio...");
  const [error, setError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgressLabel, setAiProgressLabel] = useState("");
  const [aiWarning, setAiWarning] = useState("");
  const [parts, setParts] = useState<AudioPart[]>([]);
  const [zipBusy, setZipBusy] = useState(false);
  const sourceUrlRef = useRef("");
  const partUrlsRef = useRef<string[]>([]);

  useEffect(() => () => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    partUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function clearParts() {
    partUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    partUrlsRef.current = [];
    setParts([]);
  }

  function chooseFile(next?: File) {
    if (!next) return;
    const extension = next.name.split(".").pop()?.toLowerCase() ?? "";
    if (!next.type.startsWith("audio/") && !SUPPORTED_EXTENSIONS.has(extension)) {
      setError("Selecione um arquivo de áudio em um formato compatível.");
      return;
    }
    if (next.size > MAX_AUDIO_SIZE) {
      setError("O limite para processamento local é de 150 MB por arquivo.");
      return;
    }
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    const url = URL.createObjectURL(next);
    sourceUrlRef.current = url;
    setSourceUrl(url);
    setFile(next);
    clearParts();
    setStatus("ready");
    setProgress(0);
    setError("");
    setAiWarning("");
  }

  async function detectSilence(targetFile: File) {
    const { Input, ALL_FORMATS, BlobSource, AudioSampleSink } = await import("mediabunny");
    const input = new Input({ source: new BlobSource(targetFile), formats: ALL_FORMATS });
    try {
      const track = await input.getPrimaryAudioTrack();
      if (!track) throw new Error("Não foi encontrada uma faixa de áudio neste arquivo.");
      if (!(await track.canDecode())) throw new Error("Este navegador não oferece suporte para decodificar o áudio selecionado.");

      const duration = await input.computeDuration([track]);
      if (!Number.isFinite(duration) || duration <= 0) throw new Error("Não foi possível identificar a duração do áudio.");
      if (duration > 4 * 60 * 60) throw new Error("O limite de duração para esta ferramenta é de 4 horas.");

      const sink = new AudioSampleSink(track);
      const silence: TimeRange[] = [];
      let activeSilence: TimeRange | null = null;
      let lastProgress = -1;

      for await (const sample of sink.samples()) {
        const start = Math.max(0, sample.timestamp);
        const end = Math.min(duration, sample.timestamp + sample.duration);
        const isSilent = end > start && rmsDecibels(sample.toAudioBuffer()) <= thresholdDb;

        if (isSilent) {
          if (activeSilence && start <= activeSilence.end + 0.08) activeSilence.end = end;
          else {
            if (activeSilence) silence.push(activeSilence);
            activeSilence = { start, end };
          }
        } else if (activeSilence) {
          silence.push(activeSilence);
          activeSilence = null;
        }
        sample.close();

        const nextProgress = Math.min(35, Math.round((Math.max(0, end) / duration) * 35));
        if (nextProgress !== lastProgress) {
          lastProgress = nextProgress;
          setProgress(nextProgress);
        }
      }
      if (activeSilence) silence.push(activeSilence);

      const detectedSegments = findSegments(silence, duration, minimumSilence);
      if (detectedSegments.length > 80) {
        throw new Error("Foram encontrados mais de 80 trechos. Aumente o tempo mínimo da pausa e tente novamente.");
      }
      return { duration, segments: detectedSegments };
    } finally {
      input.dispose();
    }
  }

  async function identifyWithAi(targetFile: File, duration: number, ranges: TimeRange[]) {
    const mimeType = targetFile.type.toLowerCase();
    if (!mimeType.startsWith("audio/")) throw new Error("Não foi possível identificar o formato deste áudio para análise com IA.");

    const startResponse = await fetch("/api/ai/audio-track-upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ size: targetFile.size, mimeType, displayName: targetFile.name }),
      cache: "no-store",
    });
    const startResult = await startResponse.json() as { uploadTicket?: string; error?: string };
    if (!startResponse.ok || !startResult.uploadTicket) {
      throw new Error(startResult.error || "Não foi possível iniciar o envio ao Gemini.");
    }

    let fileToken = "";
    for (let offset = 0; offset < targetFile.size; offset += AI_UPLOAD_CHUNK_SIZE) {
      const end = Math.min(targetFile.size, offset + AI_UPLOAD_CHUNK_SIZE);
      setAiProgressLabel("Enviando áudio ao Gemini... " + Math.round((end / targetFile.size) * 100) + "%");
      setProgress(35 + Math.round((end / targetFile.size) * 10));
      let uploadResponse: Response;
      try {
        // O navegador envia ao próprio Kivai. O servidor encaminha o bloco ao
        // Gemini, evitando bloqueios de CORS e mantendo a sessão fora do cliente.
        uploadResponse = await fetch("/api/ai/audio-track-upload", {
          method: "PUT",
          headers: {
            "Content-Type": "application/octet-stream",
            "X-Kivai-Upload-Ticket": startResult.uploadTicket,
            "X-Kivai-Upload-Offset": String(offset),
          },
          body: targetFile.slice(offset, end),
          cache: "no-store",
        });
      } catch {
        throw new Error("Não foi possível conectar ao servidor do Kivai para enviar o áudio. Verifique sua conexão e tente novamente.");
      }
      const uploadResult = await uploadResponse.json().catch(() => null) as { fileToken?: string; error?: string; nextOffset?: number } | null;
      if (!uploadResponse.ok) {
        throw new Error(uploadResult?.error || "O servidor não conseguiu encaminhar o áudio ao Gemini (HTTP " + uploadResponse.status + ").");
      }
      if (end === targetFile.size) {
        if (!uploadResult?.fileToken) throw new Error("O Gemini não confirmou o arquivo enviado.");
        fileToken = uploadResult.fileToken;
      } else if (uploadResult?.nextOffset !== end) {
        throw new Error("O envio do áudio foi interrompido antes de concluir. Tente novamente.");
      }
    }

    setAiProgressLabel("Identificando as faixas com Gemini...");
    setProgress(48);
    const response = await fetch("/api/ai/audio-track-analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileToken, duration, segments: ranges }),
      cache: "no-store",
    });
    const result = await response.json() as { tracks?: TrackMetadata[]; error?: string };
    if (!response.ok) throw new Error(result.error || "Não foi possível identificar as músicas com IA.");
    return ranges.map((_, index) => {
      const track = result.tracks?.[index];
      return { title: track?.title || "", artist: track?.artist || "", album: track?.album || "" };
    });
  }

  async function generateTracks() {
    if (!file || status === "processing") return;
    setStatus("processing");
    setProgress(0);
    setProgressMessage("Detectando pausas no navegador...");
    setAiProgressLabel("");
    setAiWarning("");
    setError("");
    clearParts();

    const generated: AudioPart[] = [];
    try {
      const detected = await detectSilence(file);
      const ranges = preserveFullAudio ? [{ start: 0, end: detected.duration }] : detected.segments;

      let trackMetadata: TrackMetadata[] = ranges.map(() => ({ title: "", artist: "", album: "" }));
      setProgressMessage("Identificando os nomes das músicas...");
      setAiBusy(true);
      try {
        trackMetadata = await identifyWithAi(file, detected.duration, ranges);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "A identificação por IA falhou.";
        setAiWarning(message + " As faixas serão geradas mesmo assim; você pode editar os nomes.");
      } finally {
        setAiBusy(false);
        setAiProgressLabel("");
      }
  
      setProgressMessage("Gerando as faixas MP3...");
      const { Input, ALL_FORMATS, BlobSource, Output, Mp3OutputFormat, BufferTarget, Conversion, canEncodeAudio } = await import("mediabunny");
      if (!(await canEncodeAudio("mp3"))) {
        const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
        registerMp3Encoder();
      }
      for (let index = 0; index < ranges.length; index++) {
        const segment = ranges[index];
        const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
        try {
          const target = new BufferTarget();
          const output = new Output({ format: new Mp3OutputFormat(), target });
          const conversion = await Conversion.init({
            input,
            output,
            tracks: "primary",
            audio: { codec: "mp3", forceTranscode: true },
            trim: { start: segment.start, end: segment.end },
            showWarnings: false,
          });
          if (!conversion.isValid) throw new Error("Não foi possível preparar a faixa. Confira o formato do áudio e tente novamente.");
          const metadataForTrack = trackMetadata[index] || { title: "", artist: "", album: "" };
          output.setMetadataTags({
            title: metadataForTrack.title.trim() || "Faixa " + String(index + 1).padStart(2, "0"),
            ...(metadataForTrack.artist.trim() ? { artist: metadataForTrack.artist.trim() } : {}),
            ...(metadataForTrack.album.trim() ? { album: metadataForTrack.album.trim() } : {}),
            trackNumber: index + 1,
            tracksTotal: ranges.length,
          });
          conversion.onProgress = (value) => setProgress(50 + Math.round(((index + value) / ranges.length) * 49));
          await conversion.execute();
          if (!target.buffer) throw new Error("Não foi possível finalizar uma das faixas MP3.");

          const blob = new Blob([target.buffer], { type: await output.getMimeType() });
          const url = URL.createObjectURL(blob);
          partUrlsRef.current.push(url);
          generated.push({ ...segment, ...metadataForTrack, blob, url });
        } finally {
          input.dispose();
        }
      }
      setParts(generated);
      setProgress(100);
      setStatus("success");
    } catch (cause) {
      generated.forEach((part) => URL.revokeObjectURL(part.url));
      partUrlsRef.current = [];
      setStatus("error");
      setProgress(0);
      setError(cause instanceof Error ? cause.message : "Não foi possível separar o áudio.");
    }
  }

  function updateMetadata(index: number, field: keyof TrackMetadata, value: string) {
    setParts((current) => current.map((part, partIndex) => partIndex === index
      ? { ...part, [field]: value }
      : part));
  }

  async function downloadZip() {
    if (!parts.length || zipBusy) return;
    setZipBusy(true);
    try {
      const zip = new JSZip();
      parts.forEach((part, index) => zip.file(suggestedFilename(part, index), part.blob));
      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 4 } });
      triggerDownload(blob, `${baseName(file?.name ?? "audio")}-faixas.zip`);
    } catch {
      setError("Não foi possível criar o pacote ZIP. Baixe as faixas individualmente.");
    } finally {
      setZipBusy(false);
    }
  }

  function reset() {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    sourceUrlRef.current = "";
    setSourceUrl("");
    setFile(null);
    clearParts();
    setAiWarning("");
    setStatus("idle");
    setProgress(0);
    setError("");
  }

  return <ToolPageShell
    title="Separar Áudio por Silêncio"
    description="Detecte pausas localmente, identifique as músicas com IA e gere as faixas MP3 de uma só vez."
    categoryName="Vídeos"
    categoryHref="/ferramentas/videos"
    privacyMessage="Ao clicar em Separar e gerar, o áudio é enviado em blocos ao Gemini (Google) somente para tentar identificar os nomes das músicas. O Kivai solicita a exclusão do arquivo ao concluir; arquivos de análises interrompidas são excluídos pelo Google em até 48 horas. A detecção de pausas e a conversão MP3 acontecem no navegador."
  >
    <Card>
      <CardHeader>
        <CardTitle>Escolha uma gravação</CardTitle>
        <CardDescription>Selecione um áudio de até 150 MB. O Kivai detecta pausas no navegador, pede ao Gemini apenas os nomes das faixas e gera os MP3 em uma única etapa.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ToolUploadArea
          accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.webm"
          formats="MP3, WAV, M4A, AAC, FLAC, OGG, Opus e WebM, conforme suporte do navegador"
          maxSizeLabel="150 MB"
          disabled={status === "processing"}
          onFilesSelected={(files) => chooseFile(files[0])}
        />

        {file && sourceUrl && <div className="space-y-3 rounded-lg border border-border bg-muted/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="flex min-w-0 items-center gap-2 font-medium"><FileAudio className="size-4 shrink-0 text-primary" /><span className="truncate">{file.name}</span></span><span className="text-muted-foreground">{formatFileSize(file.size)}</span></div>
          <audio controls preload="metadata" src={sourceUrl} className="w-full" />
        </div>}

        {file && <div className="space-y-4 rounded-lg border border-border bg-muted/10 p-4">
          <div className="space-y-2">
            <label htmlFor="recording-preset" className="text-sm font-medium">Tipo de gravação</label>
            <select id="recording-preset" value={recordingPreset} disabled={status === "processing"} onChange={(event) => {
              const preset = event.target.value;
              setRecordingPreset(preset);
              setPreserveFullAudio(false);
              if (preset === "live") { setThresholdDb(-35); setMinimumSilence(2); }
              else if (preset === "studio") { setThresholdDb(-30); setMinimumSilence(1); }
              else if (preset === "acoustic") { setThresholdDb(-32); setMinimumSilence(1.5); }
            }} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="live">Ao vivo — plateia e ambiente</option>
              <option value="studio">Estúdio — gravação controlada</option>
              <option value="acoustic">Acústico — voz e instrumentos</option>
              <option value="custom">Personalizado — ajustar manualmente</option>
            </select>
            <p className="text-xs leading-5 text-muted-foreground">{recordingPreset === "live" ? "Configuração mais conservadora para evitar cortes por aplausos, ruídos e sons de plateia." : recordingPreset === "studio" ? "Detecta pausas menores em gravações com menos ruído ambiente." : recordingPreset === "acoustic" ? "Equilibra pausas naturais entre frases e o decaimento dos instrumentos." : "Ajuste os controles abaixo conforme a dinâmica e o ruído da gravação."}</p>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={preserveFullAudio} disabled={status === "processing"} onChange={(event) => setPreserveFullAudio(event.target.checked)} className="mt-0.5 accent-primary" />
            <span><span className="font-medium">Preservar áudio integral (não dividir)</span><span className="block text-xs leading-5 text-muted-foreground">Gera um único MP3 com a gravação inteira, sem remover pausas. Útil para ouvir e analisar a apresentação completa.</span></span>
          </label>
          <div className={preserveFullAudio ? "grid gap-5 opacity-50 sm:grid-cols-2" : "grid gap-5 sm:grid-cols-2"}>
            <label className="space-y-2 text-sm"><span className="flex items-center justify-between gap-2 font-medium"><span>Limite de silêncio</span><span className="tabular-nums text-muted-foreground">{thresholdDb} dB</span></span><input aria-label="Limite de volume do silêncio" type="range" min="-60" max="-20" step="1" value={thresholdDb} onChange={(event) => { setThresholdDb(Number(event.target.value)); setRecordingPreset("custom"); }} disabled={status === "processing" || preserveFullAudio} className="w-full accent-primary" /><span className="block text-xs leading-5 text-muted-foreground">Mais negativo = só silêncios muito baixos são reconhecidos. Menos negativo = trechos baixos também podem ser considerados silêncio.</span></label>
            <label className="space-y-2 text-sm"><span className="block font-medium">Duração mínima da pausa</span><span className="flex items-center gap-2"><input aria-label="Duração mínima de silêncio em segundos" type="range" min="0.5" max="8" step="0.5" value={minimumSilence} onChange={(event) => { setMinimumSilence(Number(event.target.value)); setRecordingPreset("custom"); }} disabled={status === "processing" || preserveFullAudio} className="w-full accent-primary" /><output className="w-14 text-right tabular-nums text-muted-foreground">{minimumSilence.toFixed(1)} s</output></span><span className="block text-xs leading-5 text-muted-foreground">A pausa precisa durar pelo menos esse tempo para provocar uma divisão. Fragmentos menores que 30 segundos são unidos à faixa vizinha.</span></label>
          </div>
        </div>}

        {file && <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles aria-hidden="true" className="size-4 text-primary" />Identificação automática com IA</h3>
          <p className="text-xs leading-5 text-muted-foreground">A detecção dos cortes é feita localmente por pausas. Ao iniciar, o áudio será enviado ao Gemini (Google) apenas para tentar identificar título, artista e álbum. A análise pode errar, especialmente em gravações ao vivo. Até 150 MB; a duração máxima para processamento local é de 4 horas. A ferramenta é gratuita, sujeita à disponibilidade da cota do Gemini.</p>
          {aiBusy && <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{aiProgressLabel || "Identificando faixas..."}</p>}
        </div>}

        <ToolProcessingStatus status={status} message={progressMessage} progress={progress} />
        {aiWarning && <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">{aiWarning}</p>}
        {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={() => void generateTracks()} disabled={!file || status === "processing"}><FileAudio aria-hidden="true" />{status === "processing" ? "Separando e gerando..." : "Separar e gerar faixas MP3"}</Button>
          {(file || parts.length) && <Button size="lg" variant="ghost" onClick={reset} disabled={status === "processing"}><RotateCcw aria-hidden="true" />Limpar</Button>}
        </div>
      </CardContent>
    </Card>

    {parts.length > 0 && <Card>
      <CardHeader><CardTitle>Faixas prontas</CardTitle><CardDescription>As pausas foram detectadas, os cortes gerados e a IA tentou identificar as músicas. Confira os previews, edite os nomes e baixe faixas individuais ou o álbum completo em ZIP.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <Button size="lg" onClick={() => void downloadZip()} disabled={zipBusy}><Download aria-hidden="true" />{zipBusy ? "Preparando ZIP..." : "Baixar álbum completo em ZIP"}</Button>
        <div className="space-y-3">{parts.map((part, index) => <article key={`${part.start}-${index}`} className="rounded-lg border border-border bg-muted/10 p-4"><h3 className="mb-3 break-words text-sm font-semibold">{part.title.trim() || `Faixa ${index + 1}`}{part.artist.trim() ? ` — ${part.artist}` : ""}</h3><div className="grid gap-3 sm:grid-cols-3"><label className="space-y-1"><span className="text-xs text-muted-foreground">Nome do arquivo / música</span><input value={part.title} onChange={(event) => updateMetadata(index, "title", event.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label><label className="space-y-1"><span className="text-xs text-muted-foreground">Artista</span><input value={part.artist} onChange={(event) => updateMetadata(index, "artist", event.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label><label className="space-y-1"><span className="text-xs text-muted-foreground">Álbum</span><input value={part.album} onChange={(event) => updateMetadata(index, "album", event.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label></div><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 break-all text-xs text-muted-foreground">{formatDuration(part.end - part.start)} · {formatFileSize(part.blob.size)} · {suggestedFilename(part, index)}</p><a href={part.url} download={suggestedFilename(part, index)} className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Download aria-hidden="true" className="size-4" />Baixar faixa</a></div><audio controls preload="none" src={part.url} className="mt-3 w-full" /></article>)}</div>
      </CardContent>
    </Card>}

  </ToolPageShell>;
}