"use client";

import { useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { Download, FileAudio, RotateCcw, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToolPageShell } from "@/components/tools/tool-page-shell";
import { ToolProcessingStatus, type ToolStatus } from "@/components/tools/tool-processing-status";
import { ToolUploadArea } from "@/components/tools/tool-upload-area";
import { downloadBlob } from "@/lib/image-tools/canvas";
import { formatFileSize } from "@/lib/tool-files";

const MAX_AUDIO_SIZE = 150 * 1024 * 1024;
const MIN_SEGMENT_SECONDS = 1;
const SUPPORTED_EXTENSIONS = new Set(["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus", "webm"]);

type TimeRange = { start: number; end: number };
type AudioPart = TimeRange & { blob: Blob; name: string; url: string };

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
  const segments: TimeRange[] = [];
  let cursor = 0;

  for (const pause of pauses) {
    const start = Math.max(0, cursor);
    const end = Math.min(duration, pause.start);
    if (end - start >= MIN_SEGMENT_SECONDS) segments.push({ start, end });
    cursor = Math.max(cursor, pause.end);
  }

  if (duration - cursor >= MIN_SEGMENT_SECONDS) segments.push({ start: cursor, end: duration });
  return segments;
}

function triggerDownload(blob: Blob, filename: string) {
  downloadBlob(blob, filename);
}

export default function SeparateAudioBySilenceClient() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [thresholdDb, setThresholdDb] = useState(-42);
  const [minimumSilence, setMinimumSilence] = useState(1.2);
  const [status, setStatus] = useState<ToolStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("Analisando o áudio...");
  const [error, setError] = useState("");
  const [segments, setSegments] = useState<TimeRange[]>([]);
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
    setSegments([]);
    clearParts();
    setStatus("ready");
    setProgress(0);
    setError("");
  }

  async function detectSilence() {
    if (!file || status === "processing") return;
    setStatus("processing");
    setProgress(0);
    setProgressMessage("Lendo e analisando o áudio...");
    setError("");
    setSegments([]);
    clearParts();

    let input: import("mediabunny").Input | null = null;
    try {
      const { Input, ALL_FORMATS, BlobSource, AudioSampleSink } = await import("mediabunny");
      input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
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

        const nextProgress = Math.min(99, Math.round((Math.max(0, end) / duration) * 100));
        if (nextProgress !== lastProgress) {
          lastProgress = nextProgress;
          setProgress(nextProgress);
        }
      }
      if (activeSilence) silence.push(activeSilence);

      const detectedSegments = findSegments(silence, duration, minimumSilence);
      if (detectedSegments.length < 2) {
        setStatus("ready");
        setProgress(0);
        throw new Error("Não encontramos pausas suficientes para separar o áudio. Tente reduzir o limite de volume ou o tempo mínimo de silêncio.");
      }

      setSegments(detectedSegments);
      setProgress(100);
      setStatus("success");
    } catch (cause) {
      setStatus("error");
      setProgress(0);
      setError(cause instanceof Error ? cause.message : "Não foi possível analisar este arquivo.");
    } finally {
      input?.dispose();
    }
  }

  async function exportSegments() {
    if (!file || segments.length < 2 || status === "processing") return;
    setStatus("processing");
    setProgress(0);
    setProgressMessage("Gerando as faixas MP3...");
    setError("");
    clearParts();

    const generated: AudioPart[] = [];
    try {
      const { Input, ALL_FORMATS, BlobSource, Output, Mp3OutputFormat, BufferTarget, Conversion } = await import("mediabunny");
      for (let index = 0; index < segments.length; index++) {
        const segment = segments[index];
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
          if (!conversion.isValid) throw new Error("O navegador não conseguiu preparar a conversão deste arquivo para MP3.");
          conversion.onProgress = (value) => setProgress(Math.round(((index + value) / segments.length) * 90));
          await conversion.execute();
          if (!target.buffer) throw new Error("Não foi possível finalizar uma das faixas MP3.");

          const blob = new Blob([target.buffer], { type: await output.getMimeType() });
          const name = `${baseName(file.name)}-${String(index + 1).padStart(2, "0")}.mp3`;
          const url = URL.createObjectURL(blob);
          partUrlsRef.current.push(url);
          generated.push({ ...segment, blob, name, url });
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
      setError(cause instanceof Error ? cause.message : "Não foi possível gerar as faixas MP3.");
    }
  }

  async function downloadZip() {
    if (!parts.length || zipBusy) return;
    setZipBusy(true);
    try {
      const zip = new JSZip();
      parts.forEach((part) => zip.file(part.name, part.blob));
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
    setSegments([]);
    clearParts();
    setStatus("idle");
    setProgress(0);
    setError("");
  }

  return <ToolPageShell
    title="Separar Áudio por Silêncio"
    description="Encontre pausas em uma gravação longa, revise os cortes sugeridos e baixe as faixas separadas em MP3."
    categoryName="Vídeos"
    categoryHref="/ferramentas/videos"
    privacyMessage="O áudio é analisado e convertido localmente no navegador. Ele não é enviado ao Kivai."
  >
    <Card>
      <CardHeader>
        <CardTitle>Escolha uma gravação</CardTitle>
        <CardDescription>Selecione um áudio de até 150 MB. A análise procura intervalos de baixo volume que possam separar músicas ou outros trechos.</CardDescription>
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

        {file && <div className="grid gap-5 rounded-lg border border-border bg-muted/10 p-4 sm:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="flex items-center justify-between gap-2 font-medium"><span>Limite de silêncio</span><span className="tabular-nums text-muted-foreground">{thresholdDb} dB</span></span><input aria-label="Limite de volume do silêncio" type="range" min="-60" max="-20" step="1" value={thresholdDb} onChange={(event) => setThresholdDb(Number(event.target.value))} disabled={status === "processing"} className="w-full accent-primary" /><span className="block text-xs leading-5 text-muted-foreground">Um valor mais alto considera trechos com mais som como silêncio.</span></label>
          <label className="space-y-2 text-sm"><span className="block font-medium">Duração mínima da pausa</span><span className="flex items-center gap-2"><input aria-label="Duração mínima de silêncio em segundos" type="range" min="0.3" max="4" step="0.1" value={minimumSilence} onChange={(event) => setMinimumSilence(Number(event.target.value))} disabled={status === "processing"} className="w-full accent-primary" /><output className="w-14 text-right tabular-nums text-muted-foreground">{minimumSilence.toFixed(1)} s</output></span><span className="block text-xs leading-5 text-muted-foreground">Pausas menores que esse tempo não serão usadas para dividir as faixas.</span></label>
        </div>}

        <ToolProcessingStatus status={status} message={progressMessage} progress={progress} />
        {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={() => void detectSilence()} disabled={!file || status === "processing"}><Scissors aria-hidden="true" />Detectar pausas</Button>
          {segments.length >= 2 && parts.length === 0 && <Button size="lg" variant="outline" onClick={() => void exportSegments()} disabled={status === "processing"}><FileAudio aria-hidden="true" />Gerar {segments.length} faixas MP3</Button>}
          {(file || parts.length) && <Button size="lg" variant="ghost" onClick={reset} disabled={status === "processing"}><RotateCcw aria-hidden="true" />Limpar</Button>}
        </div>
      </CardContent>
    </Card>

    {segments.length >= 2 && <Card>
      <CardHeader><CardTitle>Confira as pausas encontradas</CardTitle><CardDescription>{segments.length} faixas sugeridas. As pausas detectadas serão removidas das saídas; confira os tempos antes de gerar os MP3.</CardDescription></CardHeader>
      <CardContent className="space-y-2">
        {segments.map((segment, index) => <div key={`${segment.start}-${segment.end}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"><span className="font-medium">Faixa {index + 1}</span><span className="text-muted-foreground">{formatDuration(segment.start)} – {formatDuration(segment.end)} · {formatDuration(segment.end - segment.start)}</span></div>)}
        <p className="pt-2 text-xs leading-5 text-muted-foreground">A detecção usa o volume configurado; ela não reconhece a estrutura musical. Revise as durações para evitar divisões em pausas internas de uma faixa.</p>
      </CardContent>
    </Card>}

    {parts.length > 0 && <Card>
      <CardHeader><CardTitle>Faixas prontas</CardTitle><CardDescription>Ouça os resultados, baixe cada MP3 ou reúna todos em um arquivo ZIP.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <Button size="lg" onClick={() => void downloadZip()} disabled={zipBusy}><Download aria-hidden="true" />{zipBusy ? "Preparando ZIP..." : "Baixar todas em ZIP"}</Button>
        <div className="space-y-3">{parts.map((part, index) => <article key={part.name} className="rounded-lg border border-border bg-muted/10 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">Faixa {index + 1}</h3><p className="mt-1 text-xs text-muted-foreground">{formatDuration(part.end - part.start)} · {formatFileSize(part.blob.size)} · {part.name}</p></div><Button variant="outline" size="sm" onClick={() => triggerDownload(part.blob, part.name)}><Download aria-hidden="true" />Baixar MP3</Button></div><audio controls preload="none" src={part.url} className="mt-3 w-full" /></article>)}</div>
      </CardContent>
    </Card>}

  </ToolPageShell>;
}
