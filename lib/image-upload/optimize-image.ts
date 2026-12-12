export type OptimizedImageUpload = { file: File; width: number; height: number; optimized: boolean; originalSize: number };

const SUPPORTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_DIMENSION = 2400;
const WEBP_QUALITY = 0.84;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não foi possível abrir a imagem selecionada.")); };
    image.src = url;
  });
}

function canvasToWebp(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Não foi possível otimizar esta imagem.")), "image/webp", WEBP_QUALITY);
  });
}

/** Reduz imagens no navegador antes do upload. Mantém o arquivo original se WebP não estiver disponível ou não economizar espaço. */
export async function optimizeImageUpload(file: File): Promise<OptimizedImageUpload> {
  if (!SUPPORTED_TYPES.has(file.type)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
  const image = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Seu navegador não oferece suporte ao processamento de imagens.");
  context.drawImage(image, 0, 0, width, height);
  const blob = await canvasToWebp(canvas);
  if (blob.type !== "image/webp" || blob.size >= file.size) {
    return { file, width: image.naturalWidth, height: image.naturalHeight, optimized: false, originalSize: file.size };
  }
  const extensionIndex = file.name.lastIndexOf(".");
  const baseName = (extensionIndex > 0 ? file.name.slice(0, extensionIndex) : file.name) || "imagem";
  const optimizedFile = new File([blob], baseName + ".webp", { type: "image/webp", lastModified: file.lastModified });
  return { file: optimizedFile, width, height, optimized: true, originalSize: file.size };
}
