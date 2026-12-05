"use client";

import { useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { Download, FileAudio, RotateCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToolPageShell } from "@/components/tools/tool-page-shell";
import { ToolProcessingStatus, type ToolStatus } from "@/components/tools/tool-processing-status";
import { ToolUploadArea } from "@/components/tools/tool-upload-area";
import { downloadBlob } from "@/lib/image-tools/canvas";
import { formatFileSize } from "@/lib/tool-files";

const MAX_AUDIO_SIZE = 150 * 1024 * 1024;
const MIN_SEGMENT_SECONDS = 30;
const WAVEFORM_BUCKETS = 240;
const MIN_CUT_SPACING_SECONDS = 0.5;
const MAX_CUT_MARKERS = 79;
const SUPPORTED_EXTENSIONS = new Set(["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus", "webm"]);

type TimeRange = { start: number; end: number };
type TrackMetadata = { title: string; artist: string; album: string };
type AudioPart = TimeRange & TrackMetadata & { blob: Blob; url: string };
type CutMarker = { id: number; time: number };
type AudioAnalysis = { file: File; duration: number; segments: TimeRange[]; waveform: number[] };

function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds)) return "--:--";
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const rest = wholeSeconds % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}` : `${minutes}:${String(rest).padStart(2, "0")}`;
}

function rangesFromCutMarkers(markers: number[], duration: number): TimeRange[] {
  const boundaries = [0, ...markers.filter(time => time > 0 && time < duration).sort((a, b) => a - b), duration];
  return boundaries.slice(0, -1).map((start, index) => ({ start, end: boundaries[index + 1] })).filter(range => range.end - range.start >= MIN_CUT_SPACING_SECONDS);
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "").normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 100) || "audio";
}

function audioLevels(buffer: AudioBuffer) {
  let sum = 0;
  let count = 0;
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < samples.length; index++) {
      const sample = samples[index];
      sum += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
      count++;
    }
  }
  const rms = count ? Math.sqrt(sum / count) : 0;
  return { decibels: rms > 0 ? 20 * Math.log10(rms) : -100, peak };
}

function findSegments(silence: TimeRange[], duration: number, minSilence: number) {
  const pauses = silence.filter((item) => item.end - item.start >= minSilence);
  const usablePauses = [...pauses];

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

type TrackListEntry = { start?: number; title: string };

function parseTrackList(text: string): TrackListEntry[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];
  if (lines.length > 80) throw new Error("O limite é de 80 faixas por arquivo.");

  const entries = lines.map((line, index) => {
    const hoursMatch = line.match(/^(\d{1,3}):([0-5]\d):([0-5]\d)\s+(.+)$/);
    if (hoursMatch && hoursMatch[4].trim()) {
      return {
        start: Number(hoursMatch[1]) * 3600 + Number(hoursMatch[2]) * 60 + Number(hoursMatch[3]),
        title: hoursMatch[4].trim(),
      };
    }

    const minutesMatch = line.match(/^(\d{1,3}):([0-5]\d)\s+(.+)$/);
    if (minutesMatch && minutesMatch[3].trim()) {
      return {
        start: Number(minutesMatch[1]) * 60 + Number(minutesMatch[2]),
        title: minutesMatch[3].trim(),
      };
    }

    // Uma linha sem prefixo de tempo é tratada como nome de música.
    // Se o usuário misturar linhas com e sem tempo, rejeitamos a lista para evitar cortes ambíguos.
    if (!/^\d{1,3}:/.test(line)) return { title: line };
    throw new Error(`Linha ${index + 1} inválida. Use MM:SS ou HH:MM:SS seguido do nome, ou informe somente o nome da música.`);
  });

  const hasTimestamps = entries.some((entry) => entry.start !== undefined);
  if (hasTimestamps && entries.some((entry) => entry.start === undefined)) {
    throw new Error("Não misture linhas com horários e linhas somente com nomes. Informe todos os horários ou apenas os nomes das músicas.");
  }

  if (hasTimestamps) {
    for (let index = 0; index < entries.length; index++) {
      if (index > 0 && entries[index].start! <= entries[index - 1].start!) {
        throw new Error("Os pontos de início precisam estar em ordem crescente e não podem se repetir.");
      }
    }
  }
  return entries;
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
  return `${number} - ${safeFilename(title)}.mp3`;
}

export default function SeparateAudioBySilenceClient() {
  const previewAudioRefs = useRef<(HTMLAudioElement | null)[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [thresholdDb, setThresholdDb] = useState(-35);
  const [minimumSilence, setMinimumSilence] = useState(2.0);
  const [recordingPreset, setRecordingPreset] = useState("live");
  const [lyricsText, setLyricsText] = useState("");
  const [status, setStatus] = useState<ToolStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("Analisando o áudio...");
  const [error, setError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgressLabel, setAiProgressLabel] = useState("");
  const [aiWarning, setAiWarning] = useState("");
  const [parts, setParts] = useState<AudioPart[]>([]);
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null);
  const [cutMarkers, setCutMarkers] = useState<CutMarker[]>([]);
  const [manualCutsEnabled, setManualCutsEnabled] = useState(false);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [individualDownloadBusy, setIndividualDownloadBusy] = useState<number | null>(null);
  const sourceUrlRef = useRef("");
  const partUrlsRef = useRef<string[]>([]);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const nextMarkerIdRef = useRef(1);

  useEffect(() => () => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    partUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function clearParts() {
    partUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    partUrlsRef.current = [];
    setParts([]);
  }

  function clearAnalysis() {
    setAnalysis(null);
    setCutMarkers([]);
    setManualCutsEnabled(false);
    setProgress(0);
    setProgressMessage("Ajustes alterados. Detecte novamente as pausas para atualizar os marcadores.");
    setStatus(file ? "ready" : "idle");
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
    clearAnalysis();
    setStatus("ready");
    setProgress(0);
    setError("");
    setAiWarning("");
  }

  async function getAudioDuration(targetFile: File) {
    const { Input, ALL_FORMATS, BlobSource } = await import("mediabunny");
    const input = new Input({ source: new BlobSource(targetFile), formats: ALL_FORMATS });
    try {
      const track = await input.getPrimaryAudioTrack();
      if (!track) throw new Error("Não foi encontrada uma faixa de áudio neste arquivo.");
      if (!(await track.canDecode())) throw new Error("Este navegador não oferece suporte para decodificar o áudio selecionado.");
      const duration = await input.computeDuration([track]);
      if (!Number.isFinite(duration) || duration <= 0) throw new Error("Não foi possível identificar a duração do áudio.");
      if (duration > 4 * 60 * 60) throw new Error("O limite de duração para esta ferramenta é de 4 horas.");
      return duration;
    } finally {
      input.dispose();
    }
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
      const waveformPeaks = new Float32Array(WAVEFORM_BUCKETS);
      let activeSilence: TimeRange | null = null;
      let lastProgress = -1;

      for await (const sample of sink.samples()) {
        const start = Math.max(0, sample.timestamp);
        const end = Math.min(duration, sample.timestamp + sample.duration);
        const levels = audioLevels(sample.toAudioBuffer());
        const isSilent = end > start && levels.decibels <= thresholdDb;
        const bucket = Math.min(WAVEFORM_BUCKETS - 1, Math.max(0, Math.floor(((start + end) / 2 / duration) * WAVEFORM_BUCKETS)));
        waveformPeaks[bucket] = Math.max(waveformPeaks[bucket], levels.peak);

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
      const maximumPeak = Math.max(0, ...waveformPeaks);
      const waveform = Array.from(waveformPeaks, peak => maximumPeak > 0 ? peak / maximumPeak : 0);
      return { duration, segments: detectedSegments, waveform };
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
    const startResult = await startResponse.json() as { uploadTicket?: string; storageUploadUrl?: string; error?: string };
    if (!startResponse.ok || !startResult.uploadTicket || !startResult.storageUploadUrl) {
      throw new Error(startResult.error || "Não foi possível preparar o envio seguro do áudio.");
    }

    setAiProgressLabel("Enviando áudio para armazenamento temporário seguro...");
    setProgress(40);
    let storageResponse: Response;
    try {
      // O arquivo vai direto para o Storage com URL temporária assinada.
      // Assim, nenhum bloco de 8 MiB atravessa o limite de corpo da Vercel.
      storageResponse = await fetch(startResult.storageUploadUrl, {
        method: "PUT",
        headers: { "Content-Type": mimeType, "x-upsert": "false" },
        body: targetFile,
        cache: "no-store",
      });
    } catch {
      throw new Error("Não foi possível enviar o áudio ao armazenamento temporário. Verifique sua conexão e tente novamente.");
    }
    if (!storageResponse.ok) {
      throw new Error("O armazenamento temporário recusou o áudio (HTTP " + storageResponse.status + "). Tente novamente.");
    }

    setAiProgressLabel("Encaminhando áudio ao Gemini...");
    setProgress(45);
    const completeResponse = await fetch("/api/ai/audio-track-upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete", uploadTicket: startResult.uploadTicket }),
      cache: "no-store",
    });
    const completeResult = await completeResponse.json() as { fileToken?: string; error?: string };
    if (!completeResponse.ok || !completeResult.fileToken) {
      throw new Error(completeResult.error || "Não foi possível concluir o envio do áudio ao Gemini.");
    }
    const fileToken = completeResult.fileToken;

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

  async function analyzeAudio() {
    if (!file || status === "processing") return;
    setAnalysisBusy(true);
    setStatus("processing");
    setProgress(0);
    setProgressMessage("Detectando pausas e preparando a forma de onda...");
    setError("");
    setAiWarning("");
    try {
      const result = await detectSilence(file);
      const markers = result.segments.slice(1).map(segment => ({ id: nextMarkerIdRef.current++, time: segment.start }));
      setAnalysis({ file, ...result });
      setCutMarkers(markers);
      setManualCutsEnabled(false);
      setProgress(100);
      setProgressMessage("Pausas detectadas. Arraste os marcadores para ajustar os cortes.");
      setStatus("success");
    } catch (cause) {
      setStatus("error");
      setProgress(0);
      setError(cause instanceof Error ? cause.message : "Não foi possível analisar o áudio.");
    } finally {
      setAnalysisBusy(false);
    }
  }

  function addCutMarker(event: React.MouseEvent<HTMLDivElement>) {
    if (!analysis || event.target instanceof HTMLElement && event.target.closest("[data-cut-marker]")) return;
    if (cutMarkers.length >= MAX_CUT_MARKERS) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const time = Math.min(analysis.duration - MIN_CUT_SPACING_SECONDS, Math.max(MIN_CUT_SPACING_SECONDS, ((event.clientX - rect.left) / rect.width) * analysis.duration));
    if (cutMarkers.some(marker => Math.abs(marker.time - time) < MIN_CUT_SPACING_SECONDS)) return;
    setManualCutsEnabled(true);
    setCutMarkers(current => [...current, { id: nextMarkerIdRef.current++, time }].sort((a, b) => a.time - b.time));
  }

  function moveCutMarker(id: number, requestedTime: number) {
    if (!analysis) return;
    setManualCutsEnabled(true);
    setCutMarkers(current => {
      const sorted = [...current].sort((a, b) => a.time - b.time);
      const index = sorted.findIndex(marker => marker.id === id);
      if (index < 0) return current;
      const minimum = index > 0 ? sorted[index - 1].time + MIN_CUT_SPACING_SECONDS : MIN_CUT_SPACING_SECONDS;
      const maximum = index < sorted.length - 1 ? sorted[index + 1].time - MIN_CUT_SPACING_SECONDS : analysis.duration - MIN_CUT_SPACING_SECONDS;
      const time = Math.min(maximum, Math.max(minimum, requestedTime));
      return sorted.map(marker => marker.id === id ? { ...marker, time } : marker).sort((a, b) => a.time - b.time);
    });
  }

  function restoreDetectedCuts() {
    if (!analysis) return;
    setCutMarkers(analysis.segments.slice(1).map(segment => ({ id: nextMarkerIdRef.current++, time: segment.start })));
    setManualCutsEnabled(false);
  }

  async function generateTracks() {
    if (!file || status === "processing") return;
    setStatus("processing");
    setProgress(0);
    const hasTimedList = lyricsText.trim().length > 0;
    setProgressMessage(hasTimedList ? "Interpretando os pontos de início informados..." : "Detectando pausas no navegador...");
    setAiProgressLabel("");
    setAiWarning("");
    setError("");
    clearParts();

    const generated: AudioPart[] = [];
    try {
      const trackList = parseTrackList(lyricsText);
      const hasTimedList = trackList.length > 0 && trackList.every((track) => track.start !== undefined);
      const hasNamesOnlyList = trackList.length > 0 && trackList.every((track) => track.start === undefined);
      const cachedAnalysis = analysis?.file === file ? analysis : null;
      const automaticDetection = hasTimedList ? null : cachedAnalysis ?? await detectSilence(file);
      const duration = hasTimedList ? await getAudioDuration(file) : automaticDetection!.duration;
      if (!hasTimedList && !cachedAnalysis) {
        setAnalysis({ file, ...automaticDetection! });
        setCutMarkers(automaticDetection!.segments.slice(1).map(segment => ({ id: nextMarkerIdRef.current++, time: segment.start })));
        setManualCutsEnabled(false);
      }
      const ranges: TimeRange[] = hasTimedList
        ? trackList.map((track, index) => ({
            start: track.start!,
            end: trackList[index + 1]?.start ?? duration,
          }))
        : manualCutsEnabled && cachedAnalysis
          ? rangesFromCutMarkers(cutMarkers.map(marker => marker.time), duration)
          : automaticDetection!.segments;

      if (ranges.some((range) => range.start < 0 || range.end <= range.start || range.end > duration + 0.05)) {
        throw new Error("Confira os minutos e segundos informados: todos os pontos precisam estar dentro da duração do áudio.");
      }

      let trackMetadata: TrackMetadata[] = ranges.map(() => ({ title: "", artist: "", album: "" }));
      if (hasTimedList) {
        trackMetadata = trackList.map((track) => ({ title: track.title, artist: "", album: "" }));
        setAiWarning("Pontos de corte e nomes utilizados conforme a lista informada. O Gemini não será acionado.");
      } else {
        setProgressMessage("Identificando as músicas com Gemini...");
        setAiBusy(true);
        try {
          trackMetadata = await identifyWithAi(file, duration, ranges);
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : "A identificação por IA falhou.";
          setAiWarning(message + " As faixas serão geradas mesmo assim; você pode editar os nomes.");
        } finally {
          setAiBusy(false);
          setAiProgressLabel("");
        }

        if (hasNamesOnlyList) {
          trackMetadata = ranges.map((_, index) => ({
            ...(trackMetadata[index] || { title: "", artist: "", album: "" }),
            title: trackList[index]?.title || trackMetadata[index]?.title || "",
          }));
          if (trackList.length !== ranges.length) {
            setAiWarning(`Você informou ${trackList.length} nome(s), mas o Kivai detectou ${ranges.length} trecho(s). Os nomes foram associados pela ordem; confira as faixas.`);
          } else {
            setAiWarning("O Gemini identificou artista e álbum; os títulos foram associados à sua lista, na ordem informada. Os cortes foram detectados pelo Kivai.");
          }
        }
      }
  
      setProgressMessage("Gerando as faixas MP3...");
      const { Input, ALL_FORMATS, BlobSource, Output, Mp3OutputFormat, BufferTarget, Conversion, Quality, canEncodeAudio } = await import("mediabunny");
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
            audio: {
              codec: "mp3",
              numberOfChannels: 2,
              sampleRate: 44100,
              quality: new Quality({ bitrate: 128_000, bitrateMode: "constant" }),
              forceTranscode: true,
            },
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
    setParts((current) => current.map((part, partIndex) => {
      // Os campos Artista e Álbum da primeira faixa funcionam como padrão global:
      // ao preenchê-los, replicamos o valor para todas as faixas.
      if (index === 0 && (field === "artist" || field === "album")) {
        return { ...part, [field]: value };
      }
      return partIndex === index ? { ...part, [field]: value } : part;
    }));
  }

  async function createTaggedMp3(part: AudioPart, index: number) {
    const { Input, ALL_FORMATS, BlobSource, Output, Mp3OutputFormat, BufferTarget, Conversion, Quality, canEncodeAudio } = await import("mediabunny");
    if (!(await canEncodeAudio("mp3"))) {
      const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
      registerMp3Encoder();
    }

    const input = new Input({ source: new BlobSource(part.blob), formats: ALL_FORMATS });
    try {
      const audioTrack = await input.getPrimaryAudioTrack();
      if (!audioTrack || !(await audioTrack.canDecode())) {
        throw new Error(`Não foi possível preparar a faixa ${index + 1} para atualizar os metadados.`);
      }
      const duration = await input.computeDuration([audioTrack]);
      const target = new BufferTarget();
      const output = new Output({ format: new Mp3OutputFormat(), target });
      const conversion = await Conversion.init({
        input,
        output,
        tracks: "primary",
        audio: {
              codec: "mp3",
              numberOfChannels: 2,
              sampleRate: 44100,
              quality: new Quality({ bitrate: 128_000, bitrateMode: "constant" }),
              forceTranscode: true,
            },
        trim: { start: 0, end: duration },
        showWarnings: false,
      });
      if (!conversion.isValid) throw new Error(`Não foi possível atualizar os metadados da faixa ${index + 1}.`);

      output.setMetadataTags({
        title: part.title.trim() || `Faixa ${String(index + 1).padStart(2, "0")}`,
        ...(part.artist.trim() ? { artist: part.artist.trim() } : {}),
        ...(part.album.trim() ? { album: part.album.trim() } : {}),
        trackNumber: index + 1,
        tracksTotal: parts.length,
      });
      await conversion.execute();
      if (!target.buffer) throw new Error(`Não foi possível finalizar a faixa ${index + 1}.`);
      return new Blob([target.buffer], { type: await output.getMimeType() });
    } finally {
      input.dispose();
    }
  }

  async function downloadIndividual(part: AudioPart, index: number) {
    if (individualDownloadBusy !== null) return;
    setIndividualDownloadBusy(index);
    try {
      const taggedBlob = await createTaggedMp3(part, index);
      triggerDownload(taggedBlob, suggestedFilename(part, index));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível preparar a faixa para download.");
    } finally {
      setIndividualDownloadBusy(null);
    }
  }

  async function downloadZip() {
    if (!parts.length || zipBusy) return;
    setZipBusy(true);
    try {
      const zip = new JSZip();
      for (let index = 0; index < parts.length; index++) {
        const part = parts[index];
        const taggedBlob = await createTaggedMp3(part, index);
        zip.file(suggestedFilename(part, index), taggedBlob);
      }
      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 4 } });
      triggerDownload(blob, `${baseName(file?.name ?? "audio")}-faixas.zip`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível criar o pacote ZIP. Tente baixar as faixas individualmente.");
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
    clearAnalysis();
    setAiWarning("");
    setLyricsText("");
    setStatus("idle");
    setProgress(0);
    setError("");
  }

  return <ToolPageShell
    title="Separar Áudio por Silêncio"
    description="Separe músicas por pausas detectadas automaticamente ou informe os pontos de início no formato MM:SS com o nome de cada faixa. Sem lista, o Gemini identifica as músicas."
    categoryName="Vídeos"
    categoryHref="/ferramentas/videos"
    privacyMessage="Ao clicar em Separar e gerar, o áudio é enviado temporariamente ao armazenamento seguro do Kivai e encaminhado ao Gemini (Google) somente para tentar identificar os nomes das músicas. O arquivo temporário é excluído após o processamento; a detecção de pausas e a conversão MP3 acontecem no navegador."
  >
    <Card>
      <CardHeader>
        <CardTitle>Escolha uma gravação</CardTitle>
        <CardDescription>Selecione um áudio de até 150 MB. Informe opcionalmente os pontos de início no formato MM:SS ou HH:MM:SS e os nomes das músicas. Se deixar a lista vazia, o Kivai detecta as pausas e aciona o Gemini para identificar as faixas.</CardDescription>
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
              clearAnalysis();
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
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="space-y-2 text-sm"><span className="flex items-center justify-between gap-2 font-medium"><span>Limite de silêncio</span><span className="tabular-nums text-muted-foreground">{thresholdDb} dB</span></span><input aria-label="Limite de volume do silêncio" type="range" min="-60" max="-20" step="1" value={thresholdDb} onChange={(event) => { setThresholdDb(Number(event.target.value)); setRecordingPreset("custom"); clearAnalysis(); }} disabled={status === "processing"} className="w-full accent-primary" /><span className="block text-xs leading-5 text-muted-foreground">Mais negativo = só silêncios muito baixos são reconhecidos. Menos negativo = trechos baixos também podem ser considerados silêncio.</span></label>
            <label className="space-y-2 text-sm"><span className="block font-medium">Duração mínima da pausa</span><span className="flex items-center gap-2"><input aria-label="Duração mínima de silêncio em segundos" type="range" min="0.5" max="8" step="0.5" value={minimumSilence} onChange={(event) => { setMinimumSilence(Number(event.target.value)); setRecordingPreset("custom"); clearAnalysis(); }} disabled={status === "processing"} className="w-full accent-primary" /><output className="w-14 text-right tabular-nums text-muted-foreground">{minimumSilence.toFixed(1)} s</output></span><span className="block text-xs leading-5 text-muted-foreground">A pausa precisa durar pelo menos esse tempo para provocar uma divisão. Fragmentos menores que 30 segundos são unidos à faixa vizinha.</span></label>
          </div>
        </div>}

        {file && <div className="space-y-3 rounded-lg border border-border bg-muted/10 p-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold">Lista de faixas (opcional)</h3>
            <p className="text-xs leading-5 text-muted-foreground">Informe uma música por linha. Com horário (MM:SS ou HH:MM:SS), o Kivai usa os pontos para cortar sem chamar o Gemini. Somente com os nomes, o Kivai detecta as pausas e o Gemini identifica as músicas, associando os resultados na ordem da lista. Se deixar vazio, o Kivai detecta as pausas e o Gemini identifica todas as faixas.</p>
          </div>
          <label htmlFor="pasted-lyrics" className="text-sm font-medium">Horários e nomes das músicas (ou somente os nomes)</label>
          <textarea id="pasted-lyrics" value={lyricsText} onChange={(event) => setLyricsText(event.target.value)} disabled={status === "processing"} rows={7} placeholder={"0:01 NÃO DEIXE O SAMBA MORRER\n3:53 ALÉM DA CAMA\n7:51 O QUE EU FAÇO AMANHÃ"} className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          {lyricsText.trim() && <p className="text-xs text-muted-foreground">{(() => { try { const entries = parseTrackList(lyricsText); const timed = entries.every((entry) => entry.start !== undefined); return timed ? `${entries.length} faixa(s) com pontos de corte reconhecida(s). O Gemini não será acionado.` : `${entries.length} nome(s) reconhecido(s). O Kivai detectará as pausas e o Gemini identificará as músicas.`; } catch (cause) { return cause instanceof Error ? cause.message : "Confira a lista de faixas."; } })()}</p>}
        </div>}

        {file && <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="text-base">Forma de onda e pontos de corte</CardTitle>
                <CardDescription>Detecte as pausas automaticamente. Depois, arraste os marcadores, clique na forma de onda para adicionar um corte ou remova um marcador no botão ×.</CardDescription>
              </div>
              <Button type="button" variant="outline" onClick={() => void analyzeAudio()} disabled={status === "processing"}>
                <Sparkles aria-hidden="true" />{analysisBusy ? "Analisando áudio..." : analysis?.file === file ? "Analisar novamente" : "Detectar pausas e exibir forma de onda"}
              </Button>
            </div>
          </CardHeader>
          {analysis?.file === file && <CardContent className="space-y-3">
            <div ref={timelineRef} onClick={addCutMarker} role="group" aria-label="Forma de onda. Clique para adicionar pontos de corte e arraste os marcadores para ajustar." className="relative h-32 cursor-crosshair overflow-hidden rounded-lg border border-border bg-muted/40 px-1 touch-pan-y">
              <div className="absolute inset-x-1 bottom-3 top-3 flex items-center gap-[2px]" aria-hidden="true">
                {analysis.waveform.map((peak, index) => <span key={index} className="min-w-0 flex-1 rounded-full bg-primary/75" style={{ height: `${Math.max(3, peak * 100)}%` }} />)}
              </div>
              {cutMarkers.map((marker, index) => <div key={marker.id} data-cut-marker className="absolute inset-y-0 z-20 -translate-x-1/2" style={{ left: `${(marker.time / analysis.duration) * 100}%` }}>
                <button type="button" aria-label={`Mover ponto de corte ${index + 1}, ${formatDuration(marker.time)}`} title={`Arraste para ajustar: ${formatDuration(marker.time)}`} onPointerDown={event => { event.preventDefault(); event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); setManualCutsEnabled(true); }} onPointerMove={event => { if (event.buttons === 0) return; const rect = timelineRef.current?.getBoundingClientRect(); if (rect) moveCutMarker(marker.id, ((event.clientX - rect.left) / rect.width) * analysis.duration); }} onPointerUp={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); moveCutMarker(marker.id, marker.time + (event.key === "ArrowRight" ? 1 : -1)); } }} className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 cursor-ew-resize touch-none">
                  <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.8)]" />
                  <span className="absolute left-1/2 top-1 -translate-x-1/2 rounded bg-amber-400 px-1 py-0.5 text-[9px] font-bold text-black">{formatDuration(marker.time)}</span>
                </button>
                <button type="button" aria-label={`Remover ponto de corte ${index + 1}`} title="Remover ponto de corte" onClick={() => { setManualCutsEnabled(true); setCutMarkers(current => current.filter(item => item.id !== marker.id)); }} className="absolute right-0 top-7 grid size-5 -translate-x-1/2 place-items-center rounded-full border border-amber-300 bg-amber-400 text-black shadow">
                  <X aria-hidden="true" className="size-3" />
                </button>
              </div>)}
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground"><span>00:00</span><span>{formatDuration(analysis.duration)}</span></div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{manualCutsEnabled ? `${cutMarkers.length} corte(s) manual(is) · ${cutMarkers.length + 1} faixa(s) previstas` : `${analysis.segments.length} trecho(s) detectado(s) automaticamente`}</p>
              <Button type="button" size="sm" variant="ghost" onClick={restoreDetectedCuts} disabled={!manualCutsEnabled}>Restaurar pausas detectadas</Button>
            </div>
            {lyricsText.trim() && (() => { try { const entries = parseTrackList(lyricsText); return entries.length > 0 && entries.every(entry => entry.start !== undefined); } catch { return false; } })() && <p className="text-xs text-amber-700 dark:text-amber-300">A lista manual com horários informados abaixo tem prioridade sobre os marcadores da forma de onda.</p>}
          </CardContent>}
        </Card>}

        {file && <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles aria-hidden="true" className="size-4 text-primary" />Identificação automática com IA</h3>
          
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
        <div className="space-y-3">{parts.map((part, index) => <article key={`${part.start}-${index}`} className="rounded-lg border border-border bg-muted/10 p-4"><h3 className="mb-3 break-words text-sm font-semibold">{part.title.trim() || `Faixa ${index + 1}`}{part.artist.trim() ? ` — ${part.artist}` : ""}</h3><div className="grid gap-3 sm:grid-cols-3"><label className="space-y-1"><span className="text-xs text-muted-foreground">Nome do arquivo / música</span><input value={part.title} onChange={(event) => updateMetadata(index, "title", event.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label><label className="space-y-1"><span className="text-xs text-muted-foreground">Artista</span><input value={part.artist} onChange={(event) => updateMetadata(index, "artist", event.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label><label className="space-y-1"><span className="text-xs text-muted-foreground">Álbum</span><input value={part.album} onChange={(event) => updateMetadata(index, "album", event.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label></div><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 break-all text-xs text-muted-foreground">{formatDuration(part.end - part.start)} · {formatFileSize(part.blob.size)} · {suggestedFilename(part, index)}</p><Button type="button" variant="outline" size="sm" onClick={() => void downloadIndividual(part, index)} disabled={individualDownloadBusy !== null || zipBusy}><Download aria-hidden="true" className="size-4" />{individualDownloadBusy === index ? "Preparando MP3..." : "Baixar faixa"}</Button></div><audio
          ref={(element) => { previewAudioRefs.current[index] = element; }}
          controls
          preload="none"
          src={part.url}
          onPlay={() => {
            previewAudioRefs.current.forEach((audio, audioIndex) => {
              if (audioIndex !== index && audio && !audio.paused) audio.pause();
            });
          }}
          className="mt-3 w-full"
        /></article>)}</div>
      </CardContent>
    </Card>}

  </ToolPageShell>;
}