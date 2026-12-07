import { AD_FRAME_DEFAULT, type AdFrame } from "../blocks/ads.js";

/**
 * Como uma mídia aparece num espaço de anúncio: o site usa `object-fit: cover` (`.sb-ad-item` em
 * `renderer/styles.ts`), ou seja, a mídia preenche o espaço inteiro e o que passar das bordas é cortado. O
 * enquadramento (`AdFrame`, ver `adFrameStyle`) move o ponto fixo (`object-position`) e aplica zoom em volta dele.
 */
export interface CoverCrop {
  /** O que é cortado: nada, os lados, em cima e embaixo, ou tudo (zoom). */
  cuts: "all" | "none" | "sides" | "top-bottom";
  /** Com zoom para fora a mídia fica menor que o espaço e sobra fundo nas bordas. */
  gaps: boolean;
  /** Zoom em que a mídia inteira cabe no espaço (≤ 1). */
  fitZoom: number;
  /** Quanto a mídia (já com o zoom) passa do espaço, em vezes a largura/altura do espaço (1 = do tamanho certo). */
  over: { h: number; w: number };
  /** Parte visível, em % da mídia (0–100). */
  visiblePercent: number;
  /** Área visível dentro da mídia, em pixels da mídia. */
  rect: { h: number; w: number; x: number; y: number };
}

const EPS = 0.005;

/**
 * Faixa da mídia (0–1) que aparece num eixo. `size` = tamanho da mídia no espaço (em vezes o espaço, já com zoom),
 * `f` = ponto fixo (0–1). Com `object-position: f` e `transform-origin: f`, o ponto `u` da mídia fica em
 * `f + size·(u − f)` (em vezes o espaço); a borda 0 e a 1 do espaço dão a faixa.
 */
function visibleRange(size: number, f: number): [number, number] {
  return [f - f / size, f + (1 - f) / size];
}

export function adFrameCrop(
  media: { h: number; w: number },
  box: { h: number; w: number },
  frame: AdFrame = AD_FRAME_DEFAULT
): CoverCrop {
  const scale = Math.max(box.w / media.w, box.h / media.h);
  const coverW = (media.w * scale) / box.w;
  const coverH = (media.h * scale) / box.h;
  const sw = coverW * frame.zoom;
  const sh = coverH * frame.zoom;
  const [x0, x1] = visibleRange(sw, frame.x / 100);
  const [y0, y1] = visibleRange(sh, frame.y / 100);
  const a0 = Math.max(0, x0);
  const a1 = Math.min(1, x1);
  const b0 = Math.max(0, y0);
  const b1 = Math.min(1, y1);
  const cutX = a0 > EPS || a1 < 1 - EPS;
  const cutY = b0 > EPS || b1 < 1 - EPS;
  return {
    cuts: cutX && cutY ? "all" : cutX ? "sides" : cutY ? "top-bottom" : "none",
    fitZoom: Math.min(1 / coverW, 1 / coverH),
    gaps: sw < 1 - EPS || sh < 1 - EPS,
    over: { h: sh, w: sw },
    rect: {
      h: (b1 - b0) * media.h,
      w: (a1 - a0) * media.w,
      x: a0 * media.w,
      y: b0 * media.h,
    },
    visiblePercent: Math.round((a1 - a0) * (b1 - b0) * 100),
  };
}

/**
 * Arrastar a mídia no espaço: o novo ponto fixo (0–100) de um eixo quando o cursor anda `deltaPx` num espaço de
 * `boxPx`. O ponto da mídia sob o cursor anda `1 − tamanho` por unidade do ponto fixo (ver `visibleRange`), então o
 * ponto fixo anda `delta / (1 − tamanho)`, e a mídia acompanha o cursor. Mídia do tamanho exato do espaço não anda.
 */
export function dragAxis(
  from: number,
  deltaPx: number,
  boxPx: number,
  over: number
): number {
  const k = 1 - over;
  if (Math.abs(k) < 0.01 || !(boxPx > 0)) return from;
  return Math.min(100, Math.max(0, from + ((deltaPx / boxPx) * 100) / k));
}

/** Corte centralizado, sem zoom (o padrão do site). */
export function coverCrop(
  media: { h: number; w: number },
  box: { h: number; w: number }
): CoverCrop {
  return adFrameCrop(media, box);
}

/** "6,5 : 1", "1 : 1", "1,2 : 1" — proporção do espaço, para a pessoa entender o formato. */
export function ratioLabel(w: number, h: number): string {
  const r = w / h;
  const n = Math.round(r * 10) / 10;
  return `${String(n).replace(".", ",")} : 1`;
}
