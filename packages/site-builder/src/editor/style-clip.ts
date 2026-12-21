import type { Fx } from "../model/fx.js";
import { isStyleEntry } from "../model/style.js";

/**
 * "Copiar estilo" / "Colar estilo" (como o do WordPress/Elementor e o do Canva): o visual de um item — cores,
 * degradê, fonte, tamanho e peso da letra, espaçamentos do texto, borda, cantos, sombra, preenchimento, opacidade,
 * cores ao passar o mouse e efeitos — vai para outro item. Posição e tamanho do item (largura, altura, arrasto, escala,
 * camadas) não vão: o item que recebe fica onde e do tamanho que estava.
 */
export const STYLE_CLIP_KEY = "sbe-style-clip";

/** Propriedades de estilo que o "Colar estilo" grava (e tira do item que recebe, quando o copiado não tem). */
export const STYLE_COPY_KEYS = [
  "animation",
  "backdropFilter",
  "background",
  "borderColor",
  "borderRadius",
  "borderStyle",
  "borderWidth",
  "boxShadow",
  "color",
  "filter",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "hoverBackground",
  "hoverBorderColor",
  "hoverColor",
  "letterSpacing",
  "lineHeight",
  "opacity",
  "padding",
  "textAlign",
  "textDecoration",
  "textShadow",
  "textTransform",
] as const;

/** Efeitos que vão junto (passar o mouse, entrada). Contador de números e efeito "em cada filho" dependem do conteúdo. */
export const FX_COPY_KEYS = [
  "delay",
  "enter",
  "enterMobile",
  "enterMs",
  "enterTablet",
  "hover",
  "hoverMs",
  "loop",
  "tiltGlare",
  "tiltMax",
] as const satisfies readonly (keyof Fx)[];

type StyleMap = Record<string, string | number>;

export interface StyleClip {
  /** Nome do item de onde o estilo veio (aparece no botão "Colar estilo"). */
  from: string;
  fx?: Partial<Fx>;
  style: StyleMap;
}

/** Leitura de `getComputedStyle` (só o que o visual usa; nos testes, um objeto simples). */
export type LiveCss = Pick<CSSStyleDeclaration, "getPropertyValue">;

/** "1px 1px 1px 1px" → "1px"; lados diferentes ficam na ordem do CSS (cima, direita, baixo, esquerda). */
const sides = (css: LiveCss, name: (side: string) => string): string => {
  const v = ["top", "right", "bottom", "left"].map(s =>
    css.getPropertyValue(name(s)).trim()
  );
  return v.every(x => x === v[0]) ? (v[0] ?? "") : v.join(" ");
};

const corners = (css: LiveCss): string => {
  const v = ["top-left", "top-right", "bottom-right", "bottom-left"].map(c =>
    css.getPropertyValue(`border-${c}-radius`).trim()
  );
  return v.every(x => x === v[0]) ? (v[0] ?? "") : v.join(" ");
};

/**
 * O visual que o item mostra agora (inclusive o que vem do template, que não está gravado no item). Imagem de fundo
 * com arquivo (`url(...)`) não entra: num botão ou texto ela ficaria cortada; degradê entra.
 */
export function readLiveLook(css: LiveCss): StyleMap {
  const get = (p: string) => css.getPropertyValue(p).trim();
  const out: StyleMap = {};
  const image = get("background-image");
  const gradient = image.includes("gradient(") && !image.includes("url(");
  const clipText =
    get("background-clip") === "text" ||
    get("-webkit-background-clip") === "text";
  if (clipText && gradient) {
    // Texto em degradê: o degradê é a cor do texto (como o "Texto" do painel grava).
    out.color = image;
  } else {
    out.color = get("color");
    if (gradient) out.background = image;
    else if (image === "none" || !image)
      out.background = get("background-color");
  }
  for (const [key, prop] of [
    ["fontFamily", "font-family"],
    ["fontStyle", "font-style"],
    ["fontWeight", "font-weight"],
    ["textTransform", "text-transform"],
    ["textShadow", "text-shadow"],
    ["boxShadow", "box-shadow"],
    ["filter", "filter"],
    ["backdropFilter", "backdrop-filter"],
  ] as const) {
    const v = get(prop);
    if (v) out[key] = v;
  }
  const deco = get("text-decoration-line");
  if (deco) out.textDecoration = deco;
  const letters = get("letter-spacing");
  if (letters) out.letterSpacing = letters;
  // Entre linhas como múltiplo da letra (acompanha o tamanho, como o painel grava); "normal" fica com o do item.
  const size = Number.parseFloat(get("font-size"));
  // Tamanho em número (px), como o painel e a barra gravam.
  if (size > 0) out.fontSize = Math.round(size * 10) / 10;
  const line = Number.parseFloat(get("line-height"));
  if (size > 0 && line > 0)
    out.lineHeight = Math.round((line / size) * 100) / 100;
  const align = get("text-align");
  if (align)
    out.textAlign =
      align === "start" ? "left" : align === "end" ? "right" : align;
  const opacity = Number.parseFloat(get("opacity"));
  if (Number.isFinite(opacity)) out.opacity = opacity;
  const padding = sides(css, s => `padding-${s}`);
  if (padding) out.padding = padding;
  const bw = sides(css, s => `border-${s}-width`);
  const bs = sides(css, s => `border-${s}-style`);
  const bc = sides(css, s => `border-${s}-color`);
  if (bw) out.borderWidth = bw;
  if (bs) out.borderStyle = bs;
  if (bc) out.borderColor = bc;
  const radius = corners(css);
  if (radius) out.borderRadius = radius;
  return out;
}

/**
 * Monta o estilo copiado: o que a tela mostra com o que está gravado no item por cima (o gravado é a fonte de
 * verdade: cor do tema como `var(...)`, degradê do texto, cores ao passar o mouse). Só valores que podem ser gravados.
 */
export function buildStyleClip(
  from: string,
  stored: Record<string, string | number | undefined> | undefined,
  live: StyleMap,
  fx?: Fx
): StyleClip {
  const style: StyleMap = {};
  for (const key of STYLE_COPY_KEYS) {
    const v = stored?.[key] ?? live[key];
    if (v !== undefined && v !== "" && isStyleEntry(key, v)) style[key] = v;
  }
  const copiedFx: Partial<Fx> = {};
  for (const key of FX_COPY_KEYS) {
    const v = fx?.[key];
    if (v !== undefined) (copiedFx as Record<string, unknown>)[key] = v;
  }
  return {
    from,
    ...(Object.keys(copiedFx).length ? { fx: copiedFx } : {}),
    style,
  };
}

/** Lê o estilo guardado (outra aba, outra página do editor); qualquer coisa estranha vira `null`. */
export function readStyleClip(raw: string | null): StyleClip | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const { from, fx, style } = data as Record<string, unknown>;
  if (typeof from !== "string" || !style || typeof style !== "object")
    return null;
  const clean: StyleMap = {};
  const keys = new Set<string>(STYLE_COPY_KEYS);
  for (const [k, v] of Object.entries(style as Record<string, unknown>))
    if (keys.has(k) && isStyleEntry(k, v)) clean[k] = v as string | number;
  const cleanFx: Partial<Fx> = {};
  if (fx && typeof fx === "object") {
    const allowed = new Set<string>(FX_COPY_KEYS);
    for (const [k, v] of Object.entries(fx as Record<string, unknown>))
      if (
        allowed.has(k) &&
        (typeof v === "string" ||
          typeof v === "number" ||
          typeof v === "boolean")
      )
        (cleanFx as Record<string, unknown>)[k] = v;
  }
  return {
    from: from.slice(0, 80),
    ...(Object.keys(cleanFx).length ? { fx: cleanFx } : {}),
    style: clean,
  };
}

/**
 * O que gravar no item que recebe: as propriedades copiadas, e as que o copiado não tem saem dele (senão uma cor
 * antiga só dele continuava valendo). O resto do item (tamanho, posição, link, texto) não muda.
 */
export function pasteStylePatch(clip: StyleClip): {
  fx: Partial<Record<keyof Fx, Fx[keyof Fx]>>;
  style: Record<string, string | number | undefined>;
} {
  const style: Record<string, string | number | undefined> = {};
  for (const key of STYLE_COPY_KEYS) style[key] = clip.style[key];
  const fx: Partial<Record<keyof Fx, Fx[keyof Fx]>> = {};
  for (const key of FX_COPY_KEYS) fx[key] = clip.fx?.[key];
  return { fx, style };
}
