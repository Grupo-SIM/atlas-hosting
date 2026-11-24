/**
 * Mover itens livremente no canvas. A posição é o deslocamento CSS `translate: Xpx Ypx` guardado no
 * estilo do bloco (ou do elemento): não mexe no fluxo da página e vale para qualquer template.
 */

export interface Offset {
  x: number;
  y: number;
}

const TRANSLATE = /^(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px$/;

export function parseTranslate(value: unknown): Offset {
  const m = TRANSLATE.exec(String(value ?? "").trim());
  return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 0, y: 0 };
}

export const formatTranslate = (o: Offset): string =>
  `${Math.round(o.x)}px ${Math.round(o.y)}px`;

/** Linhas (em px de tela) às quais o item "gruda": bordas e centros dos vizinhos. */
export interface SnapLines {
  xs: number[];
  ys: number[];
}

const MIN_SIZE = 8;
const MAX_NODES = 400;

export function collectSnapLines(
  frame: HTMLElement,
  block: HTMLElement,
  draggedItems: HTMLElement | HTMLElement[],
  /** Parte do canvas à vista: os itens de dentro dos outros blocos que estão nela também valem (como no Canva). */
  view?: { bottom: number; top: number }
): SnapLines {
  const dragged = Array.isArray(draggedItems) ? draggedItems : [draggedItems];
  const related = (el: HTMLElement) =>
    dragged.some(d => el === d || d.contains(el) || el.contains(d));
  const xs = new Set<number>();
  const ys = new Set<number>();
  const add = (r: DOMRect) => {
    for (const x of [r.left, r.left + r.width / 2, r.right])
      xs.add(Math.round(x * 2) / 2);
    for (const y of [r.top, r.top + r.height / 2, r.bottom])
      ys.add(Math.round(y * 2) / 2);
  };

  // A página inteira (bordas e centro) e os outros blocos.
  add(frame.getBoundingClientRect());
  for (const b of Array.from(
    frame.querySelectorAll<HTMLElement>(".sb-block")
  )) {
    if (b === block || dragged.some(d => b.contains(d))) continue;
    const r = b.getBoundingClientRect();
    if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) add(r);
  }
  // Itens dos outros blocos à vista: alinhar com o que está em cima ou embaixo.
  if (view) {
    let budget = MAX_NODES * 2;
    for (const b of Array.from(
      frame.querySelectorAll<HTMLElement>(".sb-block")
    )) {
      if (budget <= 0) break;
      if (b === block || b.contains(block) || block.contains(b)) continue;
      const br = b.getBoundingClientRect();
      if (br.bottom < view.top || br.top > view.bottom) continue;
      for (const el of Array.from(b.querySelectorAll<HTMLElement>("*"))) {
        if (budget-- <= 0) break;
        if (related(el) || ["STYLE", "SCRIPT", "LINK"].includes(el.tagName))
          continue;
        const r = el.getBoundingClientRect();
        if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) add(r);
      }
    }
  }
  // A borda de conteúdo do template (até onde vai o conteúdo) sempre vale.
  const content = contentBounds(dragged[0] ?? block, frame);
  if (content) {
    xs.add(Math.round(content.left * 2) / 2);
    xs.add(Math.round(content.right * 2) / 2);
  }
  // Os itens do mesmo bloco, exceto os arrastados e quem os contém ou está dentro deles.
  const nodes = Array.from(block.querySelectorAll<HTMLElement>("*")).slice(
    0,
    MAX_NODES
  );
  for (const el of nodes) {
    if (related(el)) continue;
    if (["STYLE", "SCRIPT", "LINK"].includes(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) add(r);
  }
  return { xs: [...xs], ys: [...ys] };
}

interface Snapped {
  dx: number;
  dy: number;
  /** Posição (px de tela) da guia vertical/horizontal, quando encaixou. */
  gx?: number;
  gy?: number;
}

function best(
  edges: number[],
  delta: number,
  targets: number[],
  threshold: number
): { delta: number; guide?: number } {
  let pick: { diff: number; guide: number } | undefined;
  for (const edge of edges) {
    for (const t of targets) {
      const diff = t - (edge + delta);
      if (
        Math.abs(diff) <= threshold &&
        (!pick || Math.abs(diff) < Math.abs(pick.diff))
      )
        pick = { diff, guide: t };
    }
  }
  return pick ? { delta: delta + pick.diff, guide: pick.guide } : { delta };
}

/** Ajusta o deslocamento (px de tela) para encaixar nas bordas/centros próximos. */
export function snap(
  rect: { height: number; left: number; top: number; width: number },
  dx: number,
  dy: number,
  lines: SnapLines,
  threshold = 6
): Snapped {
  const sx = best(
    [rect.left, rect.left + rect.width / 2, rect.left + rect.width],
    dx,
    lines.xs,
    threshold
  );
  const sy = best(
    [rect.top, rect.top + rect.height / 2, rect.top + rect.height],
    dy,
    lines.ys,
    threshold
  );
  return { dx: sx.delta, dy: sy.delta, gx: sx.guide, gy: sy.guide };
}

/**
 * Borda de conteúdo do template em volta do item: o contêiner centralizado mais largo que é mais estreito que a
 * página (a "largura do site", ex. `min(1190px, 100% - 32px)`). Vale em qualquer tela, porque é medida na hora.
 * `null` quando o item não está dentro de nenhum (bloco de ponta a ponta).
 */
export function contentBounds(
  el: HTMLElement,
  frame: HTMLElement
): { left: number; right: number } | null {
  const f = frame.getBoundingClientRect();
  let best: { left: number; right: number; width: number } | null = null;
  for (let p = el.parentElement; p && p !== frame; p = p.parentElement) {
    const r = p.getBoundingClientRect();
    if (r.width < 120 || r.width > f.width - 16) continue;
    const gapL = r.left - f.left;
    const gapR = f.right - r.right;
    if (Math.abs(gapL - gapR) > 2) continue;
    if (!best || r.width > best.width)
      best = { left: r.left, right: r.right, width: r.width };
  }
  return best ? { left: best.left, right: best.right } : null;
}

/** Borda que anda ao redimensionar: posição na tela = `base + slope * tamanho`. */
export interface MovingEdge {
  base: number;
  slope: number;
}

/**
 * Tamanho que faz uma das bordas que andam encostar na guia mais próxima (até `threshold` px de tela).
 * Devolve o tamanho (igual, se nada perto) e onde fica a guia.
 */
export function snapSize(
  size: number,
  edges: MovingEdge[],
  lines: number[],
  threshold = 6
): { guide?: number; size: number } {
  let pick: { diff: number; guide: number; size: number } | undefined;
  for (const e of edges) {
    if (!e.slope) continue;
    const at = e.base + e.slope * size;
    for (const t of lines) {
      const diff = Math.abs(t - at);
      if (diff <= threshold && (!pick || diff < pick.diff))
        pick = { diff, guide: t, size: (t - e.base) / e.slope };
    }
  }
  return pick ? { guide: pick.guide, size: pick.size } : { size };
}
