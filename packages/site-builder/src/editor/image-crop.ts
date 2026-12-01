/**
 * Recorte de imagem antes do envio (Novo post: capa e imagens do texto). A pessoa escolhe a proporção, o zoom e o
 * ponto que fica; o corte usa a mesma conta da prévia dos anúncios (`adFrameCrop`), então o que aparece no quadro é
 * exatamente o que vai.
 */
import type { AdFrame } from "../blocks/ads.js";
import { adFrameCrop } from "./ad-crop.js";

export interface CropAspect {
  label: string;
  /** Largura / altura; `null` = a da própria imagem. */
  ratio: number | null;
}

/** Proporções oferecidas; 16:9 é a das capas nos cartões e destaques. */
export const CROP_ASPECTS: CropAspect[] = [
  { label: "Original", ratio: null },
  { label: "16:9", ratio: 16 / 9 },
  { label: "4:3", ratio: 4 / 3 },
  { label: "3:2", ratio: 3 / 2 },
  { label: "1:1", ratio: 1 },
  { label: "4:5", ratio: 4 / 5 },
  { label: "9:16", ratio: 9 / 16 },
];

/** Lado maior da imagem recortada (o servidor ainda reduz para 1600px de largura). */
export const CROP_MAX_SIDE = 2400;

/**
 * Parte da imagem que fica (px da imagem) e o tamanho final (px), para a proporção e o enquadramento escolhidos.
 * Zoom mínimo 1: o quadro sempre fica cheio (sem bordas vazias).
 */
export function cropPlan(
  media: { h: number; w: number },
  ratio: number | null,
  frame: AdFrame
): {
  out: { h: number; w: number };
  rect: { h: number; w: number; x: number; y: number };
  /** Nada a recortar: a imagem vai como veio (sem perder qualidade). */
  untouched: boolean;
} {
  const r = ratio ?? media.w / media.h;
  const zoom = Math.max(1, frame.zoom);
  const crop = adFrameCrop(media, { h: 1000, w: 1000 * r }, { ...frame, zoom });
  const rect = {
    h: Math.round(crop.rect.h),
    w: Math.round(crop.rect.w),
    x: Math.round(crop.rect.x),
    y: Math.round(crop.rect.y),
  };
  const scale = Math.min(1, CROP_MAX_SIDE / Math.max(rect.w, rect.h));
  const untouched =
    rect.x === 0 && rect.y === 0 && rect.w === media.w && rect.h === media.h;
  return {
    out: {
      h: Math.max(1, Math.round(rect.h * scale)),
      w: Math.max(1, Math.round(rect.w * scale)),
    },
    rect,
    untouched,
  };
}

/** Formato do arquivo recortado: PNG mantém transparência; o resto vai em JPEG. */
export const croppedType = (sourceType: string): "image/jpeg" | "image/png" =>
  /png|webp|avif|gif|svg/i.test(sourceType) ? "image/png" : "image/jpeg";

/** Nome do arquivo recortado: o original com a extensão do formato novo. */
export function croppedName(name: string, type: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "imagem";
  return `${base}.${type === "image/png" ? "png" : "jpg"}`;
}
