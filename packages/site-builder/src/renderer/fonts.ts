import { CENTRAL_EXTRA_FONTS, isCentral } from "./central.js";
import { CONSULTORIA_EXTRA_FONTS, isConsultoria } from "./consultoria.js";
import { CORTE_EXTRA_FONTS, isCorte } from "./corte.js";
import { DIARIO_EXTRA_FONTS, isDiario } from "./diario.js";
import { FONT_CATALOG } from "./font-catalog.js";
import { FUNDACAO_EXTRA_FONTS, isFundacao } from "./fundacao.js";
import { GATILHOS_EXTRA_FONTS, isGatilhos } from "./gatilhos.js";
import { GRANA_EXTRA_FONTS, isGrana } from "./grana.js";
import { HABILIDADES_EXTRA_FONTS, isHabilidades } from "./habilidades.js";
import { IGREJA_EXTRA_FONTS, isIgreja } from "./igreja.js";
import { INSTAFAN_EXTRA_FONTS, isInstafan } from "./instafan.js";
import { isMotorista, MOTORISTA_EXTRA_FONTS } from "./motorista.js";
import { isOutroLado, OUTROLADO_EXTRA_FONTS } from "./outrolado.js";
import { isPagaTg, PAGATG_EXTRA_FONTS } from "./pagatg.js";
import { isPousada, POUSADA_EXTRA_FONTS } from "./pousada.js";
import { isPresets, PRESETS_EXTRA_FONTS } from "./presets.js";
import { isRaiz, RAIZ_EXTRA_FONTS } from "./raiz.js";
import { isSaut, SAUT_EXTRA_FONTS } from "./saut.js";
import { isSeguidores, SEGUIDORES_EXTRA_FONTS } from "./seguidores.js";
import { isSim, SIM_EXTRA_FONTS } from "./sim.js";
import { isSorveteria, SORVETERIA_EXTRA_FONTS } from "./sorveteria.js";
import { isSpy, SPY_EXTRA_FONTS } from "./spyhacker.js";
import { isUniverso, UNIVERSO_EXTRA_FONTS } from "./universo.js";
import { isViralpack, VIRALPACK_EXTRA_FONTS } from "./viralpack.js";
import { isVslMilionario, VSLMILIONARIO_EXTRA_FONTS } from "./vslmilionario.js";

/** Fontes de base dos templates (Google Fonts). O valor vai direto para `fontHeading`/`fontBody`. */
export const SITE_FONTS = [
  "Anek Devanagari",
  "Bai Jamjuree",
  "Be Vietnam Pro",
  "Content",
  "Mulish",
  "Poppins",
  "Rajdhani",
  "Red Hat Display",
  "Red Hat Text",
  "Roboto",
  "Sora",
  "Geist",
  "Plus Jakarta Sans",
  "Manrope",
  "DM Sans",
  "Space Grotesk",
  "Lora",
  "Inter",
  "Montserrat",
  "Orbitron",
  "Open Sans",
  "Lato",
  "Nunito",
  "Raleway",
  "Oswald",
  "Playfair Display",
  "Merriweather",
  "Bebas Neue",
  "Anton",
  "Rubik",
  "Work Sans",
  "Barlow",
  "Archivo",
  "Fira Sans",
  "Josefin Sans",
  "Luckiest Guy",
  "Outfit",
  "Inter Tight",
  "Newsreader",
  "Source Sans 3",
  "Libre Baskerville",
  "Cormorant Garamond",
  "Pacifico",
  "Lobster",
  "Dancing Script",
] as const;

/** Todas as que a pessoa pode escolher: as de base primeiro (a ordem delas no endereço do CSS não muda) e o catálogo. */
export const ALL_FONTS: readonly string[] = [
  ...SITE_FONTS,
  ...FONT_CATALOG.map(f => f.name).filter(
    f => !(SITE_FONTS as readonly string[]).includes(f)
  ),
];
const KNOWN_FONTS = new Set(ALL_FONTS);

/** Pesos que o Google Fonts oferece quando não são os padrões (pedir um peso inexistente derruba o CSS inteiro). */
const FONT_WEIGHTS: Record<string, string> = {
  "Anek Devanagari": "300;400;500;600;700",
  Anybody: "400;900",
  "Be Vietnam Pro": "300;400;500;600;700;800;900",
  "Cherry Cream Soda": "400",
  "Cinzel Decorative": "400;700;900",
  Content: "400;700",
  Electrolize: "400",
  Hind: "300;400;500;600;700",
  // A variante `saut` usa Inter Tight 400–800 e Newsreader 500–600 (só o título do hero).
  "Inter Tight": "400;500;600;800",
  // Josefin Sans vai de 100 a 700 no Google (o padrão pede 900 e derruba o CSS); a variante `pousada` usa 400–700.
  "Josefin Sans": "400;500;600;700",
  // Luckiest Guy só existe no peso 400 (pedir outro derruba o CSS); a variante `sorveteria` usa também Outfit 400/600/800/900.
  "Luckiest Guy": "400",
  Montserrat: "300;400;500;600;700;800;900",
  Newsreader: "500;600",
  Orbitron: "400;500;600;700;800;900",
  // Oswald vai de 200 a 700 no Google (o padrão pede 900 e derruba o CSS); a variante `universo` usa 400–700.
  Oswald: "400;500;600;700",
  Outfit: "400;600;800;900",
  "Playfair Display": "400;500;600;700;800;900",
  "Plus Jakarta Sans": "300;400;500;600;700",
  Rajdhani: "300;400;500;600;700",
  Raleway: "200;300;400;500;600;700;800;900",
  // O Google não tem Titillium Web 500 (nem 400 no pedido do original): pedir peso inexistente derruba o CSS inteiro.
  "Titillium Web": "200;300",
};

/**
 * Fontes que precisam de itálico: pares `ital,wght` (`0` = reta, `1` = itálica) pedidos no lugar da lista de pesos.
 * Sem entrada aqui a URL é a de sempre (só `wght`), então as fontes dos outros templates não mudam.
 * O Google exige as tuplas em ordem crescente (`0,…` antes de `1,…`).
 */
export const FONT_ITALIC: Record<string, string> = {
  // Lora só tem 400–700; o corpo do post e o copyright do Diário Aberto usam o itálico de verdade.
  Lora: "0,400;0,500;0,600;0,700;1,400",
  "Noto Serif Display": "1,300",
};

const DEFAULT_WEIGHTS = "300;400;500;600;700;900";

/** Pesos que o site carrega desta fonte (os que ela tem e o endereço do CSS pede). */
export function fontWeights(name: string): number[] {
  const asked = (FONT_WEIGHTS[name] ?? DEFAULT_WEIGHTS).split(";").map(Number);
  const has = FONT_CATALOG.find(f => f.name === name)?.weights;
  return has ? asked.filter(w => has.includes(w)) : asked;
}

/** Fontes citadas num texto como `'Nome'` (o site em JSON), numa passada só: o catálogo é grande. */
export function quotedFonts(json: string): Set<string> {
  const out = new Set<string>();
  for (const m of json.matchAll(/'(?=([A-Z][A-Za-z0-9 ]{1,39})')/g))
    if (m[1] && KNOWN_FONTS.has(m[1])) out.add(m[1]);
  return out;
}

export const fontStack = (name: string) => `'${name}', sans-serif`;

/** Nome da fonte do tema, se for uma das conhecidas. */
/**
 * O valor da fonte do tema cita a família com ou sem aspas (`'Raleway', sans-serif` ou só `Raleway`).
 * Sites criados com a forma sem aspas também precisam baixar a fonte do Google Fonts.
 */
export function usesFont(value: string | undefined, name: string): boolean {
  const v = value ?? "";
  const i = v.indexOf(name);
  if (i < 0) return false;
  const before = v[i - 1];
  const after = v[i + name.length];
  // antes: início, espaço, aspas ou vírgula; depois: fim, aspas ou vírgula (um espaço seguiria outra palavra, ex. "Roboto Slab")
  const edge = (c: string | undefined, re: RegExp) =>
    c === undefined || re.test(c);
  return edge(before, /[\s'",]/) && edge(after, /['",]/);
}

export function themeFont(theme: Record<string, string>): string | undefined {
  const raw = theme.fontBody ?? theme.fontHeading ?? "";
  return ALL_FONTS.find(f => usesFont(raw, f));
}

/** Fonte enviada pelo usuário (arquivo no storage); vira `@font-face` com o nome dado. */
export interface FontFile {
  name: string;
  url: string;
}

const FONT_NAME = /^[A-Za-z0-9 _-]{1,40}$/;
const FONT_URL = /^(https?:\/\/|\/)[^\s"'()<>;{}\\]+$/;

/** Lê `theme.fontFiles` (JSON); descarta o que não for nome simples + URL http(s)/caminho do site. */
export function customFonts(theme: Record<string, string>): FontFile[] {
  try {
    const raw: unknown = JSON.parse(theme.fontFiles || "[]");
    if (!Array.isArray(raw)) return [];
    const out: FontFile[] = [];
    for (const f of raw.slice(0, 20)) {
      const name = typeof f?.name === "string" ? f.name.trim() : "";
      const url = typeof f?.url === "string" ? f.url : "";
      if (FONT_NAME.test(name) && FONT_URL.test(url)) out.push({ name, url });
    }
    return out;
  } catch {
    return [];
  }
}

export const fontFaceCss = (fonts: FontFile[]) =>
  fonts
    .map(
      f =>
        `@font-face{font-family:'${f.name}';src:url('${f.url}');font-display:swap}`
    )
    .join("");

/**
 * Resultado por site: procurar as fontes converte o site inteiro em texto (`JSON.stringify`), e a publicação desenha
 * todas as páginas com o mesmo objeto. Sem isto, num portal com ~280 páginas eram ~60% do tempo de gerar o HTML (o
 * site inteiro virava texto uma vez por página). O site é imutável (cada edição é um objeto novo).
 */
const stylesheetCache = new WeakMap<object, Map<string, string | null>>();

/**
 * URL do CSS do Google Fonts: fontes do tema + qualquer fonte conhecida usada em estilos de
 * blocos/elementos (`'Nome'` no JSON do site). Só nomes da lista, nunca texto do usuário.
 */
export function fontStylesheet(
  site: {
    theme: Record<string, string>;
  },
  /** Templates de origem de elementos salvos usados no site: as fontes fixas deles também vão. */
  originVariants: string[] = []
): string | null {
  const key = originVariants.join("|");
  let bySite = stylesheetCache.get(site);
  if (bySite?.has(key)) return bySite.get(key) ?? null;
  const url = buildFontStylesheet(site, originVariants);
  if (!bySite) {
    bySite = new Map();
    stylesheetCache.set(site, bySite);
  }
  bySite.set(key, url);
  return url;
}

function buildFontStylesheet(
  site: {
    theme: Record<string, string>;
  },
  originVariants: string[]
): string | null {
  const theme = site.theme;
  const names: string[] = [];
  for (const key of ["fontBody", "fontHeading", "fontAccent"]) {
    const found = ALL_FONTS.find(f => usesFont(theme[key], f));
    if (found && !names.includes(found)) names.push(found);
  }
  const used = quotedFonts(JSON.stringify(site));
  for (const f of ALL_FONTS)
    if (!names.includes(f) && used.has(f)) names.push(f);
  if (names.length === 0) return null;
  // Fontes fixas de cada template (o do site e o de origem de elementos salvos de outro template).
  for (const t of [
    theme,
    ...originVariants.map(variant => ({ ...theme, variant })),
  ]) {
    // A variante spyhacker usa fontes extras em alguns blocos (fixas, nunca texto do usuário).
    if (isSpy(t))
      for (const extra of SPY_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    // A variante central usa Poppins/Roboto nos posts e nos botões (fixas, nunca texto do usuário).
    if (isCentral(t))
      for (const extra of CENTRAL_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isSeguidores(t))
      for (const extra of SEGUIDORES_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isMotorista(t))
      for (const extra of MOTORISTA_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isRaiz(t))
      for (const extra of RAIZ_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isSim(t))
      for (const extra of SIM_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isOutroLado(t))
      for (const extra of OUTROLADO_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isHabilidades(t))
      for (const extra of HABILIDADES_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isInstafan(t))
      for (const extra of INSTAFAN_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isCorte(t))
      if (isViralpack(t))
        for (const extra of VIRALPACK_EXTRA_FONTS)
          if (!names.includes(extra)) names.push(extra);
    if (isGrana(t))
      for (const extra of GRANA_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    for (const extra of CORTE_EXTRA_FONTS)
      if (!names.includes(extra)) names.push(extra);
    if (isGatilhos(t))
      for (const extra of GATILHOS_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isVslMilionario(t))
      for (const extra of VSLMILIONARIO_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isPresets(t))
      for (const extra of PRESETS_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isPagaTg(t))
      for (const extra of PAGATG_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isDiario(t))
      for (const extra of DIARIO_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isConsultoria(t))
      for (const extra of CONSULTORIA_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isIgreja(t))
      for (const extra of IGREJA_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isPousada(t))
      for (const extra of POUSADA_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isSaut(t))
      for (const extra of SAUT_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isSorveteria(t))
      for (const extra of SORVETERIA_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isFundacao(t))
      for (const extra of FUNDACAO_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
    if (isUniverso(t))
      for (const extra of UNIVERSO_EXTRA_FONTS)
        if (!names.includes(extra)) names.push(extra);
  }
  const families = names
    .map(n => {
      const family = n.replaceAll(" ", "+");
      const italic = FONT_ITALIC[n];
      return italic
        ? `family=${family}:ital,wght@${italic}`
        : `family=${family}:wght@${FONT_WEIGHTS[n] ?? DEFAULT_WEIGHTS}`;
    })
    .join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}
