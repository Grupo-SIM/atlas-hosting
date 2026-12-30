import { TEXT_BOX } from "../blocks/text-box.js";
import type { BlockStyle } from "../model/style.js";
import { fontStack } from "../renderer/fonts.js";
import type { SavedElement } from "./types.js";

type Level = "h1" | "h2" | "h3" | "p";

/** Um texto pronto da aba Texto: o que entra no site e a largura dele (px do site). */
export interface TextPreset {
  /** Fontes do Google que ele usa (para mostrar a amostra e para a busca). */
  fonts: string[];
  id: string;
  name: string;
  saved: SavedElement;
  width: number;
}

const HEADING = "var(--sb-font-heading)";
const BODY = "var(--sb-font-body)";

function preset(p: {
  fonts?: string[];
  id: string;
  level?: Level;
  name: string;
  /** Estilo do segundo texto (combinações). */
  second?: BlockStyle;
  props?: { ratio?: number; text2?: string };
  style: BlockStyle;
  text: string;
  width: number;
}): TextPreset {
  return {
    fonts: p.fonts ?? [],
    id: p.id,
    name: p.name,
    saved: {
      at: "",
      block: {
        ...(p.second
          ? { elStyles: { "1.2": p.second as Record<string, string | number> } }
          : {}),
        id: `text-${p.id}`,
        props: { level: p.level ?? "p", text: p.text, ...p.props },
        style: {
          textAlign: "center",
          ...p.style,
        } as Record<string, string | number>,
        type: TEXT_BOX,
      },
      key: `text:${p.id}`,
      name: p.name,
    },
    width: p.width,
  };
}

/** Botão "Adicionar uma caixa de texto". */
export const TEXT_PLAIN = preset({
  id: "plain",
  name: "Caixa de texto",
  style: { fontFamily: BODY, fontSize: 18, fontWeight: 400, lineHeight: 1.5 },
  text: "Seu parágrafo de texto",
  width: 320,
});

/** "Estilos de texto padrão": nas fontes do site. */
export const TEXT_DEFAULTS: TextPreset[] = [
  preset({
    id: "title",
    level: "h2",
    name: "Inserir um título",
    style: {
      fontFamily: HEADING,
      fontSize: 48,
      fontWeight: 700,
      lineHeight: 1.15,
    },
    text: "Inserir um título",
    width: 560,
  }),
  preset({
    id: "subtitle",
    level: "h3",
    name: "Inserir um subtítulo",
    style: {
      fontFamily: HEADING,
      fontSize: 28,
      fontWeight: 600,
      lineHeight: 1.25,
    },
    text: "Inserir um subtítulo",
    width: 420,
  }),
  preset({
    id: "body",
    name: "Inserir um pouquinho de texto",
    style: { fontFamily: BODY, fontSize: 16, fontWeight: 400, lineHeight: 1.5 },
    text: "Inserir um pouquinho de texto",
    width: 320,
  }),
];

/** Estilos de texto do painel "Fonte": mudam o texto selecionado, nas fontes do site. */
export const DOCUMENT_STYLES: TextPreset[] = (
  [
    ["title", "Título", HEADING, 48, 700, 1.15],
    ["subtitle", "Subtítulo", HEADING, 28, 600, 1.25],
    ["section", "Cabeçalho da seção", HEADING, 22, 700, 1.3],
    ["body", "Corpo", BODY, 16, 400, 1.5],
    ["caption", "Legenda", BODY, 13, 400, 1.45],
  ] as const
).map(([id, name, fontFamily, fontSize, fontWeight, lineHeight]) =>
  preset({
    id: `doc-${id}`,
    name,
    style: { fontFamily, fontSize, fontWeight, lineHeight },
    text: name,
    width: 460,
  })
);

const outline = (c: string) =>
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1.4],
    [0, 1.4],
    [-1.4, 0],
    [1.4, 0],
  ]
    .map(([x, y]) => `${x}px ${y}px 0 ${c}`)
    .join(", ");

/** "Textos com efeito": sombra, neon, contorno… só com estilos do painel, então tudo se edita depois. */
export const TEXT_EFFECTS: TextPreset[] = [
  preset({
    fonts: ["Montserrat"],
    id: "fx-shadow",
    name: "Sombra",
    style: {
      color: "#6a5ad8",
      fontFamily: fontStack("Montserrat"),
      fontSize: 56,
      fontWeight: 900,
      lineHeight: 1.1,
      textShadow: "0.06em 0.06em 0 rgba(20,18,40,0.28)",
    },
    text: "SOMBRA",
    width: 420,
  }),
  preset({
    fonts: ["Pacifico"],
    id: "fx-neon",
    name: "Neon",
    style: {
      color: "#ffffff",
      fontFamily: fontStack("Pacifico"),
      fontSize: 56,
      fontWeight: 400,
      lineHeight: 1.4,
      textShadow:
        "0 0 0.08em #ff4fd8, 0 0 0.2em #ff4fd8, 0 0 0.45em #ff1fb4, 0 0 0.8em #b1009a",
    },
    text: "Neon",
    width: 360,
  }),
  preset({
    fonts: ["Luckiest Guy"],
    id: "fx-3d",
    name: "3D",
    style: {
      color: "#ffd23f",
      fontFamily: fontStack("Luckiest Guy"),
      fontSize: 64,
      fontWeight: 400,
      lineHeight: 1.15,
      textShadow:
        "0.02em 0.02em 0 #e4572e, 0.04em 0.04em 0 #e4572e, 0.06em 0.06em 0 #e4572e, 0.08em 0.08em 0 #7a1f12",
    },
    text: "TEXTO 3D",
    width: 440,
  }),
  preset({
    fonts: ["Anton"],
    id: "fx-outline",
    name: "Contorno",
    style: {
      color: "#ffffff",
      fontFamily: fontStack("Anton"),
      fontSize: 60,
      fontWeight: 400,
      letterSpacing: "0.03em",
      lineHeight: 1.2,
      textShadow: outline("#14131a"),
    },
    text: "CONTORNO",
    width: 440,
  }),
  preset({
    fonts: ["Archivo"],
    id: "fx-marker",
    name: "Marca-texto",
    style: {
      background: "#d6f34a",
      color: "#14131a",
      fontFamily: fontStack("Archivo"),
      fontSize: 32,
      fontWeight: 700,
      lineHeight: 1.2,
      padding: "8px 14px",
    },
    text: "Marca-texto",
    width: 260,
  }),
  preset({
    fonts: ["Orbitron"],
    id: "fx-glow",
    name: "Brilho",
    style: {
      color: "#22d3ee",
      fontFamily: fontStack("Orbitron"),
      fontSize: 44,
      fontWeight: 800,
      letterSpacing: "0.06em",
      lineHeight: 1.2,
      textShadow: "0 0 0.35em rgba(34,211,238,0.75)",
    },
    text: "BRILHO",
    width: 420,
  }),
];

/** Combinação: fonte e peso do título, fonte e peso do texto de baixo. */
const pair = (
  id: string,
  text: string,
  text2: string,
  a: { font: string; size: number; weight: number } & BlockStyle,
  b: { font: string; ratio: number; weight: number } & BlockStyle
): TextPreset => {
  const { font, size, weight, ...style } = a;
  const { font: font2, ratio, weight: weight2, ...style2 } = b;
  return preset({
    fonts: [...new Set([font, font2])],
    id: `pair-${id}`,
    level: "h2",
    name: font === font2 ? font : `${font} + ${font2}`,
    props: { ratio, text2 },
    second: {
      fontFamily: fontStack(font2),
      fontWeight: weight2,
      letterSpacing: "0",
      lineHeight: 1.45,
      ...style2,
    },
    style: {
      fontFamily: fontStack(font),
      fontSize: size,
      fontWeight: weight,
      lineHeight: 1.15,
      ...style,
    },
    text,
    width: 440,
  });
};

/** "Combinações de fontes": título e texto que combinam. */
export const TEXT_PAIRS: TextPreset[] = [
  pair(
    "playfair",
    "Elegância",
    "Um texto que combina",
    { font: "Playfair Display", size: 56, weight: 700 },
    { font: "Lato", ratio: 0.34, weight: 400 }
  ),
  pair(
    "bebas",
    "GRANDE OFERTA",
    "Só até domingo",
    { font: "Bebas Neue", letterSpacing: "0.02em", size: 68, weight: 400 },
    { font: "Montserrat", ratio: 0.3, weight: 500 }
  ),
  pair(
    "pacifico",
    "Feito à mão",
    "COM MUITO CARINHO",
    { font: "Pacifico", lineHeight: 1.4, size: 52, weight: 400 },
    { font: "Josefin Sans", letterSpacing: "0.18em", ratio: 0.3, weight: 600 }
  ),
  pair(
    "oswald",
    "ÚLTIMAS NOTÍCIAS",
    "Tudo o que acontece agora",
    { font: "Oswald", size: 48, weight: 700 },
    { font: "Merriweather", ratio: 0.36, weight: 400 }
  ),
  pair(
    "grotesk",
    "Ideias novas",
    "Para o seu negócio crescer",
    { font: "Space Grotesk", letterSpacing: "-0.02em", size: 52, weight: 700 },
    { font: "Inter", ratio: 0.34, weight: 400 }
  ),
  pair(
    "cormorant",
    "Save the date",
    "12 DE SETEMBRO",
    {
      font: "Cormorant Garamond",
      fontStyle: "normal",
      size: 60,
      weight: 600,
    },
    { font: "Raleway", letterSpacing: "0.22em", ratio: 0.26, weight: 500 }
  ),
  pair(
    "anton",
    "TREINO PESADO",
    "Comece hoje mesmo",
    { font: "Anton", size: 58, weight: 400 },
    { font: "Barlow", ratio: 0.34, weight: 500 }
  ),
  pair(
    "dancing",
    "Bem-vindos",
    "Que bom ter você aqui",
    { font: "Dancing Script", size: 60, weight: 700 },
    { font: "Open Sans", ratio: 0.3, weight: 400 }
  ),
];

/** Todos os prontos (o painel e os testes). */
export const TEXT_PRESETS: TextPreset[] = [
  TEXT_PLAIN,
  ...TEXT_DEFAULTS,
  ...TEXT_EFFECTS,
  ...TEXT_PAIRS,
];

/** Texto numa fonte escolhida (busca de fontes, fontes do site e as enviadas). */
export const textInFont = (label: string, family: string): TextPreset =>
  preset({
    fonts: [],
    id: `font-${label}`,
    level: "h2",
    name: label,
    style: { fontFamily: family, fontSize: 40, lineHeight: 1.25 },
    text: label,
    width: 460,
  });

/** Largura de cada texto pronto (px do site), pela chave; os salvos pela pessoa usam `fallback`. */
const WIDTHS = new Map(TEXT_PRESETS.map(p => [p.saved.key, p.width]));
export const textWidth = (key: string, fallback = 460): number =>
  WIDTHS.get(key) ?? fallback;

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** O texto pronto aparece na busca? (nome, fontes e o que está escrito) */
export const matchesText = (p: TextPreset, query: string): boolean =>
  plain(
    [p.name, ...p.fonts, p.saved.block.props.text, p.saved.block.props.text2]
      .filter(Boolean)
      .join(" ")
  ).includes(plain(query.trim()));

const EFFECT_KEYS = [
  "background",
  "color",
  "letterSpacing",
  "padding",
  "textShadow",
] as const;

/**
 * O que muda no texto selecionado ao escolher um estilo pronto. O alinhamento dele fica; e o que um efeito anterior
 * deixou (sombra, cor, marca-texto) sai, mas só se ainda for o do efeito: cor escolhida à mão continua.
 */
export function stylePatch(
  style: BlockStyle,
  current: Record<string, string | number | undefined>
): Record<string, string | number | undefined> {
  const { textAlign: _align, ...next } = style as Record<
    string,
    string | number | undefined
  >;
  for (const key of EFFECT_KEYS)
    if (
      next[key] === undefined &&
      current[key] !== undefined &&
      TEXT_EFFECTS.some(p => p.saved.block.style?.[key] === current[key])
    )
      next[key] = undefined;
  return next;
}
