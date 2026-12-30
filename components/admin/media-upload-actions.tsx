"use client";

import { useRef, useState } from "react";
import { ClipboardPaste, Images, ImageUp, LoaderCircle, Video, VideoIcon } from "lucide-react";
import { MediaPicker } from "@/components/admin/media-picker";
import { Button } from "@/components/ui/button";
import type { Media } from "@/lib/blog/types";
import { optimizeImageUpload } from "@/lib/image-upload/optimize-image";

export function MediaUploadActions({
  onSelect,
  className = "",
  allowVideo = false,
}: {
  onSelect: (media: Media) => void;
  className?: string;
  allowVideo?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const pasteRef = useRef<HTMLDivElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    setMessage("Enviando imagem...");
    try {
      const optimized = await optimizeImageUpload(file);
      const form = new FormData();
      form.append("file", optimized.file);
      form.append("width", String(optimized.width));
      form.append("height", String(optimized.height));
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const data = await response.json() as Media & { error?: string; duplicate?: boolean };
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar a imagem.");
      onSelect(data);
      setMessage(data.duplicate ? "Imagem existente selecionada." : optimized.optimized ? `Imagem otimizada (${Math.round((1 - optimized.file.size / optimized.originalSize) * 100)}% menor) e enviada.` : "Imagem enviada sem necessidade de otimização.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível enviar a imagem.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function uploadVideo(file?: File) {
    if (!file) return;
    const allowed = ["video/mp4", "video/webm"];
    if (!allowed.includes(file.type)) {
      setMessage("Formato de vídeo inválido. Use MP4 ou WebM.");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setMessage("O vídeo deve ter no máximo 100 MB.");
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }
    setUploading(true);
    setMessage("Preparando upload seguro do vídeo...");
    try {
      const signedResponse = await fetch("/api/admin/media/video-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name, mimeType: file.type, size: file.size }),
      });
      const signedData = await signedResponse.json() as { uploadUrl?: string; storagePath?: string; error?: string };
      if (!signedResponse.ok || !signedData.uploadUrl || !signedData.storagePath) throw new Error(signedData.error || "Não foi possível preparar o envio do vídeo.");
      setMessage("Enviando vídeo para a biblioteca...");
      const uploadResponse = await fetch(signedData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type, "x-upsert": "false" },
        body: file,
      });
      if (!uploadResponse.ok) throw new Error("O armazenamento recusou o vídeo. Tente novamente.");
      setMessage("Registrando vídeo na biblioteca...");
      const finalizeResponse = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storagePath: signedData.storagePath, filename: file.name, mimeType: file.type, size: file.size, alt: "", caption: "", credit: "", source: "own", sourceUrl: "" }),
      });
      const data = await finalizeResponse.json() as Media & { error?: string };
      if (!finalizeResponse.ok) throw new Error(data.error || "O vídeo foi enviado, mas não pôde ser registrado na biblioteca.");
      onSelect(data);
      setMessage("Vídeo enviado e inserido na matéria.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível enviar o vídeo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  }

  async function pasteFromClipboard() {
    if (uploading) return;
    if (!navigator.clipboard?.read) {
      setMessage("Selecione a linha de botões e use Ctrl+V ou Colar.");
      pasteRef.current?.focus();
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((value) => ["image/png", "image/jpeg", "image/webp"].includes(value));
        if (!type) continue;
        const blob = await item.getType(type);
        await upload(new File([blob], "imagem-colada." + type.split("/")[1], { type }));
        return;
      }
      setMessage("A área de transferência não contém uma imagem compatível.");
    } catch {
      setMessage("Não foi possível acessar a área de transferência. Selecione a linha de botões e use Ctrl+V ou Colar.");
      pasteRef.current?.focus();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    if (uploading) return;
    const file = Array.from(event.clipboardData.items)
      .find((item) => item.kind === "file" && ["image/jpeg", "image/png", "image/webp"].includes(item.type))
      ?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void upload(file);
  }

  return <div className={`space-y-2 ${className}`}>
    <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => upload(event.target.files?.[0])} />
    {allowVideo ? <input ref={videoInputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(event) => uploadVideo(event.target.files?.[0])} /> : null}
    <div ref={pasteRef} tabIndex={0} onPaste={handlePaste} className="flex flex-col gap-2 outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:flex-row" aria-label="Opções de mídia; pressione Ctrl+V para colar uma imagem">
      <Button type="button" variant="outline" className="flex-1" onClick={() => setPickerOpen(true)}><Images />Escolher da biblioteca</Button>
      <Button type="button" variant="outline" className="flex-1" disabled={uploading} onClick={() => inputRef.current?.click()}>{uploading ? <LoaderCircle className="animate-spin" /> : <ImageUp />}{uploading ? "Enviando..." : "Galeria ou dispositivo"}</Button>
      {allowVideo ? <Button type="button" variant="outline" className="flex-1" disabled={uploading} onClick={() => videoInputRef.current?.click()}>{uploading ? <LoaderCircle className="animate-spin" /> : <Video />}{uploading ? "Enviando..." : "Enviar vídeo MP4/WebM"}</Button> : null}
      <Button type="button" variant="outline" className="flex-1" disabled={uploading} onClick={() => void pasteFromClipboard()} title="Cole uma imagem com este botão ou pressione Ctrl+V após selecionar a área"><ClipboardPaste />Colar imagem</Button>
    </div>
    {message ? <p className="text-xs text-primary" aria-live="polite">{message}</p> : null}
    <MediaPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onSelect={onSelect} />
  </div>;
}