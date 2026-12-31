/**
 * Ícones dentro do site: reconhecer (SVG do template, imagem pequena ou desenho feito pelo CSS), achar o que está perto
 * do ponteiro e ler a cor e o giro de agora, para a troca pela biblioteca (`iconCss`, `iconPos: "in"`) sair igual.
 */
import { parseCssColor } from "./live-colors.js";

/** Maior lado (px do site) para uma imagem ou um desenho do CSS contar como ícone. */
const ICON_MAX = 120;
/** Folga em volta do ícone, em px da tela: o clique perto dele pega ele, e não a caixa de trás. */
const NEAR = 10;

const DRAWING = /url\(/i;
const drawn = (cs: CSSStyleDeclaration) =>
  [cs.maskImage, cs.webkitMaskImage, cs.backgroundImage].some(
    v => Boolean(v) && DRAWING.test(v)
  );

const smallBox = (el: HTMLElement) => {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  return w >= 6 && h >= 6 && w <= ICON_MAX && h <= ICON_MAX;
};

/** Caixinha vazia que o CSS do template pinta com um desenho (`mask` ou `background` com `url()`): na tela é um ícone. */
export function isDrawnIcon(el: Element): boolean {
  if (!(el instanceof HTMLElement) || el.childElementCount) return false;
  if (el.matches("img,video,iframe,canvas,input,textarea,select,a,button"))
    return false;
  if ((el.textContent ?? "").trim() || !smallBox(el)) return false;
  return (
    drawn(getComputedStyle(el)) ||
    ["::before", "::after"].some(p => {
      const cs = getComputedStyle(el, p);
      return cs.content !== "none" && drawn(cs);
    })
  );
}

/** Maior lado de uma foto comum (PNG, JPG) para contar como ícone: maior que isso já é uma miniatura. */
const PHOTO_MAX = 72;

/** Imagem pequena: pode ser trocada por um ícone da biblioteca. */
export const isIconImage = (el: Element): boolean =>
  el instanceof HTMLImageElement &&
  smallBox(el) &&
  (/\.svg(\?|$)|^data:image\/svg/i.test(el.currentSrc || el.src) ||
    Math.max(el.offsetWidth, el.offsetHeight) <= PHOTO_MAX);

/** O `<svg>` de fora (o ícone inteiro). */
const outerSvg = (el: Element) =>
  el instanceof SVGSVGElement && !el.parentElement?.closest("svg");

/** O ponto está sobre as letras de um texto do próprio elemento (e não só na linha dele, ao lado do ícone). */
function overText(el: Element, x: number, y: number): boolean {
  const range = el.ownerDocument.createRange();
  for (const n of el.childNodes) {
    if (n.nodeType !== Node.TEXT_NODE || !(n.textContent ?? "").trim())
      continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects())
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
        return true;
  }
  return false;
}

/**
 * Ícone a poucos pixels do ponteiro quando o que está sob ele é só uma caixa. O desenho de uma seta tem 20 ou 30 px:
 * errar por pouco selecionava a área inteira atrás dela. Texto, link, botão e mídia continuam sendo o que se clicou.
 */
export function iconNear(
  target: Element,
  x: number,
  y: number
): HTMLElement | null {
  if (target.closest("svg,img,video,iframe,a,button,input,textarea,select"))
    return null;
  const block = target.closest("[data-block-id]");
  if (!block || overText(target, x, y)) return null;
  let best: HTMLElement | null = null;
  let bestAt = NEAR;
  for (const el of block.querySelectorAll<HTMLElement>("svg,img,i,span,div")) {
    const r = el.getBoundingClientRect();
    const away = Math.hypot(
      Math.max(r.left - x, 0, x - r.right),
      Math.max(r.top - y, 0, y - r.bottom)
    );
    if (away > bestAt || !r.width || !r.height) continue;
    if (r.width > ICON_MAX * 1.5 || r.height > ICON_MAX * 1.5) continue;
    if (!(outerSvg(el) || isIconImage(el) || isDrawnIcon(el))) continue;
    // Dentro de link ou botão, perto do ícone é o link que se quer.
    if (el.closest("a,button") || getComputedStyle(el).visibility === "hidden")
      continue;
    best = el;
    bestAt = away;
  }
  return best;
}

const SHAPES = "path,circle,ellipse,rect,line,polyline,polygon,text";

/** Cor com que o ícone aparece quando não é a do texto (`fill` fixo do template, degradê): hex. */
function iconPaint(el: Element): string | undefined {
  if (!(el instanceof SVGSVGElement)) return undefined;
  const color = parseCssColor(getComputedStyle(el).color)?.hex;
  for (const shape of el.querySelectorAll(SHAPES)) {
    if (shape.closest("defs,clipPath,mask")) continue;
    const cs = getComputedStyle(shape);
    for (const paint of [cs.fill, cs.stroke]) {
      if (!paint || paint === "none") continue;
      const id = /url\(["']?#([^"')]+)/.exec(paint)?.[1];
      const stop = id
        ? el.ownerDocument.getElementById(id)?.querySelector("stop")
        : null;
      const found = parseCssColor(
        stop ? getComputedStyle(stop).stopColor : paint
      );
      if (!found || found.alpha < 0.05) continue;
      return found.hex === color ? undefined : found.hex;
    }
  }
  return undefined;
}

const angleOf = (el: Element): number => {
  const cs = getComputedStyle(el);
  const m = /^matrix\(([^)]+)\)/.exec(cs.transform);
  const [a = 1, b = 0] = (m?.[1] ?? "").split(",").map(Number);
  const own = Number.parseFloat(cs.rotate);
  return (
    (m ? (Math.atan2(b, a) * 180) / Math.PI : 0) +
    (Number.isFinite(own) ? own : 0)
  );
};

/** Giro (graus) que o template dá ao ícone: a seta para a direita girada para virar diagonal, por exemplo. */
function iconTurn(el: Element): number {
  let turn = 0;
  let cur: Element | null = el;
  for (let i = 0; cur && i < 4; i++) {
    if (cur.hasAttribute("data-block-id")) break;
    turn += angleOf(cur);
    const up: Element | null = cur.parentElement;
    if (!up || up.childElementCount !== 1 || (up.textContent ?? "").trim())
      break;
    cur = up;
  }
  const t = ((Math.round(turn) % 360) + 540) % 360;
  return t - 180;
}

export interface IconLook {
  paint?: string;
  /** Pode trocar o desenho por um da biblioteca. */
  swap: boolean;
  turn?: number;
}

/** É um ícone cujo desenho dá para trocar. A cena parada do Magma não conta: no site ela é outra, em 3D. */
const isIcon = (el: Element): boolean =>
  (outerSvg(el) || isIconImage(el) || isDrawnIcon(el)) &&
  !el.closest("[data-mm-still]");

/**
 * O ícone que "Trocar ícone" muda com `el` selecionado: ele mesmo, ou o único de dentro de um link, botão ou caixinha
 * sem texto (o clique ali pega o link, não o desenho).
 */
export function iconToSwap(el: Element): Element | null {
  if (isIcon(el)) return el;
  const small =
    el instanceof HTMLElement && smallBox(el) && !(el.textContent ?? "").trim();
  if (!(small || el.matches("a,button"))) return null;
  const inside = Array.from(el.querySelectorAll("svg,img,i,span,div")).filter(
    e => isIcon(e) && e.checkVisibility()
  );
  return inside.length === 1 ? (inside[0] ?? null) : null;
}

/** O que o painel precisa saber para trocar o ícone; `undefined` quando o item não é um ícone. */
export function iconLook(el: Element): IconLook | undefined {
  if (!isIcon(el)) return undefined;
  return { paint: iconPaint(el), swap: true, turn: iconTurn(el) || undefined };
}
