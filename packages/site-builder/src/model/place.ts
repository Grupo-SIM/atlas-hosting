import { z } from "zod";

/**
 * Item solto dentro de um bloco, como no Canva: uma imagem ou um vídeo que fica por cima do bloco, onde foi solto.
 * `x` e `w` são % da largura do bloco; `y` é % da altura. Na tela larga o item fica nessa posição; no celular e no
 * tablet ele entra no fluxo, na largura da tela (nunca cobre texto nem sai da tela): antes do conteúdo do bloco se
 * estava na metade de cima (`y` < 50), depois se estava na de baixo.
 */
export interface Place {
  w: number;
  x: number;
  y: number;
}

export const PLACE_LIMITS = {
  w: [2, 100],
  x: [-50, 150],
  y: [-50, 400],
} as const;

export const placeSchema = z.object({
  w: z.number().min(PLACE_LIMITS.w[0]).max(PLACE_LIMITS.w[1]),
  x: z.number().min(PLACE_LIMITS.x[0]).max(PLACE_LIMITS.x[1]),
  y: z.number().min(PLACE_LIMITS.y[0]).max(PLACE_LIMITS.y[1]),
});

const fit = (v: number, [min, max]: readonly [number, number]) =>
  Math.round(Math.min(max, Math.max(min, v)) * 10) / 10;

/** Posição válida (números dentro dos limites, uma casa decimal) ou `undefined` se não dá para aproveitar. */
export function cleanPlace(raw: unknown): Place | undefined {
  if (!(raw && typeof raw === "object")) return undefined;
  const { w, x, y } = raw as Record<string, unknown>;
  const ok = [w, x, y].every(n => typeof n === "number" && Number.isFinite(n));
  if (!ok) return undefined;
  return {
    w: fit(w as number, PLACE_LIMITS.w),
    x: fit(x as number, PLACE_LIMITS.x),
    y: fit(y as number, PLACE_LIMITS.y),
  };
}

/** Largura padrão (% do bloco) de um item novo. */
export const DROP_WIDTH = 30;

/**
 * Onde o item entra ao ser solto: centrado no ponto do mouse e sem passar das bordas do bloco. `ratio` é altura ÷
 * largura do item (para centrar na vertical também); sem ela, usa 9/16.
 */
export function dropPlace(
  point: { x: number; y: number },
  host: { height: number; left: number; top: number; width: number },
  width = DROP_WIDTH,
  ratio = 9 / 16
): Place {
  const w = Math.min(width, 100);
  const hPct =
    host.height > 0
      ? ((host.width * (w / 100) * ratio) / host.height) * 100
      : 0;
  const px = host.width > 0 ? ((point.x - host.left) / host.width) * 100 : 50;
  const py = host.height > 0 ? ((point.y - host.top) / host.height) * 100 : 0;
  const x = Math.min(100 - w, Math.max(0, px - w / 2));
  const y = Math.max(0, Math.min(Math.max(0, 100 - hPct), py - hPct / 2));
  return cleanPlace({ w, x, y }) as Place;
}

/** Desloca a posição por (dx, dy) em px, dado o tamanho do bloco em px. */
export function movePlace(
  place: Place,
  dx: number,
  dy: number,
  host: { height: number; width: number }
): Place {
  return cleanPlace({
    w: place.w,
    x: place.x + (host.width > 0 ? (dx / host.width) * 100 : 0),
    y: place.y + (host.height > 0 ? (dy / host.height) * 100 : 0),
  }) as Place;
}
