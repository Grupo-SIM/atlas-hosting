import { FRAME_GLYPHS } from "./frame-glyphs.js";

/**
 * Molduras de imagem, como as do Canva: uma forma (ou várias, nas tiras de fotos) que recorta a mídia posta nela. Tudo é
 * desenhado aqui, em medidas da própria moldura (`w` × `h`); a página mostra cada lugar com uma máscara SVG, que estica
 * junto com a moldura. O bloco é o `mediaFrame` (`blocks/frames.tsx`).
 */
export interface FrameCell {
  /** Contorno do lugar da foto (path SVG, nas medidas da moldura). Sem ele, o lugar é o retângulo inteiro. */
  d?: string;
  h: number;
  w: number;
  x: number;
  y: number;
}

export type FrameCategory =
  | "basic"
  | "blobs"
  | "collage"
  | "devices"
  | "film"
  | "flowers"
  | "letters"
  | "numbers"
  | "paper"
  | "retro";

export interface FrameShape {
  /** Desenho atrás das fotos (o papel da polaroid, o corpo do celular): conteúdo de um `<svg>`. */
  art?: string;
  cat: FrameCategory;
  cells: FrameCell[];
  h: number;
  id: string;
  label: string;
  w: number;
  /** Outras palavras que acham a moldura na busca. */
  words?: string;
}

export const FRAME_CATEGORIES: { id: FrameCategory; label: string }[] = [
  { id: "basic", label: "Formas básicas" },
  { id: "film", label: "Filme e fotografia" },
  { id: "devices", label: "Dispositivos" },
  { id: "paper", label: "Papel" },
  { id: "flowers", label: "Flores" },
  { id: "blobs", label: "Manchas" },
  { id: "retro", label: "Retrô" },
  { id: "collage", label: "Colagens" },
  { id: "letters", label: "Letras" },
  { id: "numbers", label: "Números" },
];

/** Quantas fotos cabem na moldura com mais lugares (campos `media`, `media2`… do bloco). */
export const FRAME_MAX_CELLS = 6;

/** Campo do bloco que guarda a mídia do lugar `i`. */
export const frameField = (i: number) => (i === 0 ? "media" : `media${i + 1}`);

type Pt = [number, number];
const n = (v: number) => String(Math.round(v * 10) / 10);
const poly = (pts: Pt[]) =>
  `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
const rect = (x: number, y: number, w: number, h: number, r = 0) => {
  if (!r) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
  const a = (dx: number, dy: number) =>
    `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`;
  return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}${a(r, r)}v${n(h - 2 * r)}${a(-r, r)}h${n(2 * r - w)}${a(-r, -r)}v${n(2 * r - h)}${a(r, -r)}Z`;
};
const oval = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 1 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 1 ${n(-2 * rx)} 0Z`;

/** Curva fechada que passa por todos os pontos. */
function smooth(pts: Pt[]): string {
  const at = (i: number) => pts[(i + pts.length) % pts.length] as Pt;
  let d = `M${n(at(0)[0])} ${n(at(0)[1])}`;
  for (let i = 0; i < pts.length; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return `${d}Z`;
}

/** Estica os pontos para encostarem nas quatro bordas de `w` × `h`. */
function fill(pts: Pt[], w = 100, h = 100): Pt[] {
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [kx, ky] = [w / (Math.max(...xs) - x0), h / (Math.max(...ys) - y0)];
  return pts.map(([x, y]) => [(x - x0) * kx, (y - y0) * ky]);
}

/** Pontos em volta do centro, com a distância dada por `r(ângulo)`; começa em cima. */
const around = (count: number, r: (t: number, i: number) => number): Pt[] =>
  Array.from({ length: count }, (_, i) => {
    const t = (i / count) * 2 * Math.PI;
    return [Math.sin(t) * r(t, i), -Math.cos(t) * r(t, i)];
  });

const regular = (sides: number, turn = 0) =>
  poly(
    fill(
      Array.from({ length: sides }, (_, i): Pt => {
        const t = ((i + turn) / sides) * 2 * Math.PI;
        return [Math.sin(t), -Math.cos(t)];
      })
    )
  );
const star = (tips: number, inner: number) =>
  poly(fill(around(tips * 2, (_, i) => (i % 2 ? inner : 1))));
/** Borda em ondas: `depth` pequeno = selo; grande = flor. */
const waves = (count: number, depth: number, sharp = 1) =>
  smooth(
    fill(
      around(
        count * 8,
        t =>
          1 - depth + depth * Math.abs(Math.cos((t * count) / 2)) ** (1 / sharp)
      )
    )
  );
const blob = (radii: number[], w = 100, h = 100) =>
  smooth(
    fill(
      around(radii.length, (_, i) => radii[i] ?? 1),
      w,
      h
    )
  );

/** Sorteio que dá sempre o mesmo resultado (o rasgo do papel não pode mudar a cada desenho). */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Papel rasgado: cada lado com `amp` > 0 fica irregular. Ordem dos lados: cima, direita, baixo, esquerda. */
function torn(
  w: number,
  h: number,
  amp: [number, number, number, number],
  seed: number
): string {
  const next = dice(seed);
  const edge = (len: number, a: number): Pt[] => {
    if (!a) return [[0, 0]];
    const pts: Pt[] = [];
    let drift = 0.5;
    for (let at = 0; at < len; at += 1.4 + next() * 2.6) {
      drift = Math.min(1, Math.max(0, drift + (next() - 0.5) * 0.7));
      pts.push([at, a * (drift * 0.7 + next() * 0.3)]);
    }
    return pts;
  };
  const [t, r, b, l] = amp;
  return poly([
    ...edge(w, t).map(([p, o]): Pt => [Math.max(p, 0), o]),
    ...edge(h, r).map(([p, o]): Pt => [w - o, p]),
    ...edge(w, b).map(([p, o]): Pt => [w - p, h - o]),
    ...edge(h, l).map(([p, o]): Pt => [o, h - p]),
  ]);
}

/** Borda picotada (selo, ingresso): meias-luas de raio `r` cortadas ao longo dos lados. */
function perforated(w: number, h: number, across: number, r: number): string {
  const down = Math.round((across * h) / w);
  const side = (count: number, len: number, dx: number, dy: number) => {
    const step = len / count;
    const flat = (step - 2 * r) / 2;
    const line = `l${n(dx * flat)} ${n(dy * flat)}`;
    return `${line}a${n(r)} ${n(r)} 0 0 0 ${n(dx * 2 * r)} ${n(dy * 2 * r)}${line}`.repeat(
      count
    );
  };
  return `M0 0${side(across, w, 1, 0)}${side(down, h, 0, 1)}${side(across, w, -1, 0)}${side(down, h, 0, -1)}Z`;
}

/** Moldura de um lugar só, do tamanho dela. */
const one = (
  cat: FrameCategory,
  id: string,
  label: string,
  d: string | undefined,
  words = "",
  w = 100,
  h = 100,
  /** Onde o desenho começa, na horizontal. */
  x = 0
): FrameShape => ({
  cat,
  cells: [{ d, h, w, x, y: 0 }],
  h,
  id,
  label,
  w,
  words,
});

const cell = (
  x: number,
  y: number,
  w: number,
  h: number,
  r = 0
): FrameCell => ({ d: r ? rect(x, y, w, h, r) : undefined, h, w, x, y });

const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  r = 0
) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${color}"/>`;

const BASIC: FrameShape[] = [
  one("basic", "square", "Quadrado", undefined, "reto"),
  one("basic", "rounded", "Quadrado arredondado", rect(0, 0, 100, 100, 14)),
  one("basic", "disc", "Círculo", oval(50, 50, 50), "redondo bola"),
  one("basic", "triangle", "Triângulo", "M50 0L100 88H0Z", "", 100, 88),
  one("basic", "landscape", "Retângulo", undefined, "deitado", 150, 100),
  one("basic", "portrait", "Retângulo em pé", undefined, "alto", 75, 100),
  one("basic", "wide", "Panorâmica", undefined, "faixa larga", 240, 100),
  one("basic", "oval", "Oval", oval(38, 50, 38, 50), "elipse", 76, 100),
  one("basic", "pill", "Pílula", rect(0, 0, 200, 100, 50), "capsula", 200, 100),
  one("basic", "pill-tall", "Pílula em pé", rect(0, 0, 50, 100, 25), "", 50),
  one(
    "basic",
    "arch-top",
    "Arco",
    "M0 100V37.5a37.5 37.5 0 0 1 75 0V100Z",
    "porta janela",
    75
  ),
  one(
    "basic",
    "half",
    "Meio círculo",
    "M0 50a50 50 0 0 1 100 0Z",
    "semicirculo",
    100,
    50
  ),
  one(
    "basic",
    "quarter",
    "Quarto de círculo",
    "M0 0A100 100 0 0 1 100 100H0Z",
    "leque"
  ),
  one("basic", "diamond", "Losango", "M50 0L100 50L50 100L0 50Z", "diamante"),
  one(
    "basic",
    "triangle-down",
    "Triângulo invertido",
    "M0 0H100L50 88Z",
    "",
    100,
    88
  ),
  one(
    "basic",
    "triangle-right",
    "Triângulo retângulo",
    "M0 0L100 100H0Z",
    "esquadro"
  ),
  one("basic", "triangle-tall", "Triângulo fino", "M30 0L60 100H0Z", "", 60),
  one("basic", "pentagon", "Pentágono", regular(5)),
  one(
    "basic",
    "hexagon-flat",
    "Hexágono deitado",
    "M25 0H75L100 43.3L75 86.6H25L0 43.3Z",
    "colmeia",
    100,
    86.6
  ),
  one(
    "basic",
    "hexagon-tall",
    "Hexágono em pé",
    "M43.3 0L86.6 25V75L43.3 100L0 75V25Z",
    "colmeia",
    86.6
  ),
  one(
    "basic",
    "hexagon-hollow",
    "Hexágono vazado",
    "M25 0H75L100 43.3L75 86.6H25L0 43.3ZM40 26L30 43.3L40 60.6H60L70 43.3L60 26Z",
    "anel furado",
    100,
    86.6
  ),
  one("basic", "octagon", "Octógono", regular(8, 0.5), "placa"),
  one(
    "basic",
    "ring",
    "Anel",
    `${oval(50, 50, 50)}${oval(50, 50, 25)}`,
    "rosca donut circulo vazado"
  ),
  one(
    "basic",
    "square-hollow",
    "Quadrado vazado",
    `${rect(0, 0, 100, 100)}${rect(26, 26, 48, 48)}`,
    "furado"
  ),
  one("basic", "star", "Estrela", star(5, 0.42)),
  one(
    "basic",
    "star4",
    "Brilho",
    "M50 0C54 32 68 46 100 50C68 54 54 68 50 100C46 68 32 54 0 50C32 46 46 32 50 0Z",
    "estrela de quatro pontas"
  ),
  one("basic", "burst", "Explosão", star(16, 0.8), "estrela selo oferta"),
  one(
    "basic",
    "heart",
    "Coração",
    "M50 90C20 66 0 49 0 26C0 10 12 0 26 0C36 0 45 5 50 14C55 5 64 0 74 0C88 0 100 10 100 26C100 49 80 66 50 90Z",
    "amor",
    100,
    90
  ),
  one(
    "basic",
    "parallelogram",
    "Paralelogramo",
    "M28 0H130L102 100H0Z",
    "inclinado",
    130
  ),
  one("basic", "trapezoid", "Trapézio", "M24 0H106L130 100H0Z", "", 130),
  one(
    "basic",
    "cross",
    "Cruz",
    "M33 0H67V33H100V67H67V100H33V67H0V33H33Z",
    "mais"
  ),
  one("basic", "arrow", "Seta", "M0 25H62V0L120 45L62 90V65H0Z", "", 120, 90),
  one(
    "basic",
    "chevron",
    "Divisa",
    "M0 0H70L100 45L70 90H0L30 45Z",
    "seta",
    100,
    90
  ),
  one(
    "basic",
    "leaf",
    "Folha",
    "M0 0H50A50 50 0 0 1 100 50V100H50A50 50 0 0 1 0 50Z"
  ),
  one(
    "basic",
    "drop",
    "Gota",
    "M40 0C52 22 80 42 80 66A40 40 0 0 1 0 66C0 42 28 22 40 0Z",
    "agua",
    80,
    106
  ),
  one(
    "basic",
    "egg",
    "Ovo",
    "M39 0C60 0 78 34 78 61A39 39 0 0 1 0 61C0 34 18 0 39 0Z",
    "",
    78
  ),
  one(
    "basic",
    "bubble",
    "Balão de fala",
    "M14 0H106A14 14 0 0 1 120 14V66A14 14 0 0 1 106 80H48L24 100V80H14A14 14 0 0 1 0 66V14A14 14 0 0 1 14 0Z",
    "conversa mensagem",
    120
  ),
  one(
    "basic",
    "cloud",
    "Nuvem",
    "M28 80A28 28 0 0 1 24 24.4A36 36 0 0 1 90 19A31 31 0 0 1 109 80Z",
    "",
    140,
    80
  ),
  one(
    "basic",
    "shield",
    "Escudo",
    "M43 0C56 9 70 13 86 14V50C86 74 68 91 43 100C18 91 0 74 0 50V14C16 13 30 9 43 0Z",
    "brasao",
    86
  ),
];

const PAPER = "#ffffff";
const INK = "#141414";
/** Furos do filme, nas duas bordas (`along` = comprimento do filme, em pé). */
const sprockets = (w: number, along: number) =>
  Array.from({ length: Math.floor(along / 9) }, (_, i) => i * 9 + 3)
    .map(y => box(3, y, 5, 4, PAPER, 1) + box(w - 8, y, 5, 4, PAPER, 1))
    .join("");
const sprocketsWide = (w: number, h: number) =>
  Array.from({ length: Math.floor(w / 9) }, (_, i) => i * 9 + 3)
    .map(x => box(x, 3, 4, 5, PAPER, 1) + box(x, h - 8, 4, 5, PAPER, 1))
    .join("");

const film = (
  id: string,
  label: string,
  w: number,
  h: number,
  art: string,
  cells: FrameCell[],
  words = ""
): FrameShape => ({ art, cat: "film", cells, h, id, label, w, words });

const FILM: FrameShape[] = [
  film(
    "instant",
    "Polaroid",
    86,
    104,
    box(0, 0, 86, 104, PAPER, 1.5),
    [cell(6, 6, 74, 76)],
    "instantanea foto"
  ),
  film(
    "instant-wide",
    "Polaroid larga",
    120,
    96,
    box(0, 0, 120, 96, PAPER, 1.5),
    [cell(6, 6, 108, 70)],
    "instantanea foto"
  ),
  film(
    "instant-dark",
    "Polaroid preta",
    86,
    104,
    box(0, 0, 86, 104, INK, 1.5),
    [cell(6, 6, 74, 76)],
    "instantanea foto"
  ),
  film(
    "photo-border",
    "Foto com borda",
    100,
    76,
    box(0, 0, 100, 76, PAPER),
    [cell(4, 4, 92, 68)],
    "branca impressa"
  ),
  film(
    "strip2",
    "Tira com 2 fotos",
    62,
    116,
    box(0, 0, 62, 116, PAPER, 1),
    [0, 1].map(i => cell(5, 5 + i * 50, 52, 46)),
    "cabine photobooth"
  ),
  film(
    "strip3",
    "Tira com 3 fotos",
    50,
    130,
    box(0, 0, 50, 130, PAPER, 1),
    [0, 1, 2].map(i => cell(4, 4 + i * 39, 42, 35)),
    "cabine photobooth"
  ),
  film(
    "strip4",
    "Tira com 4 fotos",
    44,
    146,
    box(0, 0, 44, 146, PAPER, 1),
    [0, 1, 2, 3].map(i => cell(4, 4 + i * 33, 36, 29)),
    "cabine photobooth"
  ),
  film(
    "strip3-dark",
    "Tira preta com 3 fotos",
    50,
    130,
    box(0, 0, 50, 130, INK, 1),
    [0, 1, 2].map(i => cell(4, 4 + i * 39, 42, 35)),
    "cabine photobooth"
  ),
  film(
    "reel1",
    "Quadro de filme",
    126,
    99,
    box(0, 0, 126, 99, INK, 1) + sprocketsWide(126, 99),
    [cell(4, 11, 118, 77, 2)],
    "negativo rolo cinema 35mm"
  ),
  film(
    "reel3",
    "Filme com 3 fotos",
    225,
    78,
    box(0, 0, 225, 78, INK, 1) + sprocketsWide(225, 78),
    [0, 1, 2].map(i => cell(3 + i * 73.5, 11, 72, 56, 2)),
    "negativo rolo cinema 35mm"
  ),
  film(
    "reel3-tall",
    "Filme em pé com 3 fotos",
    78,
    180,
    box(0, 0, 78, 180, INK, 1) + sprockets(78, 180),
    [0, 1, 2].map(i => cell(11, 3 + i * 58.5, 56, 57, 2)),
    "negativo rolo cinema 35mm"
  ),
  film(
    "slide",
    "Slide",
    100,
    100,
    box(0, 0, 100, 100, "#f1efe9", 6) + box(15, 26, 70, 48, "#cfcbc0", 3),
    [cell(17, 28, 66, 44, 2)],
    "diapositivo"
  ),
];

const device = (
  id: string,
  label: string,
  w: number,
  h: number,
  art: string,
  d: string,
  screen: [number, number, number, number],
  words = ""
): FrameShape => {
  const [x, y, cw, ch] = screen;
  return {
    art,
    cat: "devices",
    cells: [{ d, h: ch, w: cw, x, y }],
    h,
    id,
    label,
    w,
    words,
  };
};
const METAL = "#c9ccd1";
const DEVICES: FrameShape[] = [
  // A "ilha" da câmera é um furo na tela: aparece o corpo preto do aparelho.
  device(
    "phone",
    "Celular",
    71,
    146,
    box(0, 28, 2, 12, "#3a3a3d", 1) +
      box(69, 36, 2, 18, "#3a3a3d", 1) +
      box(1, 0, 69, 146, "#3a3a3d", 12) +
      box(2, 1, 67, 144, "#0b0b0c", 11),
    `${rect(4.5, 3.5, 62, 139, 8.5)}${rect(26, 7, 19, 5.5, 2.7)}`,
    [4.5, 3.5, 62, 139],
    "iphone smartphone telefone"
  ),
  device(
    "phone-white",
    "Celular branco",
    71,
    146,
    box(0, 28, 2, 12, "#d5d5d8", 1) +
      box(69, 36, 2, 18, "#d5d5d8", 1) +
      box(1, 0, 69, 146, "#d5d5d8", 12) +
      box(2, 1, 67, 144, "#ffffff", 11),
    rect(5, 4, 61, 138, 8),
    [5, 4, 61, 138],
    "iphone smartphone telefone"
  ),
  device(
    "phone-wide",
    "Celular deitado",
    146,
    71,
    box(1, 0, 144, 71, "#3a3a3d", 12) + box(2, 1, 142, 69, "#0b0b0c", 11),
    rect(4, 3.5, 138, 64, 8.5),
    [4, 3.5, 138, 64],
    "iphone smartphone telefone horizontal"
  ),
  device(
    "tablet",
    "Tablet",
    150,
    112,
    box(0, 0, 150, 112, "#2b2b2e", 8),
    rect(6, 6, 138, 100, 3),
    [6, 6, 138, 100],
    "ipad"
  ),
  device(
    "tablet-tall",
    "Tablet em pé",
    112,
    150,
    box(0, 0, 112, 150, "#2b2b2e", 8),
    rect(6, 6, 100, 138, 3),
    [6, 6, 100, 138],
    "ipad"
  ),
  device(
    "laptop",
    "Notebook",
    200,
    118,
    box(20, 0, 160, 108, "#1c1c1f", 6) +
      `<path d="M0 108H200V111Q200 118 190 118H10Q0 118 0 111Z" fill="${METAL}"/>` +
      `<path d="M82 108H118Q118 112 113 112H87Q82 112 82 108Z" fill="#9da1a8"/>`,
    rect(25, 6, 150, 96, 1.5),
    [25, 6, 150, 96],
    "computador macbook laptop"
  ),
  device(
    "monitor",
    "Monitor",
    170,
    140,
    `<path d="M70 104H100L104 134H66Z" fill="#a9adb4"/>` +
      box(48, 133, 74, 7, METAL, 3) +
      box(0, 0, 170, 108, "#1c1c1f", 6),
    rect(5, 5, 160, 94, 2),
    [5, 5, 160, 94],
    "computador tela imac desktop"
  ),
  device(
    "tv",
    "TV",
    178,
    112,
    box(38, 106, 5, 6, "#2b2b2e") +
      box(135, 106, 5, 6, "#2b2b2e") +
      box(0, 0, 178, 106, "#111112", 3),
    rect(3, 3, 172, 98, 1),
    [3, 3, 172, 98],
    "televisao tela"
  ),
  device(
    "window",
    "Janela do navegador",
    160,
    112,
    box(0, 0, 160, 112, "#e4e6ea", 5) +
      `<circle cx="8" cy="7" r="2.4" fill="#ef4444"/><circle cx="16" cy="7" r="2.4" fill="#f59e0b"/><circle cx="24" cy="7" r="2.4" fill="#22c55e"/>` +
      box(34, 3, 118, 8, PAPER, 4),
    "M1.5 14H158.5V106.5a4 4 0 0 1-4 4H5.5a4 4 0 0 1-4-4Z",
    [1.5, 14, 157, 96.5],
    "site browser chrome"
  ),
  device(
    "watch",
    "Relógio",
    74,
    130,
    box(16, 0, 42, 130, "#3b3b40", 9) +
      box(71, 52, 3, 14, "#77777d", 1.5) +
      box(2, 22, 70, 86, "#1c1c1f", 20),
    rect(8, 28, 58, 74, 14),
    [8, 28, 58, 74],
    "smartwatch apple watch"
  ),
];

const PAPERS: FrameShape[] = [
  one(
    "paper",
    "torn",
    "Papel rasgado",
    torn(140, 100, [7, 5, 7, 5], 11),
    "rasgo",
    140
  ),
  one(
    "paper",
    "torn-tall",
    "Papel rasgado em pé",
    torn(80, 110, [6, 5, 6, 5], 37),
    "rasgo",
    80,
    110
  ),
  one(
    "paper",
    "torn-square",
    "Papel rasgado quadrado",
    torn(100, 100, [6, 6, 6, 6], 91),
    "rasgo"
  ),
  one(
    "paper",
    "torn-bottom",
    "Rasgado embaixo",
    torn(140, 100, [0, 0, 11, 0], 53),
    "rasgo papel",
    140
  ),
  one(
    "paper",
    "torn-top",
    "Rasgado em cima",
    torn(140, 100, [11, 0, 0, 0], 71),
    "rasgo papel",
    140
  ),
  one(
    "paper",
    "torn-wide",
    "Faixa rasgada",
    torn(240, 90, [10, 0, 10, 0], 29),
    "rasgo papel larga",
    240,
    90
  ),
  one(
    "paper",
    "torn-side",
    "Rasgado do lado",
    torn(100, 110, [0, 11, 0, 0], 43),
    "rasgo papel direita",
    100,
    110
  ),
  one(
    "paper",
    "torn-strip",
    "Tira rasgada",
    torn(200, 46, [4, 4, 4, 4], 67),
    "rasgo papel fita",
    200,
    46
  ),
  one(
    "paper",
    "tape",
    "Fita adesiva",
    poly([
      ...Array.from(
        { length: 13 },
        (_, i): Pt => [i % 2 ? 0 : 4, (i * 44) / 12]
      ),
      ...Array.from(
        { length: 13 },
        (_, i): Pt => [i % 2 ? 180 : 176, 44 - (i * 44) / 12]
      ),
    ]),
    "washi durex",
    180,
    44
  ),
  one(
    "paper",
    "note",
    "Folha com dobra",
    "M0 0H100V78L78 100H0Z",
    "bilhete canto"
  ),
  one(
    "paper",
    "ticket",
    "Ingresso",
    "M0 0H180V28a12 12 0 0 0 0 24V80H0V52a12 12 0 0 0 0-24Z",
    "bilhete cupom",
    180,
    80
  ),
  one(
    "paper",
    "stamp",
    "Selo postal",
    perforated(84, 104, 9, 2.6),
    "carta correio picotado",
    84,
    104
  ),
  one(
    "paper",
    "stamp-wide",
    "Selo postal deitado",
    perforated(130, 90, 13, 2.8),
    "carta correio picotado",
    130,
    90
  ),
  one(
    "paper",
    "tag",
    "Etiqueta",
    `M28 0H150V80H28L0 52V28Z${oval(20, 40, 5)}`,
    "preco tag",
    150,
    80
  ),
];

const FLOWERS: FrameShape[] = [
  one(
    "flowers",
    "flower5",
    "Flor de 5 pétalas",
    waves(5, 0.42, 1.6),
    "margarida"
  ),
  one(
    "flowers",
    "flower6",
    "Flor de 6 pétalas",
    waves(6, 0.38, 1.6),
    "margarida"
  ),
  one(
    "flowers",
    "flower8",
    "Flor de 8 pétalas",
    waves(8, 0.32, 1.6),
    "margarida"
  ),
  one("flowers", "flower12", "Girassol", waves(12, 0.26, 1.5), "margarida"),
  one(
    "flowers",
    "clover",
    "Trevo de 4 folhas",
    "M50 50M50 22A25 25 0 1 1 78 50A25 25 0 1 1 50 78A25 25 0 1 1 22 50A25 25 0 1 1 50 22Z",
    "sorte quadrifolio"
  ),
  one("flowers", "soft5", "Flor redonda", waves(5, 0.22), "macia"),
  one("flowers", "soft8", "Flor larga", waves(8, 0.16), "macia"),
  one(
    "flowers",
    "tulip",
    "Tulipa",
    "M0 6C14 10 20 14 25 22C28 12 33 5 40 0C47 5 52 12 55 22C60 14 66 10 80 6C84 60 72 96 40 96C8 96 -4 60 0 6Z",
    "",
    80,
    96
  ),
];

const BLOBS: FrameShape[] = [
  one(
    "blobs",
    "blob1",
    "Mancha 1",
    blob([1, 0.86, 0.98, 1.1, 0.88, 0.82, 1.02, 1.08], 110),
    "organica bolha liquido",
    110
  ),
  one(
    "blobs",
    "blob2",
    "Mancha 2",
    blob([0.8, 1.1, 1.0, 0.75, 1.05, 1.1, 0.8, 0.95]),
    "organica bolha liquido"
  ),
  one(
    "blobs",
    "blob3",
    "Mancha 3",
    blob([1.05, 0.9, 0.72, 0.95, 1.12, 0.9, 1.05], 100, 110),
    "organica bolha liquido",
    100,
    110
  ),
  one(
    "blobs",
    "blob4",
    "Mancha 4",
    blob([0.7, 0.95, 1.2, 1.0, 0.75, 0.9, 1.25, 0.95], 140),
    "organica bolha liquido nuvem",
    140
  ),
  one(
    "blobs",
    "blob5",
    "Mancha 5",
    blob([1, 0.7, 1, 0.78, 1.05, 0.72, 0.98, 0.76, 1.02, 0.7]),
    "organica bolha splash tinta"
  ),
  one(
    "blobs",
    "blob6",
    "Mancha 6",
    blob([0.95, 1.05, 0.85, 1.15, 0.9], 120),
    "organica bolha pedra",
    120
  ),
  one(
    "blobs",
    "wave",
    "Onda",
    "M0 18C28 -8 56 -4 84 12S142 30 160 8V88C134 112 106 100 80 88S22 74 0 96Z",
    "ondulada bandeira",
    160,
    101
  ),
  one(
    "blobs",
    "brush",
    "Pincelada",
    "M4 22L58 8L52 16L150 0L128 14L178 10L160 26L180 30L156 42L176 54L140 58L160 70L96 72L108 82L30 84L44 74L6 76L22 62L0 54L18 42L2 34L20 28Z",
    "tinta pincel",
    180,
    84
  ),
];

const RETRO: FrameShape[] = [
  {
    art: `<path d="${waves(20, 0.07)}" transform="scale(.9 1.16)" fill="#8a6a34"/><ellipse cx="45" cy="58" rx="38" ry="50.5" fill="#d9b978"/><ellipse cx="45" cy="58" rx="35" ry="47" fill="#5f4620"/>`,
    cat: "retro",
    cells: [{ d: oval(45, 58, 32.5, 44.5), h: 89, w: 65, x: 12.5, y: 13.5 }],
    h: 116,
    id: "ornate-oval",
    label: "Oval antigo",
    w: 90,
    words: "ornamento camafeu vintage dourado",
  },
  {
    art:
      box(0, 0, 100, 124, "#7a5426") +
      box(3, 3, 94, 118, "#c79a5a") +
      box(8, 8, 84, 108, "#5b3a1a") +
      box(10, 10, 80, 104, "#f3e7cf"),
    cat: "retro",
    cells: [cell(17, 17, 66, 90)],
    h: 124,
    id: "classic-gold",
    label: "Quadro de parede",
    w: 100,
    words: "madeira dourado vintage museu",
  },
  one(
    "retro",
    "plaque",
    "Placa",
    "M16 0H124A16 16 0 0 0 140 16V84A16 16 0 0 0 124 100H16A16 16 0 0 0 0 84V16A16 16 0 0 0 16 0Z",
    "cantos vintage rotulo",
    140
  ),
  one(
    "retro",
    "bracket",
    "Rótulo",
    "M50 0C54 9 62 12 74 12H92V30C92 42 95 50 104 55C95 60 92 68 92 80V98H74C62 98 54 101 50 110C46 101 38 98 26 98H8V80C8 68 5 60 -4 55C5 50 8 42 8 30V12H26C38 12 46 9 50 0Z",
    "vintage ornamento",
    108,
    110,
    -4
  ),
  one("retro", "seal", "Selo redondo", waves(24, 0.07), "carimbo lacre"),
  one("retro", "seal-soft", "Biscoito", waves(12, 0.09), "carimbo lacre"),
  one(
    "retro",
    "deco",
    "Art déco",
    "M20 0H80V10H90V20H100V104H90V114H80V124H20V114H10V104H0V20H10V10H20Z",
    "degraus vintage",
    100,
    124
  ),
  one(
    "retro",
    "ogee",
    "Janela árabe",
    "M42 0C46 16 84 26 84 58V120H0V58C0 26 38 16 42 0Z",
    "marroquino arco vintage",
    84,
    120
  ),
  one(
    "retro",
    "tv-tube",
    "Tela antiga",
    "M10 6Q65 -6 120 6Q136 50 120 94Q65 106 10 94Q-6 50 10 6Z",
    "tubo televisao vintage",
    130
  ),
  one("retro", "sunburst", "Sol", star(24, 0.86), "raios vintage"),
];

const GAP = 3;
const collage = (
  id: string,
  label: string,
  w: number,
  h: number,
  cells: FrameCell[],
  words = ""
): FrameShape => ({
  cat: "collage",
  cells,
  h,
  id,
  label,
  w,
  words: `grade fotos ${words}`,
});
const COLLAGE: FrameShape[] = [
  collage(
    "duo-stack",
    "2 fotos empilhadas",
    100,
    133,
    [0, 1].map(i => cell(0, i * 68, 100, 65))
  ),
  collage(
    "duo-side",
    "2 fotos lado a lado",
    133,
    100,
    [0, 1].map(i => cell(i * 68, 0, 65, 100))
  ),
  collage(
    "trio-side",
    "3 fotos lado a lado",
    156,
    100,
    [0, 1, 2].map(i => cell(i * (50 + GAP), 0, 50, 100))
  ),
  collage("trio-big", "1 grande e 2 pequenas", 153, 100, [
    cell(0, 0, 100, 100),
    cell(103, 0, 50, 48.5),
    cell(103, 51.5, 50, 48.5),
  ]),
  collage(
    "quad",
    "4 fotos",
    103,
    103,
    [0, 1, 2, 3].map(i => cell((i % 2) * 53, Math.floor(i / 2) * 53, 50, 50)),
    "quadrado"
  ),
  collage(
    "six",
    "6 fotos",
    156,
    103,
    [0, 1, 2, 3, 4, 5].map(i =>
      cell((i % 3) * 53, Math.floor(i / 3) * 53, 50, 50)
    ),
    "mosaico"
  ),
  collage(
    "trio-pills",
    "3 pílulas",
    156,
    120,
    [0, 1, 2].map(i => cell(i * 53, i % 2 ? 12 : 0, 50, 108, 25)),
    "arredondadas"
  ),
  collage(
    "trio-discs",
    "3 círculos",
    166,
    100,
    [
      { d: oval(33, 33, 33), h: 66, w: 66, x: 0, y: 0 },
      { d: oval(100, 67, 33), h: 66, w: 66, x: 67, y: 34 },
      { d: oval(143, 24, 23), h: 46, w: 46, x: 120, y: 1 },
    ],
    "redondas bolas"
  ),
  collage(
    "slats",
    "Persiana",
    150,
    100,
    [0, 1, 2, 3, 4].map(i => cell(i * 30.6, i % 2 ? 6 : 0, 27.6, 94)),
    "tiras listras"
  ),
];

const glyphs = (cat: "letters" | "numbers", chars: string): FrameShape[] =>
  Array.from(chars).flatMap(ch => {
    const g = FRAME_GLYPHS[ch];
    return g
      ? [
          one(
            cat,
            `${cat === "letters" ? "letter" : "number"}-${ch.toLowerCase()}`,
            cat === "letters" ? `Letra ${ch}` : `Número ${ch}`,
            g[1],
            "alfabeto inicial",
            g[0]
          ),
        ]
      : [];
  });

/** Todas as molduras, na ordem das categorias. */
export const FRAME_SHAPES: FrameShape[] = [
  ...BASIC,
  ...FILM,
  ...DEVICES,
  ...PAPERS,
  ...FLOWERS,
  ...BLOBS,
  ...RETRO,
  ...COLLAGE,
  ...glyphs("letters", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"),
  ...glyphs("numbers", "0123456789"),
];

const BY_ID = new Map(FRAME_SHAPES.map(s => [s.id, s]));
export const frameShape = (id: unknown): FrameShape | undefined =>
  BY_ID.get(String(id));

/** "Em alta" do painel. */
export const TRENDING_FRAMES = [
  "square",
  "rounded",
  "disc",
  "torn",
  "phone",
  "instant",
  "arch-top",
  "heart",
  "star",
  "strip3",
  "laptop",
  "seal",
  "blob1",
  "hexagon-hollow",
  "flower5",
  "duo-stack",
  "monitor",
  "pill-tall",
  "parallelogram",
  "stamp",
  "reel3",
].flatMap(id => BY_ID.get(id) ?? []);

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Molduras que combinam com a busca (todas as palavras; vazia = nenhuma). */
export function searchFrames(query: string): FrameShape[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return FRAME_SHAPES.filter(s => {
    const cat = FRAME_CATEGORIES.find(c => c.id === s.cat)?.label ?? "";
    const text = ` ${plain(`moldura ${s.label} ${s.words ?? ""} ${cat}`)}`;
    // Uma letra ou um número sozinho é o nome da moldura ("letra a"); palavras valem pelo começo.
    return words.every(w =>
      w.length === 1 ? `${text} `.includes(` ${w} `) : text.includes(` ${w}`)
    );
  });
}

/** SVG como endereço de CSS (`url("…")`), só com o que precisa de escape. */
const svgUrl = (svg: string) =>
  `url("data:image/svg+xml,${svg
    .replace(/"/g, "'")
    .replace(/%/g, "%25")
    .replace(/#/g, "%23")
    .replace(/</g, "%3C")
    .replace(/>/g, "%3E")}")`;
const svgOf = (x: number, y: number, w: number, h: number, inner: string) =>
  svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}" preserveAspectRatio="none">${inner}</svg>`
  );

/** Máscara de um lugar (`mask-image`); `undefined` = retângulo inteiro. */
export const cellMask = (c: FrameCell): string | undefined =>
  c.d
    ? svgOf(c.x, c.y, c.w, c.h, `<path fill-rule="evenodd" d="${c.d}"/>`)
    : undefined;

/** Desenho de trás da moldura (`background-image`). */
export const frameArt = (s: FrameShape): string | undefined =>
  s.art ? svgOf(0, 0, s.w, s.h, s.art) : undefined;

/** O lugar em % da moldura. */
export const cellBox = (s: FrameShape, c: FrameCell) => {
  const pct = (v: number, of: number) =>
    `${Math.round((v / of) * 10000) / 100}%`;
  const x0 = Math.min(0, ...s.cells.map(k => k.x));
  return {
    height: pct(c.h, s.h),
    left: pct(c.x - x0, s.w),
    top: pct(c.y, s.h),
    width: pct(c.w, s.w),
  };
};
