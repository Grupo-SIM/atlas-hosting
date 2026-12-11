/**
 * Foto reduzida no navegador antes de enviar. O servidor grava as imagens com no máximo 1600px de largura; mandar a
 * foto inteira do celular (5 a 15 MB) só deixava o envio lento no 4G — e, acima do limite, nem ia. Reduzida para a
 * largura que o servidor grava, a mesma foto sobe com algumas centenas de KB e fica igual no site.
 */
import { browserShrinks } from "./upload-limits.js";

/** Largura que o servidor grava (as imagens do site saem com no máximo isto). */
export const SHRINK_WIDTH = 1600;
/** Até aqui o arquivo já é leve: vai como veio, sem abrir. */
const LIGHT_BYTES = 400 * 1024;
/** Estreita mas pesada (PNG de print, JPEG com pouca compressão): regrava mesmo sem reduzir. */
const HEAVY_BYTES = 1.5 * 1024 * 1024;

/** Tamanho para enviar: no máximo `max` de largura, com a mesma proporção. */
export function shrinkSize(
  w: number,
  h: number,
  max = SHRINK_WIDTH
): { h: number; w: number } {
  if (!(w > max && h > 0)) return { h, w };
  return { h: Math.max(1, Math.round((h * max) / w)), w: max };
}

/** Precisa regravar? Larga demais, ou estreita e pesada. */
export function needsShrink(
  size: { h: number; w: number },
  bytes: number
): boolean {
  return size.w > SHRINK_WIDTH || bytes > HEAVY_BYTES;
}

/** Nome do arquivo regravado: o original com a extensão do formato novo. */
export function shrunkName(name: string, type: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "imagem";
  const ext =
    type === "image/jpeg" ? "jpg" : type === "image/webp" ? "webp" : "png";
  return `${base}.${ext}`;
}

/** Abre a imagem num `<img>`: o navegador já aplica a rotação da foto (EXIF), como na tela. */
async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  await img.decode();
  return img;
}

/**
 * Foto JPEG, PNG ou WebP grande → a mesma foto com até 1600px de largura (JPEG continua JPEG; PNG/WebP viram WebP,
 * que guarda a transparência — PNG se o navegador não gera WebP). Qualquer falha, ou resultado que não ficou menor,
 * devolve o arquivo original (o servidor reduz do mesmo jeito; só demora mais para subir).
 */
export async function shrinkImage(file: File): Promise<File> {
  if (
    !browserShrinks(file) ||
    file.size <= LIGHT_BYTES ||
    typeof document === "undefined"
  )
    return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const from = { h: img.naturalHeight, w: img.naturalWidth };
    if (!(from.w > 0 && from.h > 0 && needsShrink(from, file.size)))
      return file;
    const size = shrinkSize(from.w, from.h);
    const canvas = document.createElement("canvas");
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, size.w, size.h);
    const want = /jpe?g/i.test(file.type || file.name)
      ? "image/jpeg"
      : "image/webp";
    const blob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, want, 0.9)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], shrunkName(file.name, blob.type), {
      lastModified: file.lastModified,
      type: blob.type,
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
