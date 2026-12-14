/**
 * Modo claro/escuro do site ("Página inteira" → "Modo claro e escuro"). O template continua sendo desenhado no modo
 * dele (o "base"); o outro modo (o "alt") é uma camada de CSS por cima, ligada pelo atributo `data-sb-mode="alt"`
 * num ancestral da raiz `.sb` (o `<html>` no site publicado, a moldura na janela de edição das cores).
 *
 * A camada sai do próprio CSS do site: cada regra que pinta (cor, fundo, borda…) ganha uma cópia com a cor
 * invertida (`flipRgb`) e um atributo a mais no seletor, então a ordem e o peso das regras se mantêm. O que o
 * cliente ajustar no modo alt fica no tema (`altColors`: troca de uma cor do site por outra; `altEls`: cor de um
 * item) e não toca no modo base. Áreas com foto (`data-sb-keep`, marcadas pelo script) ficam com as cores originais.
 *
 * Tema: `colorMode` ("" = só o modo do template, "alt" = só o outro, "both" = os dois, com botão), `colorBase`
 * ("light"/"dark", medido no editor), `altColors` e `altEls` (JSON).
 */

export type ColorMode = "" | "alt" | "both";
export type ColorBase = "light" | "dark";

export const ALT_ATTR = "data-sb-mode";
export const KEEP_ATTR = "data-sb-keep";
const ALT = `[${ALT_ATTR}=alt]`;
const NOT_KEEP = `:not([${KEEP_ATTR}],[${KEEP_ATTR}] *)`;

export function colorModeOf(theme: Record<string, string>): ColorMode {
  const m = theme.colorMode;
  return m === "alt" || m === "both" ? m : "";
}

export function colorBaseOf(theme: Record<string, string>): ColorBase {
  return theme.colorBase === "dark" ? "dark" : "light";
}

/** Nome do outro modo (o que a camada desenha), para a interface. */
export const altNameOf = (base: ColorBase) =>
  base === "light" ? "escuro" : "claro";

const HEX = /^#[0-9a-f]{6}$/;

/** Trocas de cor do modo alt: cor do site (hex) → cor no outro modo (hex). */
export function altColorsOf(
  theme: Record<string, string>
): Record<string, string> {
  try {
    const raw = JSON.parse(theme.altColors || "{}") as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw))
      if (HEX.test(k) && typeof v === "string" && HEX.test(v)) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

/** Cor de um item no modo alt (letras, fundo, borda); `flat` tira o degradê do fundo. */
export interface AltEl {
  bg?: string;
  border?: string;
  color?: string;
  flat?: boolean;
}

const EL_KEY = /^[\w-]+\|(\d+(\.\d+)*)?$/;
const SAFE_COLOR =
  /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.]+%?\s*,?\s*[\d.]+%?\s*,?\s*[\d.]+%?\s*([,/]\s*[\d.]+%?\s*)?\))$/;

/** Cores por item do modo alt, chave `idDoBloco|caminho` (o mesmo caminho dos estilos por elemento). */
export function altElsOf(theme: Record<string, string>): Record<string, AltEl> {
  try {
    const raw = JSON.parse(theme.altEls || "{}") as Record<string, unknown>;
    const out: Record<string, AltEl> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (!(EL_KEY.test(k) && v && typeof v === "object")) continue;
      const el = v as Record<string, unknown>;
      const pick = (x: unknown) =>
        typeof x === "string" && SAFE_COLOR.test(x.trim())
          ? x.trim()
          : undefined;
      const item: AltEl = {
        bg: pick(el.bg),
        border: pick(el.border),
        color: pick(el.color),
        flat: el.flat === true ? true : undefined,
      };
      for (const key of Object.keys(item) as (keyof AltEl)[])
        if (item[key] === undefined) delete item[key];
      if (item.bg || item.border || item.color) out[k] = item;
    }
    return out;
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Cores

export interface Rgba {
  a: number;
  b: number;
  g: number;
  r: number;
}

const NAMED: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  darkgray: [169, 169, 169],
  darkgrey: [169, 169, 169],
  dimgray: [105, 105, 105],
  dimgrey: [105, 105, 105],
  gainsboro: [220, 220, 220],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  ivory: [255, 255, 240],
  lightgray: [211, 211, 211],
  lightgrey: [211, 211, 211],
  silver: [192, 192, 192],
  snow: [255, 250, 250],
  white: [255, 255, 255],
  whitesmoke: [245, 245, 245],
};

/** Cores dentro de um valor de CSS: hex, rgb()/rgba(), hsl()/hsla() e os nomes de cinza (`white`, `black`…). */
const COLOR_RE = new RegExp(
  `#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\\w-])|(?:rgba?|hsla?)\\([^()]*\\)|(?<![\\w-])(?:${Object.keys(
    NAMED
  ).join("|")})(?![\\w-])`,
  "g"
);

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function num(part: string | undefined, scale: number): number | undefined {
  if (part === undefined) return undefined;
  const n = Number.parseFloat(part);
  if (!Number.isFinite(n)) return undefined;
  return part.trim().endsWith("%") ? (n / 100) * scale : n;
}

/** Cor de CSS → RGBA (0–255, alfa 0–1); o que não for cor fixa (`var()`, `currentColor`…) → `undefined`. */
export function parseColor(token: string): Rgba | undefined {
  const t = token.trim();
  const named = NAMED[t];
  if (named) return { a: 1, b: named[2], g: named[1], r: named[0] };
  if (t.startsWith("#")) {
    let h = t.slice(1);
    if (!/^[0-9a-fA-F]+$/.test(h) || ![3, 4, 6, 8].includes(h.length))
      return undefined;
    if (h.length <= 4)
      h = h
        .split("")
        .map(c => c + c)
        .join("");
    const byte = (i: number) => Number.parseInt(h.slice(i, i + 2), 16);
    return {
      a: h.length === 8 ? byte(6) / 255 : 1,
      b: byte(4),
      g: byte(2),
      r: byte(0),
    };
  }
  const m = /^(rgba?|hsla?)\(([^()]*)\)$/i.exec(t);
  if (!(m?.[1] && m[2] !== undefined) || /var\(|calc\(|from\s/i.test(m[2]))
    return undefined;
  const parts = m[2]
    .trim()
    .split(/\s*[,/]\s*|\s+/)
    .filter(Boolean);
  if (parts.length < 3) return undefined;
  const alpha = num(parts[3], 1) ?? 1;
  if (m[1].toLowerCase().startsWith("rgb")) {
    const [r, g, b] = [0, 1, 2].map(i => num(parts[i], 255));
    if (r === undefined || g === undefined || b === undefined) return undefined;
    return { a: clamp01(alpha), b, g, r };
  }
  const h = Number.parseFloat(parts[0] ?? "");
  const s = num(parts[1], 1);
  const l = num(parts[2], 1);
  if (!Number.isFinite(h) || s === undefined || l === undefined)
    return undefined;
  const [r, g, b] = hslToRgb(h, clamp01(s), clamp01(l));
  return { a: clamp01(alpha), b, g, r };
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === R) h = ((G - B) / d) % 6;
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, clamp01(s), l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hh = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const [r1, g1, b1] =
    hh < 1
      ? [c, x, 0]
      : hh < 2
        ? [x, c, 0]
        : hh < 3
          ? [0, c, x]
          : hh < 4
            ? [0, x, c]
            : hh < 5
              ? [x, 0, c]
              : [c, 0, x];
  const m = l - c / 2;
  return [r1, g1, b1].map(v => Math.round((v + m) * 255)) as [
    number,
    number,
    number,
  ];
}

const hex2 = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");

export const toHex = (c: { b: number; g: number; r: number }) =>
  `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;

/**
 * A cor no outro modo: a luz se inverte (branco vira quase preto e vice-versa), o tom fica. Quanto mais viva a cor
 * (croma), menos ela muda — o destaque do template continua reconhecível. Os extremos param antes do preto e do
 * branco puros (fundo escuro #0f0f0f, letras claras #fafafa).
 */
/** Para que modo a cor vai e se é cor de letra (ver `flipRgb`). */
export interface FlipDir {
  text?: boolean;
  toDark: boolean;
}

export function flipRgb(
  c: { b: number; g: number; r: number },
  dir?: FlipDir
): {
  b: number;
  g: number;
  r: number;
} {
  const [h, s, l] = rgbToHsl(c.r, c.g, c.b);
  const chroma = (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255;
  const k = 1 - 0.6 * chroma;
  let l2 = 0.06 + clamp01(l + (1 - 2 * l) * k) * 0.92;
  if (dir) {
    // Empurra para o modo de destino: no escuro, o que já era escuro (faixa escura, letra branca sobre ela) fica;
    // o resto inverte. Letra ganha contraste mínimo, mesmo sendo cor viva (o azul-marinho do logo).
    const darker = Math.min(l, l2);
    const lighter = Math.max(l, l2);
    if (dir.text)
      l2 = dir.toDark ? Math.max(lighter, 0.6) : Math.min(darker, 0.45);
    else l2 = dir.toDark ? darker : lighter;
    if (l2 === l) return { b: c.b, g: c.g, r: c.r };
  }
  const [r, g, b] = hslToRgb(h, s, l2);
  return { b, g, r };
}

/** Uma cor no outro modo, como texto de CSS (com a troca do cliente, se houver); `undefined` = não é cor fixa. */
export function flipColor(
  token: string,
  map: Record<string, string> = {},
  dir?: FlipDir
): string | undefined {
  const c = parseColor(token);
  if (!c) return undefined;
  const own = map[toHex(c)];
  const out = own ? (parseColor(own) ?? flipRgb(c, dir)) : flipRgb(c, dir);
  if (c.a >= 1) return toHex(out);
  return `rgba(${out.r},${out.g},${out.b},${Math.round(c.a * 1000) / 1000})`;
}

/** As cores fixas de um valor (hex minúsculo, sem alfa). */
export function colorsIn(value: string): string[] {
  if (/url\(/i.test(value)) return [];
  const out: string[] = [];
  for (const m of value.matchAll(COLOR_RE)) {
    const c = parseColor(m[0]);
    if (c) out.push(toHex(c));
  }
  return out;
}

/** Um valor com as cores trocadas para o outro modo; com imagem (`url()`) fica como está. */
export function flipValue(
  value: string,
  map: Record<string, string>,
  dir?: FlipDir
): string {
  if (/url\(/i.test(value)) return value;
  return value.replace(COLOR_RE, t => flipColor(t, map, dir) ?? t);
}

/** Propriedades de cor de letra: ganham o contraste mínimo do modo (`flipRgb`). */
const TEXT_PAINT = new Set(["caret-color", "color", "-webkit-text-fill-color"]);

const VAR_TEXT =
  /^(fg|text|txt|ink|color|title|heading|headings|muted|link|links|copy|body|label)$/;
const VAR_PAINT =
  /^(bg|bgs|background|surface|card|cards|panel|paper|base|line|lines|border|borders|stroke|divider|header|footer|nav|band|section|box|chip|tag|field|input|page|canvas)$/;

/**
 * Para que serve a variável, pelo nome (`--sb-fg` = letra, `--pt-card-bg` = fundo): a última parte que disser.
 * Sem pista, `undefined` — a cor só inverte, sem empurrar para o lado do modo.
 */
function varRole(name: string): "paint" | "text" | undefined {
  const parts = name.replace(/^--/, "").toLowerCase().split(/[-_]/);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i] ?? "";
    if (VAR_TEXT.test(p)) return "text";
    if (VAR_PAINT.test(p)) return "paint";
  }
  return undefined;
}

/** Variável que guarda uma cor (ou degradê) e não uma sombra, fonte ou medida. */
function colorVar(name: string, value: string): boolean {
  if (/shadow/i.test(name) || /url\(|["']/.test(value)) return false;
  const v = value.trim();
  if (/^(repeating-)?(linear|radial|conic)-gradient\(/i.test(v)) return true;
  const only = v.match(COLOR_RE);
  return Boolean(only && only.length === 1 && only[0] === v);
}

// ---------------------------------------------------------------------------------------------------------------
// CSS

/** Propriedades que pintam: entram na camada do outro modo (sombra não — sombra escura serve aos dois). */
const PAINT = new Set([
  "accent-color",
  "background",
  "background-color",
  "background-image",
  "border",
  "border-block",
  "border-block-color",
  "border-block-end",
  "border-block-end-color",
  "border-block-start",
  "border-block-start-color",
  "border-bottom",
  "border-bottom-color",
  "border-color",
  "border-inline",
  "border-inline-color",
  "border-inline-end",
  "border-inline-end-color",
  "border-inline-start",
  "border-inline-start-color",
  "border-left",
  "border-left-color",
  "border-right",
  "border-right-color",
  "border-top",
  "border-top-color",
  "caret-color",
  "color",
  "column-rule",
  "column-rule-color",
  "fill",
  "outline",
  "outline-color",
  "stroke",
  "text-decoration",
  "text-decoration-color",
  "text-emphasis-color",
  "-webkit-text-fill-color",
  "-webkit-text-stroke",
  "-webkit-text-stroke-color",
]);

/** Partes de `text` separadas por `sep` fora de parênteses, colchetes e aspas. */
function splitTop(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    else if (ch === sep && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out;
}

/** Posição onde começa o pseudo-elemento (`::before`…) do último seletor simples, ou o fim. */
function pseudoElementAt(sel: string): number {
  let depth = 0;
  let quote = "";
  let last = 0;
  for (let i = 0; i < sel.length; i++) {
    const ch = sel[i] as string;
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) last = i + 1;
  }
  const tail = sel.slice(last);
  const m = /::|:(before|after|first-line|first-letter)(?![\w-])/.exec(tail);
  return m ? last + m.index : sel.length;
}

/** Seletor da camada do outro modo: dentro de `[data-sb-mode=alt]` e fora das áreas com foto. */
function altSelector(sel: string, keep: boolean): string | undefined {
  const s = sel.trim();
  if (!s) return undefined;
  const root = /^(html|:root)(?![\w-])/.exec(s);
  if (root?.[1]) return `${root[1]}${ALT}${s.slice(root[1].length)}`;
  if (!keep) return `${ALT} ${s}`;
  const at = pseudoElementAt(s);
  return `${ALT} ${s.slice(0, at)}${NOT_KEEP}${s.slice(at)}`;
}

/** Fim do bloco `{…}` que abre em `open` (o índice do `}`), pulando aspas e comentários. */
function closeOf(css: string, open: number): number {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    const ch = css[i];
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 1;
    } else if (ch === '"' || ch === "'") {
      for (i++; i < css.length && css[i] !== ch; i++) if (css[i] === "\\") i++;
    } else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return css.length;
}

export interface AltOptions {
  /** Todas as declarações com `!important` (para vencer estilo inline). */
  important?: boolean;
  /** Fora das áreas com foto (`data-sb-keep`); padrão sim. */
  keep?: boolean;
  map: Record<string, string>;
  /** O outro modo é o escuro (template claro). */
  toDark?: boolean;
}

/** Opções da camada do outro modo de um tema: as trocas do cliente e para que lado vai. */
export const altOptionsOf = (theme: Record<string, string>): AltOptions => ({
  map: altColorsOf(theme),
  toDark: colorBaseOf(theme) === "light",
});

function altRule(sel: string, body: string, opts: AltOptions): string {
  if (body.includes("{")) return "";
  const decls: string[] = [];
  const resets: string[] = [];
  for (const raw of splitTop(body, ";")) {
    const at = raw.indexOf(":");
    if (at < 0) continue;
    const name = raw.slice(0, at).trim();
    let value = raw.slice(at + 1).trim();
    const important = /!\s*important\s*$/i.test(value);
    if (important) value = value.replace(/!\s*important\s*$/i, "").trim();
    const imp = important || opts.important ? "!important" : "";
    if (name.startsWith("--")) {
      if (!colorVar(name, value)) continue;
      const role = varRole(name);
      const next = flipValue(
        value,
        opts.map,
        role
          ? { text: role === "text", toDark: opts.toDark !== false }
          : undefined
      );
      // Igual também vai: a cópia de uma regra mais fraca não pode passar por cima desta.
      decls.push(`${name}:${next}${imp}`);
      resets.push(`${name}:${value}${imp}`);
      continue;
    }
    const prop = name.toLowerCase();
    if (!PAINT.has(prop)) continue;
    // Mesmo sem cor para trocar a declaração vai junto: a cópia de uma regra mais fraca não pode passar por cima.
    decls.push(
      `${prop}:${flipValue(value, opts.map, { text: TEXT_PAINT.has(prop), toDark: opts.toDark !== false })}${imp}`
    );
  }
  if (!decls.length) return "";
  const keep = opts.keep !== false;
  const sels = splitTop(sel, ",")
    .map(s => altSelector(s, keep))
    .filter(Boolean);
  if (!sels.length) return "";
  let css = `${sels.join(",")}{${decls.join(";")}}`;
  // A área com foto volta às variáveis do modo do template (as de dentro dela herdariam as trocadas).
  if (resets.length && keep) {
    const inside = splitTop(sel, ",")
      .map(s => s.trim())
      .filter(s => s && pseudoElementAt(s) === s.length)
      .map(s => `${ALT} ${s} [${KEEP_ATTR}]`);
    if (inside.length) css += `${inside.join(",")}{${resets.join(";")}}`;
  }
  return css;
}

function altBlock(css: string, opts: AltOptions): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    // Espaços e comentários.
    const ch = css[i];
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (ch === undefined || /\s|;|\}/.test(ch)) {
      i++;
      continue;
    }
    // Cabeçalho até `{` ou `;`.
    let j = i;
    let quote = "";
    let paren = 0;
    for (; j < css.length; j++) {
      const c = css[j];
      if (quote) {
        if (c === "\\") j++;
        else if (c === quote) quote = "";
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === "(") paren++;
      else if (c === ")") paren--;
      else if (paren <= 0 && (c === "{" || c === ";")) break;
    }
    if (j >= css.length || css[j] === ";") {
      i = j + 1;
      continue;
    }
    const prelude = css.slice(i, j).trim();
    const close = closeOf(css, j);
    const body = css.slice(j + 1, close);
    i = close + 1;
    if (prelude.startsWith("@")) {
      if (/^@(media|supports|container|layer)\b/i.test(prelude)) {
        const inner = altBlock(body, opts);
        if (inner) out += `${prelude}{${inner}}`;
      }
      continue;
    }
    out += altRule(prelude, body, opts);
  }
  return out;
}

const cache = new Map<string, string>();
let cached = 0;

/** A camada do outro modo de um CSS (só as regras que pintam, com as cores trocadas). */
export function altCss(css: string, opts: AltOptions): string {
  if (!css) return "";
  const key = `${opts.important ? 1 : 0}${opts.keep === false ? 0 : 1}${opts.toDark === false ? 0 : 1}${JSON.stringify(opts.map)}\u0000${css}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const out = altBlock(css, opts);
  if (cached > 8_000_000) {
    cache.clear();
    cached = 0;
  }
  cache.set(key, out);
  cached += key.length + out.length;
  return out;
}

/**
 * As cores fixas usadas nas regras que pintam (para a lista de cores da janela de edição do outro modo). As regras
 * da própria camada (`[data-sb-mode=alt]`) ficam de fora: só as cores do modo do template.
 */
export function paintColors(css: string): Set<string> {
  const out = new Set<string>();
  for (const rule of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if ((rule[1] ?? "").includes(ALT_ATTR)) continue;
    for (const m of (rule[2] ?? "").matchAll(/([\w-]+)\s*:\s*([^;]+)/g)) {
      const name = m[1] ?? "";
      const value = m[2] ?? "";
      if (name.startsWith("--") ? colorVar(name, value) : PAINT.has(name))
        for (const c of colorsIn(value)) out.add(c);
    }
  }
  return out;
}

/** Hex de uma cor do template no outro modo (com a troca do cliente). */
export function altHexOf(
  hex: string,
  map: Record<string, string>,
  dir?: FlipDir
): string {
  const c = parseColor(flipColor(hex, map, dir) ?? hex);
  return c ? toHex(c) : hex;
}

// ---------------------------------------------------------------------------------------------------------------
// Site

const kebab = (k: string) => k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

/** Cores inline de um elemento (`style` do bloco, variáveis da raiz) como regra, para a camada vencer o inline. */
export function inlineAltCss(
  selector: string,
  style: Record<string, unknown>,
  opts: AltOptions
): string {
  const decls = Object.entries(style)
    .filter(([, v]) => typeof v === "string" && !/[;{}<>]/.test(v))
    .map(([k, v]) => `${k.startsWith("--") ? k : kebab(k)}:${v}`)
    .join(";");
  return decls
    ? altCss(`${selector}{${decls}}`, { ...opts, important: true })
    : "";
}

/** Seletor de um item pelo caminho dos estilos por elemento (`1.2` = 2º filho do 1º filho do bloco). */
export function elSelector(key: string): string | undefined {
  if (!EL_KEY.test(key)) return undefined;
  const [id, path] = key.split("|") as [string, string];
  const tail = path
    ? path
        .split(".")
        .map(n => `>:nth-child(${Number(n)})`)
        .join("")
    : "";
  return `[data-block-id="${id}"]${tail}`;
}

/** CSS das cores por item do outro modo (vencem tudo, inclusive a área com foto: o cliente escolheu). */
export function altElsCss(els: Record<string, AltEl>): string {
  let css = "";
  for (const [key, el] of Object.entries(els)) {
    const sel = elSelector(key);
    if (!sel) continue;
    const s = `${ALT} ${sel}`;
    const decls: string[] = [];
    if (el.bg) decls.push(`background-color:${el.bg}!important`);
    if (el.bg && el.flat) decls.push("background-image:none!important");
    if (el.border) decls.push(`border-color:${el.border}!important`);
    if (el.color)
      decls.push(
        `color:${el.color}!important;-webkit-text-fill-color:currentColor!important`
      );
    if (decls.length) css += `${s}{${decls.join(";")}}`;
    if (el.color)
      css += `${s} :where(*){color:${el.color}!important;-webkit-text-fill-color:currentColor!important}`;
  }
  return css;
}

const MOON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const SUN =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>';

/** Botão de sol/lua do visitante (só em "Claro e escuro"): o script troca o modo e lembra a escolha. */
export const TOGGLE_HTML = `<span class="sb-cm-dark">${MOON}</span><span class="sb-cm-light">${SUN}</span>`;

/**
 * CSS do modo de cor que não sai do CSS do template: variáveis inline da raiz, cores por item, `color-scheme` (barra
 * de rolagem e campos do navegador) e o botão do visitante. Vazio quando o site tem só o modo do template.
 */
export function colorModeCss(
  theme: Record<string, string>,
  rootVars: Record<string, string>
): string {
  const mode = colorModeOf(theme);
  if (!mode) return "";
  const base = colorBaseOf(theme);
  const altScheme = base === "light" ? "dark" : "light";
  let css =
    inlineAltCss(".sb", rootVars, altOptionsOf(theme)) +
    `${ALT} .sb{color-scheme:${altScheme}}` +
    // Área com foto: a cor de letra do modo do template (guardada por `markKeepZones` / o script do site).
    `${ALT} [${KEEP_ATTR}][style*="${KEEP_COLOR}"]{color:var(${KEEP_COLOR})}` +
    altElsCss(altElsOf(theme));
  if (mode === "both") {
    // Lua = ir para o escuro (aparece no claro); sol = ir para o claro.
    const darkNow = base === "dark" ? `:not(${ALT})` : ALT;
    css +=
      ".sb .sb-cm-btn{position:fixed!important;left:16px;bottom:16px;z-index:2147483000;display:grid!important;place-items:center;width:44px!important;height:44px!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid rgba(128,128,128,.35)!important;background:#ffffff!important;color:#1c1c1e!important;box-shadow:0 4px 14px rgba(0,0,0,.18)!important;cursor:pointer;line-height:0}" +
      ".sb .sb-cm-btn:focus-visible{outline:2px solid #2563eb!important;outline-offset:2px}" +
      ".sb .sb-cm-btn span{display:grid}" +
      ".sb .sb-cm-btn .sb-cm-light{display:none}" +
      `html${darkNow} .sb .sb-cm-btn{background:#1c1c1e!important;color:#f5f5f5!important}` +
      `html${darkNow} .sb .sb-cm-btn .sb-cm-light{display:grid}` +
      `html${darkNow} .sb .sb-cm-btn .sb-cm-dark{display:none}`;
  }
  return css;
}

/** Script do `<head>`: põe o modo certo antes de pintar (sem piscar o modo do template). */
export function colorModeHead(theme: Record<string, string>): string {
  const mode = colorModeOf(theme);
  if (!mode) return "";
  const base = colorBaseOf(theme);
  const other = base === "light" ? "dark" : "light";
  return `(function(){try{var d=document.documentElement,s="${other}";${
    mode === "both"
      ? 'var p=null;try{p=localStorage.getItem("sb-color")}catch(e){}s=p==="light"||p==="dark"?p:window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";'
      : ""
  }if(s!=="${base}")d.setAttribute("${ALT_ATTR}","alt");else d.removeAttribute("${ALT_ATTR}")}catch(e){}})()`;
}

/**
 * Áreas com foto (fundo `url()` ou imagem/vídeo cobrindo a caixa): ganham `data-sb-keep` e ficam com as cores do
 * template nos dois modos — letra clara sobre foto continua clara. Mesma regra do script do site (`KEEP_JS`).
 */
export function markKeepZones(root: ParentNode): void {
  const fresh: HTMLElement[] = [];
  const keep = (el: HTMLElement) => {
    el.setAttribute(KEEP_ATTR, "");
    fresh.push(el);
  };
  const els = root.querySelectorAll<HTMLElement>(".sb *");
  for (const el of Array.from(els)) {
    if (el.hasAttribute(KEEP_ATTR)) continue;
    const tag = el.tagName;
    if (tag === "IMG" || tag === "VIDEO" || tag === "PICTURE") {
      const cs = getComputedStyle(el);
      if (cs.position !== "absolute" && cs.position !== "fixed") continue;
      const box = el.parentElement;
      if (!box || box.hasAttribute(KEEP_ATTR)) continue;
      const r = el.getBoundingClientRect();
      const p = box.getBoundingClientRect();
      if (
        p.width * p.height > 0 &&
        r.width * r.height >= 0.8 * p.width * p.height
      )
        keep(box);
      continue;
    }
    if (el.offsetWidth < 120 || el.offsetHeight < 60) continue;
    const has = (pseudo?: string) =>
      /url\(/.test(getComputedStyle(el, pseudo).backgroundImage);
    if (has() || has("::before") || has("::after")) keep(el);
  }
  if (!fresh.length) return;
  // A cor de letra que a área tem no modo do template: sem isso ela herdaria a de fora, já trocada (letra escura
  // sobre a foto). Lida com o outro modo desligado por um instante.
  const holder =
    (root instanceof Element ? root.closest(`[${ALT_ATTR}]`) : null) ??
    document.querySelector(`[${ALT_ATTR}]`);
  const was = holder?.getAttribute(ALT_ATTR);
  if (holder && was) holder.removeAttribute(ALT_ATTR);
  const colors = fresh.map(e => getComputedStyle(e).color);
  if (holder && was) holder.setAttribute(ALT_ATTR, was);
  fresh.forEach((e, i) => {
    e.style.setProperty(KEEP_COLOR, colors[i] ?? "");
  });
}

const KEEP_COLOR = "--sb-keep-c";

const KEEP_JS = `function(){var a=document.querySelectorAll(".sb *"),f=[];function k(e){e.setAttribute("${KEEP_ATTR}","");f.push(e)}for(var i=0;i<a.length;i++){var e=a[i];if(e.hasAttribute("${KEEP_ATTR}"))continue;var t=e.tagName;if(t==="IMG"||t==="VIDEO"||t==="PICTURE"){var c=getComputedStyle(e);if(c.position!=="absolute"&&c.position!=="fixed")continue;var b=e.parentElement;if(!b||b.hasAttribute("${KEEP_ATTR}"))continue;var r=e.getBoundingClientRect(),p=b.getBoundingClientRect();if(p.width*p.height>0&&r.width*r.height>=.8*p.width*p.height)k(b);continue}if(e.offsetWidth<120||e.offsetHeight<60)continue;if(/url\\(/.test(getComputedStyle(e).backgroundImage)||/url\\(/.test(getComputedStyle(e,"::before").backgroundImage)||/url\\(/.test(getComputedStyle(e,"::after").backgroundImage))k(e)}if(!f.length)return;var h=document.documentElement,w=h.getAttribute("${ALT_ATTR}");if(w)h.removeAttribute("${ALT_ATTR}");var cs=f.map(function(e){return getComputedStyle(e).color});if(w)h.setAttribute("${ALT_ATTR}",w);for(var j=0;j<f.length;j++)f[j].style.setProperty("${KEEP_COLOR}",cs[j])}`;

/** Script do site (fim do corpo): modo certo, áreas com foto, botão do visitante e mudança do sistema. */
export function colorModeRuntime(theme: Record<string, string>): string {
  const mode = colorModeOf(theme);
  if (!mode) return "";
  const base = colorBaseOf(theme);
  const other = base === "light" ? "dark" : "light";
  return `(function(){var d=document.documentElement,b="${base}",both=${mode === "both"},K="sb-color";
function pref(){var s=null;try{s=localStorage.getItem(K)}catch(e){}return s==="light"||s==="dark"?s:null}
function sys(){return window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}
function cur(){return both?pref()||sys():"${other}"}
function apply(){var c=cur();if(c!==b)d.setAttribute("${ALT_ATTR}","alt");else d.removeAttribute("${ALT_ATTR}");var t=document.querySelectorAll("[data-sb-color-toggle]");for(var i=0;i<t.length;i++){var l=c==="dark"?"Usar o modo claro":"Usar o modo escuro";t[i].setAttribute("aria-label",l);t[i].setAttribute("title",l)}}
var keep=${KEEP_JS};
apply();keep();
if(document.readyState!=="complete")addEventListener("load",keep);
if(both){document.addEventListener("click",function(e){var t=e.target&&e.target.closest&&e.target.closest("[data-sb-color-toggle]");if(!t)return;var c=cur()==="dark"?"light":"dark";try{localStorage.setItem(K,c)}catch(x){}apply()});
if(window.matchMedia){var q=matchMedia("(prefers-color-scheme: dark)"),f=function(){if(!pref())apply()};if(q.addEventListener)q.addEventListener("change",f);else if(q.addListener)q.addListener(f)}}
})()`;
}

/** Claro ou escuro: a cor do fundo da raiz do site (ou do primeiro ancestral com fundo) na tela. */
export function measureColorBase(sb: Element | null): ColorBase {
  for (let el = sb; el; el = el.parentElement) {
    const c = parseColor(getComputedStyle(el).backgroundColor);
    if (c && c.a > 0.5) {
      const lum = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
      return lum < 0.5 ? "dark" : "light";
    }
  }
  return "light";
}
