import { type IconLook, iconLook } from "./icon-el.js";

/**
 * Cores que o elemento mostra de verdade no canvas (fundo e texto), lidas do DOM. O painel usa para mostrar de cara
 * a cor que já está lá (a do modelo, vinda do CSS do template), e não só o que o usuário definiu à mão.
 */
export interface LiveColors {
  /** Fundo visível, em hex (`#rrggbb`). */
  background?: string;
  /** De onde veio: o próprio elemento, um elemento de dentro que o cobre, ou o de fora. */
  backgroundFrom?: "inner" | "parent" | "self";
  /** O elemento tem imagem ou degradê de fundo (a cor fica por trás dela). */
  backgroundImage?: boolean;
  /** Degradê de fundo que o item mostra (`linear-gradient(…)` calculado), para pintar o quadradinho da cor. */
  backgroundCss?: string;
  /** Borda que o item mostra: largura dos 4 lados (`"1px 1px 1px 1px"`), tipo e cor (hex). Sem borda: vazio. */
  borderColor?: string;
  borderStyle?: string;
  borderWidth?: string;
  /** Raio dos 4 cantos (`"8px 8px 8px 8px"`); só quando algum não é zero. */
  borderRadius?: string;
  /** Cor do texto, em hex. */
  color?: string;
  /** Tamanho que o item tem no canvas (px do site, sem o zoom da tela). */
  height?: number;
  /** O item é um ícone: a cor e o giro dele, para trocar pelo da biblioteca. */
  icon?: IconLook;
  /** Preenchimento dos 4 lados (`"12px 24px 12px 24px"`); só quando algum não é zero. */
  padding?: string;
  width?: number;
}

/** Os 4 valores calculados num texto só, ou vazio quando todos são zero. */
function fourSides(values: string[]): string | undefined {
  const clean = values.map(v => {
    // Raio elíptico ("8px 4px") vale pelo 1º; decimais do navegador viram 1 casa.
    const m = /^(-?[\d.]+)(px|%)?/.exec(v.trim());
    return m ? `${Math.round(Number(m[1]) * 10) / 10}${m[2] ?? "px"}` : "0px";
  });
  return clean.some(v => Number.parseFloat(v) > 0)
    ? clean.join(" ")
    : undefined;
}

/** Borda, raio e preenchimento que o item mostra (vindo do template ou do estilo), lidos do estilo calculado. */
function liveBox(style: CSSStyleDeclaration): LiveColors {
  const out: LiveColors = {};
  const width = fourSides([
    style.borderTopWidth,
    style.borderRightWidth,
    style.borderBottomWidth,
    style.borderLeftWidth,
  ]);
  const kind = style.borderTopStyle;
  if (width && kind && kind !== "none" && kind !== "hidden") {
    out.borderWidth = width;
    out.borderStyle = kind;
    out.borderColor = parseCssColor(style.borderTopColor)?.hex;
  }
  out.borderRadius = fourSides([
    style.borderTopLeftRadius,
    style.borderTopRightRadius,
    style.borderBottomRightRadius,
    style.borderBottomLeftRadius,
  ]);
  out.padding = fourSides([
    style.paddingTop,
    style.paddingRight,
    style.paddingBottom,
    style.paddingLeft,
  ]);
  const w = Number.parseFloat(style.width);
  const h = Number.parseFloat(style.height);
  if (Number.isFinite(w) && w > 0) out.width = Math.round(w);
  if (Number.isFinite(h) && h > 0) out.height = Math.round(h);
  return out;
}

const GRADIENT = /gradient\(/i;

const hex2 = (n: number) =>
  Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, "0");

/**
 * Converte o que `getComputedStyle` devolve (`rgb()`, `rgba()` ou `color(srgb …)`, que é como o navegador mostra
 * `color-mix`) em hex + opacidade. Formato desconhecido → `undefined`.
 */
export function parseCssColor(
  css: string
): { alpha: number; hex: string } | undefined {
  const text = css.trim().toLowerCase();
  if (text === "transparent") return { alpha: 0, hex: "#000000" };
  const rgb =
    /^rgba?\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
      text
    );
  if (rgb) {
    const a = rgb[4] === undefined ? 1 : alphaOf(rgb[4]);
    return {
      alpha: a,
      hex: `#${hex2(Number(rgb[1]))}${hex2(Number(rgb[2]))}${hex2(Number(rgb[3]))}`,
    };
  }
  const srgb =
    /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(
      text
    );
  if (srgb) {
    const a = srgb[4] === undefined ? 1 : alphaOf(srgb[4]);
    return {
      alpha: a,
      hex: `#${hex2(Number(srgb[1]) * 255)}${hex2(Number(srgb[2]) * 255)}${hex2(Number(srgb[3]) * 255)}`,
    };
  }
  return undefined;
}

function alphaOf(raw: string): number {
  const n = raw.endsWith("%") ? Number.parseFloat(raw) / 100 : Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
}

/** Abaixo disto o fundo conta como "sem fundo" (véu quase invisível não é a cor do elemento). */
const MIN_ALPHA = 0.15;

function solidBackground(el: Element): string | undefined {
  const parsed = parseCssColor(getComputedStyle(el).backgroundColor);
  return parsed && parsed.alpha >= MIN_ALPHA ? parsed.hex : undefined;
}

/** O filho que cobre quase todo o elemento (ex.: o `<section>` dentro do wrapper do bloco). */
function coveringChild(el: Element): Element | undefined {
  const box = el.getBoundingClientRect();
  const area = box.width * box.height;
  if (area <= 0) return undefined;
  for (const child of Array.from(el.children)) {
    const r = child.getBoundingClientRect();
    if (r.width * r.height >= area * 0.9) return child;
  }
  return undefined;
}

/**
 * Lê as cores visíveis de `el`: o fundo é o do próprio elemento; se ele for transparente, o do filho que o cobre
 * (até 4 níveis) ou, por último, o do elemento de fora (até `root`). A cor do texto é a calculada do elemento.
 */
export function readLiveColors(el: Element, root: Element): LiveColors {
  const style = getComputedStyle(el);
  const text = parseCssColor(style.color);
  const image = style.backgroundImage;
  const out: LiveColors = {
    ...liveBox(style),
    backgroundCss: image && GRADIENT.test(image) ? image : undefined,
    backgroundImage: image !== "none" && image !== "" ? true : undefined,
    color: text?.hex,
    icon: iconLook(el),
  };

  const own = solidBackground(el);
  if (own) return { ...out, background: own, backgroundFrom: "self" };
  // Degradê no próprio item (botão laranja): é ele o fundo — a cor do elemento de fora enganava.
  if (out.backgroundCss) return { ...out, backgroundFrom: "self" };

  let inner: Element | undefined = el;
  for (let depth = 0; depth < 4 && inner; depth++) {
    inner = coveringChild(inner);
    const found = inner && solidBackground(inner);
    if (found) return { ...out, background: found, backgroundFrom: "inner" };
  }

  for (
    let node = el.parentElement;
    node && root.contains(node);
    node = node.parentElement
  ) {
    const found = solidBackground(node);
    if (found) return { ...out, background: found, backgroundFrom: "parent" };
  }
  return out;
}
