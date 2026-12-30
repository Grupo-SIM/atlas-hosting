import { FONT_CATALOG, type FontKind } from "../renderer/font-catalog.js";
import { ALL_FONTS, type FontFile, quotedFonts } from "../renderer/fonts.js";

/** Um jeito de letra: vira botão no topo da lista (desenhado na própria fonte) e palavra de busca. */
export interface FontStyleGroup {
  /** Fontes do grupo; as do tipo em `kind` entram junto. */
  fonts?: string[];
  id: string;
  kind?: FontKind;
  label: string;
  /** Fonte que desenha o botão. */
  sample: string;
  /** Outras palavras que a pessoa pode digitar para chegar nele. */
  words: string;
}

export const FONT_STYLES: FontStyleGroup[] = [
  {
    id: "manuscrita",
    kind: "hand",
    label: "Manuscrita",
    sample: "Dancing Script",
    words:
      "caligrafia cursiva letra de mao assinatura convite casamento script",
  },
  {
    fonts: [
      "Inter",
      "Roboto",
      "Open Sans",
      "Lato",
      "Montserrat",
      "Poppins",
      "Work Sans",
      "Source Sans 3",
      "IBM Plex Sans",
      "Public Sans",
      "Libre Franklin",
      "Nunito Sans",
      "Mulish",
      "Manrope",
      "Archivo",
      "Fira Sans",
      "PT Sans",
      "Arimo",
      "Roboto Slab",
      "Merriweather",
    ],
    id: "corporativo",
    label: "Corporativo",
    sample: "Montserrat",
    words: "empresa negocio profissional serio institucional neutra simples",
  },
  {
    fonts: ["Anton", "Bebas Neue", "Archivo Black", "Fjalla One", "Oswald"],
    id: "letreiro",
    kind: "display",
    label: "Letreiro",
    sample: "Bungee",
    words: "titulo cartaz placa impacto grande chamada display banner",
  },
  {
    fonts: [
      "Playfair Display",
      "Cormorant Garamond",
      "Cinzel",
      "Bodoni Moda",
      "Prata",
      "Marcellus",
      "Italiana",
      "Gilda Display",
      "DM Serif Display",
      "Instrument Serif",
      "Poiret One",
      "Forum",
      "Great Vibes",
      "Josefin Sans",
      "Libre Caslon Display",
      "Philosopher",
    ],
    id: "elegante",
    label: "Elegante",
    sample: "Playfair Display",
    words: "luxo chique sofisticada joia moda beleza fina",
  },
  {
    fonts: [
      "Poppins",
      "Outfit",
      "Sora",
      "Urbanist",
      "Plus Jakarta Sans",
      "Space Grotesk",
      "Manrope",
      "DM Sans",
      "Figtree",
      "Lexend",
      "Jost",
      "Quicksand",
      "Geist",
      "Inter Tight",
      "Bricolage Grotesque",
      "Red Hat Display",
      "Onest",
      "Albert Sans",
      "Unbounded",
      "Instrument Sans",
    ],
    id: "moderna",
    label: "Moderna",
    sample: "Outfit",
    words: "atual limpa startup geometrica minimalista arredondada",
  },
  {
    id: "serifada",
    kind: "serif",
    label: "Serifada",
    sample: "Lora",
    words: "serifa classica livro jornal tradicional leitura advocacia",
  },
  {
    fonts: [
      "Fredoka",
      "Baloo 2",
      "Lilita One",
      "Luckiest Guy",
      "Bangers",
      "Chewy",
      "Comic Neue",
      "Titan One",
      "Balsamiq Sans",
      "Patrick Hand",
      "Gochi Hand",
      "Pangolin",
      "Grandstander",
      "Changa One",
      "Carter One",
      "Bowlby One",
      "Concert One",
      "Comfortaa",
    ],
    id: "divertida",
    label: "Divertida",
    sample: "Lilita One",
    words: "infantil crianca alegre festa quadrinhos desenho brincadeira",
  },
  {
    fonts: [
      "Orbitron",
      "Rajdhani",
      "Exo 2",
      "Audiowide",
      "Oxanium",
      "Share Tech",
      "Bai Jamjuree",
      "Play",
      "Tektur",
      "Goldman",
      "Saira",
      "Chakra Petch",
      "Michroma",
    ],
    id: "tecnologia",
    kind: "mono",
    label: "Tecnologia",
    sample: "Orbitron",
    words: "tech futurista digital games jogo codigo computador monoespacada",
  },
  {
    fonts: [
      "Lobster",
      "Pacifico",
      "Righteous",
      "Monoton",
      "Limelight",
      "Rye",
      "Special Elite",
      "Press Start 2P",
      "VT323",
      "Bungee",
      "Abril Fatface",
      "Alfa Slab One",
      "Playball",
      "Courier Prime",
      "Silkscreen",
      "Oleo Script",
      "Yellowtail",
    ],
    id: "retro",
    label: "Retrô",
    sample: "Righteous",
    words: "vintage antiga anos 70 80 maquina de escrever pixel faroeste",
  },
  {
    fonts: [
      "Oswald",
      "Bebas Neue",
      "Anton",
      "Barlow Condensed",
      "Roboto Condensed",
      "Fjalla One",
      "Archivo Narrow",
      "PT Sans Narrow",
      "Barlow Semi Condensed",
      "Sofia Sans Condensed",
      "Staatliches",
      "Unica One",
      "Abel",
      "Smooch Sans",
    ],
    id: "condensada",
    label: "Condensada",
    sample: "Bebas Neue",
    words: "estreita fina alta esporte noticia compacta",
  },
];

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const KIND = new Map(FONT_CATALOG.map(f => [f.name, f.kind]));

/** As fontes, da mais usada para a menos usada (as que não estão no catálogo, no fim). */
export const POPULAR_FONTS: string[] = [
  ...FONT_CATALOG.map(f => f.name),
  ...ALL_FONTS.filter(f => !KIND.has(f)),
];

/** Fontes de um estilo: as escolhidas a dedo primeiro, depois as do tipo dele por popularidade. */
export function fontsOfStyle(id: string): string[] {
  const g = FONT_STYLES.find(s => s.id === id);
  if (!g) return [];
  const known = new Set(ALL_FONTS);
  return [
    ...new Set([
      ...(g.fonts ?? []).filter(f => known.has(f)),
      ...(g.kind ? POPULAR_FONTS.filter(f => KIND.get(f) === g.kind) : []),
    ]),
  ];
}

/**
 * Busca: pelo nome (o que começa com o texto vem antes) e, com 3 letras ou mais, pelo estilo ("caligrafia",
 * "corporativo", "infantil"…).
 */
export function searchFonts(query: string, custom: FontFile[] = []): string[] {
  const q = plain(query);
  if (!q) return [];
  const names = [...custom.map(c => c.name), ...POPULAR_FONTS];
  const hits = names.filter(n => plain(n).includes(q));
  const starts = (n: string) => (plain(n).startsWith(q) ? 0 : 1);
  hits.sort((a, b) => starts(a) - starts(b));
  const styles =
    q.length < 3
      ? []
      : FONT_STYLES.filter(g =>
          `${plain(g.label)} ${g.words}`
            .split(" ")
            .some(w => w.startsWith(q) || (w.length > 3 && q.startsWith(w)))
        );
  return [...new Set([...hits, ...styles.flatMap(g => fontsOfStyle(g.id))])];
}

/** Nome da família num `font-family` (`'Lora', sans-serif` → `Lora`); variável do tema não tem nome aqui. */
export function fontName(value: string | undefined): string | undefined {
  const first = value
    ?.split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");
  return first && !/^(var\(|inherit$|initial$)/.test(first) ? first : undefined;
}

/** Fontes do documento: título e texto do tema, as usadas em algum item e as enviadas pela pessoa. */
export function documentFonts(
  site: { theme: Record<string, string> },
  theme: { body: string; heading: string },
  custom: FontFile[]
): string[] {
  const json = JSON.stringify(site);
  const known = new Set([...ALL_FONTS, ...custom.map(c => c.name)]);
  const used = quotedFonts(json);
  return [
    ...new Set(
      [
        fontName(theme.heading),
        fontName(theme.body),
        ...POPULAR_FONTS.filter(f => used.has(f)),
        ...custom.map(c => c.name),
      ].filter((f): f is string => Boolean(f && known.has(f)))
    ),
  ];
}

/** O que combina com cada tipo de fonte de título. */
const MATCHES: Record<FontKind, string[]> = {
  display: [
    "Montserrat",
    "Barlow",
    "Open Sans",
    "Bebas Neue",
    "Work Sans",
    "Poppins",
    "Oswald",
    "Roboto Condensed",
  ],
  hand: [
    "Josefin Sans",
    "Raleway",
    "Playfair Display",
    "Lato",
    "Great Vibes",
    "Cormorant Garamond",
    "Quicksand",
    "Dancing Script",
  ],
  mono: [
    "Space Grotesk",
    "Inter",
    "IBM Plex Sans",
    "JetBrains Mono",
    "Sora",
    "Manrope",
    "Rajdhani",
    "Roboto",
  ],
  sans: [
    "Poppins",
    "Playfair Display",
    "DM Sans",
    "Montserrat",
    "Lora",
    "Outfit",
    "Oswald",
    "Dancing Script",
  ],
  serif: [
    "Lato",
    "Source Sans 3",
    "Cormorant Garamond",
    "Raleway",
    "Playfair Display",
    "Montserrat",
    "EB Garamond",
    "Great Vibes",
  ],
};

/** Recomendadas: as que combinam com o título do site, sem repetir as que ele já usa. */
export function recommendedFonts(inUse: readonly string[]): string[] {
  const kind = KIND.get(inUse[0] ?? "") ?? "sans";
  return MATCHES[kind].filter(f => !inUse.includes(f)).slice(0, 6);
}

const RECENT_KEY = "atlas-sb-fontes";
const RECENT_MAX = 6;

/** A lista de recentes com esta na frente. */
export const withRecent = (list: readonly string[], name: string): string[] =>
  [name, ...list.filter(f => f !== name)].slice(0, RECENT_MAX);

/** Usadas recentemente neste navegador (vazio sem armazenamento, como na aba anônima). */
export function readRecentFonts(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw)
      ? raw
          .filter((f): f is string => typeof f === "string")
          .slice(0, RECENT_MAX)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentFont(name: string): string[] {
  const next = withRecent(readRecentFonts(), name);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Sem armazenamento: só não lembra.
  }
  return next;
}

export const WEIGHT_LABELS: Record<number, string> = {
  100: "Finíssimo",
  200: "Extraleve",
  300: "Leve",
  400: "Normal",
  500: "Médio",
  600: "Seminegrito",
  700: "Negrito",
  800: "Extranegrito",
  900: "Black",
};
