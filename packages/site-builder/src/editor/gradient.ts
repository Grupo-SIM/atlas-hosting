import { normalizeHex } from "./color-math.js";

/**
 * Degradê do seletor de cor (aba "Gradiente"): linear (com ângulo) ou radial (círculo ou elipse, com o centro em %),
 * com quantas cores se quiser. Cada parada tem a cor (hex), a opacidade (0–1) e a posição (0–100%). Vira um
 * `linear-gradient(…)`/`radial-gradient(…)` comum, que o renderer aplica no fundo, no texto e na borda.
 */
export interface GradientStop {
  /** 0–1 (1 = sólida). */
  alpha: number;
  /** `#rrggbb`. */
  color: string;
  /** 0–100 (%). */
  pos: number;
}

export interface Gradient {
  /** Linear: direção em graus (0 = para cima, 90 = para a direita). */
  angle: number;
  /** Radial: forma. */
  shape: "circle" | "ellipse";
  stops: GradientStop[];
  type: "linear" | "radial";
  /** Radial: centro (0–100%). */
  x: number;
  y: number;
}

export const DEFAULT_GRADIENT: Gradient = {
  angle: 135,
  shape: "circle",
  stops: [
    { alpha: 1, color: "#6a5ad8", pos: 0 },
    { alpha: 1, color: "#38b6ff", pos: 100 },
  ],
  type: "linear",
  x: 50,
  y: 50,
};

/** Degradês prontos (o primeiro clique já deixa bonito; depois dá para mexer em tudo). */
export const GRADIENT_PRESETS: { label: string; value: Gradient }[] = [
  ["Pôr do sol", 135, ["#ff7e5f", "#feb47b"]],
  ["Oceano", 135, ["#2193b0", "#6dd5ed"]],
  ["Roxo neon", 135, ["#7f00ff", "#e100ff"]],
  ["Fogo", 90, ["#f12711", "#f5af19"]],
  ["Menta", 135, ["#00b09b", "#96c93d"]],
  ["Noite", 180, ["#0f2027", "#203a43", "#2c5364"]],
  [
    "Arco-íris",
    90,
    ["#ff0000", "#ffa500", "#ffff00", "#00c853", "#2962ff", "#aa00ff"],
  ],
  ["Dourado", 135, ["#bf953f", "#fcf6ba", "#b38728", "#fbf5b7", "#aa771c"]],
  ["Rosa e azul", 45, ["#ff6a88", "#ff99ac", "#6a82fb"]],
  ["Grafite", 180, ["#434343", "#000000"]],
].map(([label, angle, colors]) => {
  const list = colors as string[];
  return {
    label: label as string,
    value: {
      ...DEFAULT_GRADIENT,
      angle: angle as number,
      stops: list.map((color, i) => ({
        alpha: 1,
        color,
        pos: Math.round((i / (list.length - 1)) * 100),
      })),
    },
  };
});

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Cor da parada em CSS: hex puro quando sólida, `#rrggbbaa` com transparência. */
export function stopColor(s: GradientStop): string {
  const a = clamp(s.alpha, 0, 1);
  if (a >= 1) return s.color;
  const aa = Math.round(a * 255)
    .toString(16)
    .padStart(2, "0");
  return `${s.color}${aa}`;
}

export function gradientCss(g: Gradient): string {
  const stops = [...g.stops]
    .sort((a, b) => a.pos - b.pos)
    .map(s => `${stopColor(s)} ${round1(clamp(s.pos, 0, 100))}%`)
    .join(", ");
  return g.type === "radial"
    ? `radial-gradient(${g.shape} at ${round1(g.x)}% ${round1(g.y)}%, ${stops})`
    : `linear-gradient(${g.angle}deg, ${stops})`;
}

/** Cor de um texto de parada: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` ou `transparent`. */
function readColor(raw: string): { alpha: number; color: string } | null {
  const v = raw.trim().toLowerCase();
  if (v === "transparent") return { alpha: 0, color: "#ffffff" };
  const h8 = /^#([0-9a-f]{6})([0-9a-f]{2})$/.exec(v);
  if (h8)
    return {
      alpha: Number.parseInt(h8[2] ?? "ff", 16) / 255,
      color: `#${h8[1]}`,
    };
  const h4 = /^#([0-9a-f]{3})([0-9a-f])$/.exec(v);
  if (h4) {
    const color = normalizeHex(`#${h4[1]}`);
    const a = h4[2] ?? "f";
    return color ? { alpha: Number.parseInt(a + a, 16) / 255, color } : null;
  }
  const hex = normalizeHex(v);
  if (hex) return { alpha: 1, color: hex };
  const rgb =
    /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
      v
    );
  if (!rgb) return null;
  const to2 = (n: string | undefined) =>
    clamp(Number(n), 0, 255).toString(16).padStart(2, "0");
  const aRaw = rgb[4];
  const alpha = aRaw
    ? aRaw.endsWith("%")
      ? Number.parseFloat(aRaw) / 100
      : Number(aRaw)
    : 1;
  return {
    alpha: clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1),
    color: `#${to2(rgb[1])}${to2(rgb[2])}${to2(rgb[3])}`,
  };
}

/** Separa por vírgulas de fora dos parênteses (`rgba(0, 0, 0, .5)` fica inteiro). */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}

const DIRECTIONS: Record<string, number> = {
  bottom: 180,
  "bottom left": 225,
  "bottom right": 135,
  left: 270,
  right: 90,
  top: 0,
  "top left": 315,
  "top right": 45,
};

/**
 * Lê um degradê que o seletor sabe editar (linear ou radial, cores hex/rgb/transparent, com ou sem %); outro valor
 * (cor lisa, imagem, sintaxe estranha) = null. As paradas sem posição são espalhadas por igual, como no CSS.
 */
export function parseGradient(value: string): Gradient | null {
  const m = /^(linear|radial)-gradient\((.*)\)$/is.exec(value.trim());
  if (!(m?.[1] && m[2] !== undefined)) return null;
  const type = m[1].toLowerCase() as Gradient["type"];
  const parts = splitTop(m[2]);
  const g: Gradient = { ...DEFAULT_GRADIENT, stops: [], type };
  const head = parts[0] ?? "";
  const deg = /^(-?\d+(?:\.\d+)?)deg$/i.exec(head);
  const to = /^to\s+(.+)$/i.exec(head);
  if (type === "linear" && deg) {
    g.angle = ((Math.round(Number(deg[1])) % 360) + 360) % 360;
    parts.shift();
  } else if (type === "linear" && to?.[1]) {
    const dir = to[1].toLowerCase().replace(/\s+/g, " ").trim();
    const angle =
      DIRECTIONS[dir] ?? DIRECTIONS[dir.split(" ").reverse().join(" ")];
    if (angle === undefined) return null;
    g.angle = angle;
    parts.shift();
  } else if (type === "radial" && !readColor(head.split(/\s+/)[0] ?? "")) {
    const r =
      /^(circle|ellipse)?\s*(?:at\s+(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%)?$/i.exec(
        head
      );
    if (!r) return null;
    g.shape = (r[1]?.toLowerCase() as Gradient["shape"]) ?? "ellipse";
    if (r[2] !== undefined) g.x = clamp(Number(r[2]), 0, 100);
    if (r[3] !== undefined) g.y = clamp(Number(r[3]), 0, 100);
    parts.shift();
  } else if (type === "radial") {
    g.shape = "ellipse";
  }
  const raw: { alpha: number; color: string; pos?: number }[] = [];
  for (const part of parts) {
    const s = /^(.*?)(?:\s+(-?\d+(?:\.\d+)?)%)?$/.exec(part);
    const c = readColor(s?.[1] ?? "");
    if (!c) return null;
    raw.push({ ...c, pos: s?.[2] === undefined ? undefined : Number(s[2]) });
  }
  if (raw.length < 2) return null;
  g.stops = raw.map((s, i) => ({
    // 2 casas: `#rrggbb80` volta como 0,5 (e não 0,502).
    alpha: Math.round(s.alpha * 100) / 100,
    color: s.color,
    pos: clamp(s.pos ?? Math.round((i / (raw.length - 1)) * 100), 0, 100),
  }));
  return g;
}

/** Cor no ponto `pos` (0–100) do degradê, para a parada nova que entra ali. */
export function colorAt(g: Gradient, pos: number): GradientStop {
  const stops = [...g.stops].sort((a, b) => a.pos - b.pos);
  const first = stops[0] as GradientStop;
  const last = stops[stops.length - 1] as GradientStop;
  if (pos <= first.pos) return { ...first, pos };
  if (pos >= last.pos) return { ...last, pos };
  const i = stops.findIndex(s => s.pos >= pos);
  const b = stops[i] as GradientStop;
  const a = stops[i - 1] as GradientStop;
  const t = b.pos === a.pos ? 0 : (pos - a.pos) / (b.pos - a.pos);
  const mix = (x: string, y: string, k: number) =>
    Math.round(
      Number.parseInt(x.slice(k, k + 2), 16) * (1 - t) +
        Number.parseInt(y.slice(k, k + 2), 16) * t
    )
      .toString(16)
      .padStart(2, "0");
  return {
    alpha: round1((a.alpha * (1 - t) + b.alpha * t) * 100) / 100,
    color: `#${mix(a.color, b.color, 1)}${mix(a.color, b.color, 3)}${mix(a.color, b.color, 5)}`,
    pos: Math.round(pos),
  };
}

/** Inverte o sentido (a última cor vira a primeira). */
export const reverseGradient = (g: Gradient): Gradient => ({
  ...g,
  stops: g.stops.map(s => ({ ...s, pos: 100 - s.pos })),
});
