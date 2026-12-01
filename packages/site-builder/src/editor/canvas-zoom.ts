/**
 * Zoom do canvas do editor (pinça no trackpad ou na tela, Ctrl + roda do mouse). Sem zoom escolhido, o site cabe na
 * largura (`fitZoom`); com zoom, vale o escolhido, entre os limites. Só contas: o `SiteEditor` aplica.
 */

export const CANVAS_ZOOM_MIN = 0.1;
export const CANVAS_ZOOM_MAX = 3;

export const clampCanvasZoom = (z: number): number =>
  Math.min(CANVAS_ZOOM_MAX, Math.max(CANVAS_ZOOM_MIN, z));

/** Zoom que faz a largura do aparelho caber no canvas (nunca maior que 100%). */
export const fitZoom = (availW: number, devW: number): number =>
  Math.max(0.05, Math.min(1, (availW - 32) / devW));

/**
 * Zoom depois de um evento de roda com Ctrl (pinça do trackpad no Chrome/Edge/Firefox, ou Ctrl + roda do mouse).
 * A pinça manda passos pequenos (suave); a roda do mouse manda ~100 por clique, limitado para não pular demais.
 */
export function wheelZoom(current: number, deltaY: number): number {
  const step = Math.max(-50, Math.min(50, deltaY));
  return clampCanvasZoom(current * Math.exp(-step * 0.008));
}

/** Zoom da pinça com dois dedos: o do começo vezes quanto os dedos se afastaram. */
export function pinchZoom(
  startZoom: number,
  startDistance: number,
  distance: number
): number {
  if (!(startDistance > 0)) return clampCanvasZoom(startZoom);
  return clampCanvasZoom((startZoom * distance) / startDistance);
}

/**
 * Quanto rolar o canvas para o ponto sob a pinça (ou o cursor) continuar no mesmo lugar da tela depois do zoom.
 * `point` = o ponto na tela; `frameBefore`/`frameAfter` = canto do site na tela antes/depois do zoom.
 */
export function anchorScroll(args: {
  frameAfter: { left: number; top: number };
  frameBefore: { left: number; top: number };
  point: { x: number; y: number };
  zoomAfter: number;
  zoomBefore: number;
}): { dx: number; dy: number } {
  // O ponto do site (em px do site, sem zoom) que estava sob o dedo…
  const cx = (args.point.x - args.frameBefore.left) / args.zoomBefore;
  const cy = (args.point.y - args.frameBefore.top) / args.zoomBefore;
  // …fica aqui depois do zoom; rolar a diferença o traz de volta para baixo do dedo.
  return {
    dx: args.frameAfter.left + cx * args.zoomAfter - args.point.x,
    dy: args.frameAfter.top + cy * args.zoomAfter - args.point.y,
  };
}
