/** Faixa (px de tela) junto à borda do canvas onde o arrasto começa a rolar a página. */
export const EDGE = 56;
/** Velocidade máxima (px por quadro), com o ponteiro já fora do canvas. */
export const EDGE_MAX_SPEED = 28;

/**
 * Quanto rolar neste quadro com o ponteiro em `pos` num canvas de `start` a `end`: 0 longe das bordas, negativo perto
 * do começo e positivo perto do fim — mais rápido quanto mais fundo na faixa (ou além dela).
 */
export function edgeSpeed(
  pos: number,
  start: number,
  end: number,
  edge = EDGE,
  max = EDGE_MAX_SPEED
): number {
  if (end - start <= edge * 2) return 0;
  if (pos < start + edge)
    return -Math.min(max, Math.ceil((start + edge - pos) / 4));
  if (pos > end - edge)
    return Math.min(max, Math.ceil((pos - (end - edge)) / 4));
  return 0;
}

export interface EdgeScroll {
  /** Onde o ponteiro está agora (coordenadas de tela). */
  at(x: number, y: number): void;
  /** Quanto o canvas rolou desde o começo do arrasto: some ao deslocamento do ponteiro para o item não ficar para trás. */
  scrolled(): { x: number; y: number };
  stop(): void;
}

/**
 * Rolagem automática enquanto arrasta: com o ponteiro perto da borda de cima/baixo (ou dos lados, com zoom) o canvas
 * rola sozinho. `onScroll` roda a cada rolagem (esta ou a da roda do mouse) para o item acompanhar a página.
 */
export function edgeScroll(
  sc: HTMLElement | null,
  onScroll: () => void
): EdgeScroll {
  const x0 = sc?.scrollLeft ?? 0;
  const y0 = sc?.scrollTop ?? 0;
  let pt: { x: number; y: number } | null = null;
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!(sc && pt)) return;
    const r = sc.getBoundingClientRect();
    const vy = edgeSpeed(pt.y, r.top, r.bottom);
    const vx = edgeSpeed(pt.x, r.left, r.right);
    if (vy) sc.scrollTop += vy;
    if (vx) sc.scrollLeft += vx;
  };
  sc?.addEventListener("scroll", onScroll, { passive: true });
  return {
    at(x, y) {
      pt = { x, y };
      if (!raf) raf = requestAnimationFrame(loop);
    },
    scrolled: () =>
      sc ? { x: sc.scrollLeft - x0, y: sc.scrollTop - y0 } : { x: 0, y: 0 },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      pt = null;
      sc?.removeEventListener("scroll", onScroll);
    },
  };
}

/**
 * As guias de encaixe vêm em coordenadas de tela do começo do arrasto (como as linhas de encaixe); depois que o
 * canvas rolou, elas aparecem deslocadas do que rolou.
 */
export const scrolledGuides = (
  gx: number | undefined,
  gy: number | undefined,
  s: { x: number; y: number }
): [number | undefined, number | undefined] => [
  gx === undefined ? undefined : gx - s.x,
  gy === undefined ? undefined : gy - s.y,
];
