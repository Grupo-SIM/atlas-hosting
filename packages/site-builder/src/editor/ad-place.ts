import { ownText } from "./dom-tree.js";
import { leaves, pathIn, settle } from "./seat-suggest.js";

/**
 * Contas do canvas para os espaços de anúncio que o admin master coloca (`blocks/ad-space.tsx`): depois de qual
 * parágrafo o anúncio entra e se o retângulo grande cabe no lugar do quadrado.
 */

/** Texto corrido (e não um botão, um selo ou o nome de um menu). */
const PROSE = 60;

/**
 * O parágrafo do bloco mais perto do ponto (o fim dele, na altura): o anúncio entra logo depois. Sem ponto, o do meio
 * do bloco. `null` = o bloco não tem texto que dê para abrir espaço embaixo.
 */
export function textAnchor(
  host: HTMLElement,
  point?: { x: number; y: number }
): string | null {
  const h = host.getBoundingClientRect();
  const at = point ?? { x: h.left + h.width / 2, y: h.top + h.height / 2 };
  const texts = leaves(host).filter(
    el => ownText(el) && !el.closest("a,button")
  );
  const prose = texts.filter(el => (el.textContent ?? "").length >= PROSE);
  const far = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return (
      Math.abs(r.bottom - at.y) + Math.max(r.left - at.x, at.x - r.right, 0)
    );
  };
  for (const el of (prose.length ? prose : texts).sort(
    (a, b) => far(a) - far(b)
  )) {
    const box = settle(el, host);
    const path = box && pathIn(box, host);
    if (path) return path;
  }
  return null;
}

interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}
const over = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;

/** O 1º de dois quadrados juntos: vira o retângulo mesmo sem altura para os 300 × 600 (fica no lugar do par). */
export const leadsPair = (ad: HTMLElement): boolean =>
  Boolean(ad.closest(".sb-adspace[data-pair]")) &&
  !ad.closest(".sb-adspace-in");

/**
 * O retângulo grande (300 × 600) cabe no lugar deste quadrado? Dentro do bloco e sem cobrir texto, botão ou foto que o
 * quadrado (ou o par) não cobria. Fora dos espaços do master, quem decide é a coluna do template (`true`).
 */
export function tallRoom(ad: HTMLElement): boolean {
  const space = ad.closest<HTMLElement>(".sb-adspace");
  if (!space) return true;
  const item = ad.closest<HTMLElement>(".sb-adspace-i") ?? ad;
  const r = item.getBoundingClientRect();
  const bottom = r.top + r.width * 2;
  const rest = item.closest<HTMLElement>(".sb-adspace-in");
  if (rest && getComputedStyle(rest).position === "absolute")
    return bottom <= rest.getBoundingClientRect().bottom + 2;
  const wrap = space.closest<HTMLElement>(".sb-free");
  // No fluxo da página (ou junto de um item, no aparelho): o que vem depois desce.
  if (!wrap || getComputedStyle(wrap).position !== "absolute") return true;
  if (wrap.hasAttribute("data-sb-seated")) return true;
  const host = wrap.parentElement;
  if (!host || bottom > host.getBoundingClientRect().bottom + 2) return false;
  const now = space.getBoundingClientRect();
  if (bottom <= now.bottom + 2) return true;
  const grown = { bottom, left: r.left, right: r.right, top: now.bottom };
  const loose = [...host.querySelectorAll<HTMLElement>(".sb-free")].filter(
    el => el !== wrap
  );
  return ![...leaves(host), ...loose].some(el => {
    const q = el.getBoundingClientRect();
    return over(q, grown) && !over(q, now);
  });
}
