/**
 * Encaixe de mídia numa moldura (ou numa foto, num card), como no Canva: contas do "parou em cima" e do ajuste da foto
 * dentro da moldura.
 */
import { FRAME_ZOOM_MAX, type Frame } from "../model/style.js";

/** Tempo parado em cima do lugar até a mídia encaixar. */
export const DWELL_MS = 500;
/** Andou mais que isso antes de encaixar: ainda está passando por cima, a contagem recomeça. */
const STILL = 5;
/** Andou mais que isso já encaixada: sai da moldura e volta a seguir o ponteiro (parar de novo encaixa de novo). */
const LEAVE = 12;

export interface Dwell {
  key: string;
  ready: boolean;
  x: number;
  y: number;
}

/** O ponteiro continua "parado" no mesmo lugar (`true`), ou a contagem recomeça daqui (`false`)? */
export const staysPut = (
  cur: Dwell | null,
  key: string,
  x: number,
  y: number
): boolean =>
  cur !== null &&
  cur.key === key &&
  Math.hypot(x - cur.x, y - cur.y) <= (cur.ready ? LEAVE : STILL);

export interface Rect {
  height: number;
  left: number;
  top: number;
  width: number;
}

/** A foto inteira (também o que a moldura corta), nas medidas do lugar: o enquadramento `frame` a enche com `z`, `x`, `y`. */
export function wholePhoto(
  slot: { h: number; w: number },
  photo: { h: number; w: number },
  f: Frame
): Rect {
  const fit = Math.max(slot.w / photo.w, slot.h / photo.h) * f.z;
  const width = photo.w * fit;
  const height = photo.h * fit;
  return {
    height,
    left: (slot.w - width) / 2 + (f.x * (width - slot.w)) / 200,
    top: (slot.h - height) / 2 + (f.y * (height - slot.h)) / 200,
    width,
  };
}

const unit = (n: number) => Math.max(-100, Math.min(100, n));

/**
 * Puxou um canto da foto (`sx`/`sy`: -1 = esquerda/cima, 1 = direita/baixo) por `dx`,`dy`: ela cresce ou diminui na
 * proporção dela, com o canto oposto parado, sem deixar a moldura vazia.
 */
export function pullPhoto(
  slot: { h: number; w: number },
  photo: { h: number; w: number },
  from: Frame,
  corner: { sx: -1 | 1; sy: -1 | 1 },
  dx: number,
  dy: number
): Frame {
  const r = wholePhoto(slot, photo, from);
  const along =
    (corner.sx * dx * r.width + corner.sy * dy * r.height) /
    (r.width ** 2 + r.height ** 2);
  const z = Math.max(1, Math.min(FRAME_ZOOM_MAX, from.z * (1 + along)));
  const width = (r.width / from.z) * z;
  const height = (r.height / from.z) * z;
  const left = corner.sx === 1 ? r.left : r.left + r.width - width;
  const top = corner.sy === 1 ? r.top : r.top + r.height - height;
  const spareX = width - slot.w;
  const spareY = height - slot.h;
  return {
    ...from,
    x: spareX > 0.5 ? unit(((left + spareX / 2) * 200) / spareX) : 0,
    y: spareY > 0.5 ? unit(((top + spareY / 2) * 200) / spareY) : 0,
    z,
  };
}
