"use client";

/**
 * Onde a capa de um post aparece no site e em que proporção: desenha (escondido, na largura de computador) as
 * páginas em que o post entra — com o post já colocado e uma capa "marcador" — e mede cada lugar em que o
 * marcador aparece. Assim o "Ajustar imagem" mostra as proporções que os cartões daquele site usam de verdade
 * (cada template, e cada site customizado, tem as suas).
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";

/** Capa marcador: um SVG 3:1 que dá para achar no HTML. Cartão que segue a proporção da imagem fica 3:1 ("livre"). */
const MARK = "sbcovermark";
export const COVER_MARKER = `data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%223000%22%20height%3D%221000%22%20data-k%3D%22${MARK}%22%3E%3Crect%20width%3D%223000%22%20height%3D%221000%22%20fill%3D%22%23ccc%22%2F%3E%3C%2Fsvg%3E`;
const MARKER_RATIO = 3;

export interface CoverSlot {
  /** Proporção (largura / altura) do lugar; `null` = o cartão segue a proporção da imagem (qualquer uma serve). */
  ratio: number | null;
  /** Onde aparece (nome das páginas), sem repetir. */
  where: string[];
  /** Quantas vezes apareceu. */
  count: number;
  /** Maior área (px²) em que apareceu: o lugar maior (o cartão principal) vem primeiro. */
  area: number;
  /** Tamanho (px, na largura de computador) do maior lugar com essa proporção: o quadro do recorte usa esse. */
  h: number;
  w: number;
}

/**
 * Os dois cartões das páginas com Manchete, medidos na página dela: **em destaque** (o cartão grande) e **na lista**
 * (a foto pequena ao lado do título). `layout` é o modelo deste post: o cartão dele é o que recebe o recorte.
 */
export interface CoverCards {
  full: CoverSlot | null;
  layout: "full" | "small";
  small: CoverSlot | null;
}

const NAMED: [number, string][] = [
  [21 / 9, "21:9"],
  [2, "2:1"],
  [16 / 9, "16:9"],
  [16 / 10, "16:10"],
  [5 / 3, "5:3"],
  [3 / 2, "3:2"],
  [4 / 3, "4:3"],
  [5 / 4, "5:4"],
  [1, "1:1"],
  [4 / 5, "4:5"],
  [3 / 4, "3:4"],
  [2 / 3, "2:3"],
  [9 / 16, "9:16"],
];

/** Nome da proporção ("16:9"); medida que não bate com nenhuma conhecida vira "1,85:1". */
export function ratioName(ratio: number): string {
  const near = NAMED.find(([r]) => Math.abs(r - ratio) / r < 0.025);
  return near
    ? near[1]
    : `${(Math.round(ratio * 100) / 100).toString().replace(".", ",")}:1`;
}

/**
 * Junta as medidas: proporções parecidas (até 2,5%) contam como a mesma. Primeiro a do maior cartão (o principal,
 * ex.: a Manchete), depois as outras.
 */
export function groupSlots(
  measures: {
    area?: number;
    h?: number;
    ratio: number;
    w?: number;
    where: string;
  }[]
): CoverSlot[] {
  const out: CoverSlot[] = [];
  for (const m of measures) {
    const free = Math.abs(m.ratio - MARKER_RATIO) / MARKER_RATIO < 0.03;
    const ratio = free ? null : m.ratio;
    const same = out.find(s =>
      s.ratio === null || ratio === null
        ? s.ratio === ratio
        : Math.abs(s.ratio - ratio) / ratio < 0.025
    );
    const area = m.area ?? 0;
    const w = Math.round(m.w ?? 0);
    const h = Math.round(m.h ?? 0);
    if (same) {
      same.count++;
      same.area = Math.max(same.area, area);
      if (w * h > same.w * same.h) {
        same.w = w;
        same.h = h;
      }
      if (!same.where.includes(m.where)) same.where.push(m.where);
    } else out.push({ area, count: 1, h, ratio, w, where: [m.where] });
  }
  return out.sort((a, b) => b.area - a.area || b.count - a.count);
}

const frame = () => new Promise(r => requestAnimationFrame(() => r(null)));

/**
 * Mede os lugares da capa marcador nas páginas dadas (o `site` já com o post e a capa `COVER_MARKER`). Desenha fora
 * da tela, na largura de computador, e desmonta tudo no fim.
 */
export async function measureCoverSlots(
  site: Site,
  /** `card: false` (a página do próprio post): entra na lista, mas não conta para escolher a proporção inicial. */
  pages: { card?: boolean; label: string; path: string }[],
  width = 1280
): Promise<CoverSlot[]> {
  const host = document.createElement("div");
  // `sbe-post-frame`: mesma moldura da prévia do Novo post (as consultas de largura do site valem por ela).
  host.className = "sbe-post-frame";
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${width}px;visibility:hidden;pointer-events:none;contain:layout`;
  document.body.appendChild(host);
  const measures: {
    area: number;
    h: number;
    ratio: number;
    w: number;
    where: string;
  }[] = [];
  try {
    for (const page of pages) {
      const root = createRoot(host);
      flushSync(() =>
        root.render(
          <SiteRenderer frameQueries mode="edit" path={page.path} site={site} />
        )
      );
      await frame();
      await frame();
      const els = [
        ...host.querySelectorAll<HTMLElement>(`img[src*="${MARK}"]`),
        ...[...host.querySelectorAll<HTMLElement>("[style]")].filter(el =>
          (el.getAttribute("style") ?? "").includes(MARK)
        ),
      ];
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.width >= 40 && r.height >= 20)
          measures.push({
            area: page.card === false ? 0 : r.width * r.height,
            h: r.height,
            ratio: r.width / r.height,
            w: r.width,
            where: page.label,
          });
      }
      root.unmount();
    }
  } finally {
    host.remove();
  }
  return groupSlots(measures);
}
