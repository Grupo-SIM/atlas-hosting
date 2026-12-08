/** Estilo por bloco, editado no painel de propriedades. Só estas propriedades CSS são aceitas. */
export const BLOCK_STYLE_KEYS = [
  "alignItems",
  // Alinhamento de um item na coluna flex que as setinhas criam (mantém o botão do tamanho e no lado de antes).
  "alignSelf",
  "animation",
  "aspectRatio",
  "background",
  "borderColor",
  "borderRadius",
  "borderStyle",
  "borderWidth",
  "boxShadow",
  "color",
  "display",
  "flexDirection",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "frame",
  "gap",
  "height",
  "hoverBackground",
  "hoverBorderColor",
  "hoverColor",
  // Alinhamento dos itens de uma fileira (ex.: os ícones das redes sociais): esquerda, centro ou direita.
  "justifyContent",
  "margin",
  "maxWidth",
  "minHeight",
  "objectFit",
  "opacity",
  "order",
  "padding",
  "position",
  "textAlign",
  "textDecoration",
  "textShadow",
  "textTransform",
  "translate",
  "width",
  "zIndex",
] as const;

export type BlockStyleKey = (typeof BLOCK_STYLE_KEYS)[number];
export type BlockStyle = Partial<Record<BlockStyleKey, string | number>>;

const allowed = new Set<string>(BLOCK_STYLE_KEYS);

/** Tamanho máximo de um valor de estilo (gradientes e sombras com várias camadas cabem com folga). */
export const STYLE_VALUE_MAX = 600;

/** Valores vão para `style` do React (escapados), mas `;{}<>` nunca fazem sentido num valor CSS. */
const safeValue = (v: unknown) =>
  typeof v === "number"
    ? Number.isFinite(v)
    : typeof v === "string" &&
      v.length <= STYLE_VALUE_MAX &&
      !/[;{}<>]/.test(v);

/** Esta propriedade, com este valor, pode ser gravada? (chave da lista e valor sem nada suspeito) */
export const isStyleEntry = (key: string, value: unknown): boolean =>
  allowed.has(key) && safeValue(value);

/** Descarta chaves fora da lista e valores suspeitos — vale para dado salvo antes da validação também. */
export function cleanStyle(
  style: Record<string, string | number> | undefined
): BlockStyle | undefined {
  if (!style) return undefined;
  const out: BlockStyle = {};
  for (const [key, value] of Object.entries(style)) {
    if (isStyleEntry(key, value)) {
      out[key as BlockStyleKey] = value;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

export const isValidStyle = (style: Record<string, string | number>) =>
  Object.entries(style).every(([k, v]) => isStyleEntry(k, v));

/** Caminho de um elemento dentro do bloco: posições `nth-child` separadas por ponto (ex.: "1.2.1"). */
export const ELEMENT_PATH = /^\d{1,3}(\.\d{1,3}){0,11}$/;

/**
 * Caminho de estilo (`elStyles`): o `ELEMENT_PATH` ou com `*` no lugar do item de uma lista repetida (ex.:
 * "1.1.*.2" = o 2º elemento de cada card do feed). O estilo vale para todos os itens da lista, inclusive os que entrarem
 * depois (post novo). Só os estilos aceitam `*`; grupos, efeitos e links usam caminhos exatos.
 */
export const STYLE_PATH = /^(\d{1,3}|\*)(\.(\d{1,3}|\*)){0,11}$/;

const UNITLESS = new Set([
  "aspectRatio",
  "opacity",
  "fontWeight",
  "order",
  "zIndex",
]);

/** Cores "ao passar o mouse": viram uma regra `:hover`, nunca estilo inline. */
export const HOVER_STYLE_PROPS = {
  hoverBackground: "background",
  hoverBorderColor: "border-color",
  hoverColor: "color",
} as const;

const isHoverKey = (k: string): k is keyof typeof HOVER_STYLE_PROPS =>
  k in HOVER_STYLE_PROPS;

/** Regra `:hover` com as cores de hover do estilo (vazio se não houver nenhuma). */
export function hoverCss(
  selector: string,
  style: Record<string, string | number> | undefined
): string {
  if (!style) return "";
  const decls = Object.entries(style)
    .filter(
      ([k, v]) =>
        isHoverKey(k) &&
        v !== undefined &&
        v !== null &&
        String(v).trim() !== ""
    )
    .map(
      ([k, v]) =>
        `${HOVER_STYLE_PROPS[k as keyof typeof HOVER_STYLE_PROPS]}:${v}!important`
    )
    .join(";");
  return decls ? `${selector}:hover{${decls}}` : "";
}

/** CSS (com `!important`, para vencer estilos inline do bloco) dos estilos por elemento de um bloco. */
export function elementStylesCss(
  blockId: string,
  elStyles: Record<string, Record<string, string | number>> | undefined,
  /** Fundo da página (`theme.bg`): decide preto ou branco em `siblingColorCss`. */
  pageBg?: string
): string {
  if (!elStyles) return "";
  const id = blockId.replace(/["<>]/g, "");
  let css = "";
  for (const [path, raw] of Object.entries(elStyles)) {
    const style = STYLE_PATH.test(path) ? cleanStyle(raw) : undefined;
    if (!style) continue;
    // `*` = todos os itens da lista repetida (cards, linhas do feed), inclusive os que entrarem depois.
    const selector = path
      .split(".")
      .map(n => (n === "*" ? ">*" : `>:nth-child(${Number(n)})`))
      .join("");
    const decls = Object.entries(style)
      .filter(([k]) => k !== "translate" && k !== "frame" && !isHoverKey(k))
      .map(([k, v]) => {
        const prop = k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
        const value =
          typeof v === "number" && !UNITLESS.has(k) && v !== 0 ? `${v}px` : v;
        // Proporção definida: a altura vem dela, então o mínimo do espaço vazio não pode segurar a caixa.
        return k === "aspectRatio"
          ? `${prop}:${value}!important;min-height:0!important`
          : `${prop}:${value}!important`;
      })
      .join(";");
    if (decls) css += `[data-block-id="${id}"]${selector}{${decls}}`;
    css += hoverCss(`[data-block-id="${id}"]${selector}`, style);
    css += translateCss(`[data-block-id="${id}"]${selector}`, style.translate);
    css += frameCss(
      `[data-block-id="${id}"]${selector}`,
      `[data-block-id="${id}"]${selector.split(">:nth-child").slice(0, -1).join(">:nth-child")}`,
      style.frame
    );
    css += inheritedCss(`[data-block-id="${id}"]${selector}`, style);
  }
  css += siblingColorCss(id, elStyles, pageBg);
  return css;
}

/**
 * Fundo e letras de tudo num escopo (`root`: a raiz `.sb` do site): a cor do site inteiro (tema) e a de uma página.
 * Vai no CSS antes dos blocos e com o peso de uma classe (`:where`), então a cor própria de um bloco ou item vence;
 * entre site e página, a da página vem depois e vence. Valor inválido é ignorado.
 */
export function colorsCss(
  root: string,
  colors: { bg?: string; text?: string } | undefined
): string {
  let css = "";
  const text = colors?.text?.trim();
  const bg = colors?.bg?.trim();
  if (text && isStyleEntry("color", text))
    css += `${root} :where(*){color:${text}!important}`;
  if (bg && isStyleEntry("background", bg)) {
    const prop = /gradient|url\(/i.test(bg) ? "background" : "background-color";
    css += `${root}{background:${bg}!important}${root} [data-block-id]>:where(:not(style,script,.sb-free)){${prop}:${bg}!important}`;
  }
  return css;
}

/** Preto ou branco legível sobre o fundo (hex); fundo desconhecido = preto. */
export function contrastText(bg: string | undefined): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((bg ?? "").trim());
  if (!m?.[1]) return "#111111";
  const h =
    m[1].length === 3
      ? m[1]
          .split("")
          .map(c => c + c)
          .join("")
      : m[1];
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = Number.parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? "#111111" : "#ffffff";
}

/**
 * Cor dos itens irmãos que não têm cor própria (ex.: um link novo no menu): quando pelo menos dois irmãos receberam
 * cor à mão, os outros do grupo usam a cor que mais aparece entre eles; sem uma que mais apareça (empate), preto ou
 * branco conforme o fundo da página. Os que têm cor própria continuam com a deles (seletor por caminho, mais
 * específico). Grupo sem cor definida fica como o template desenhou.
 */
export function siblingColorCss(
  id: string,
  elStyles: Record<string, Record<string, string | number>>,
  pageBg?: string
): string {
  const groups = new Map<string, string[]>();
  for (const [path, raw] of Object.entries(elStyles)) {
    const color = raw?.color;
    if (!(ELEMENT_PATH.test(path) && path.includes("."))) continue;
    if (typeof color !== "string" || !isStyleEntry("color", color.trim()))
      continue;
    if (!color.trim()) continue;
    const parent = path.slice(0, path.lastIndexOf("."));
    groups.set(parent, [...(groups.get(parent) ?? []), color.trim()]);
  }
  let css = "";
  for (const [parent, colors] of groups) {
    if (colors.length < 2) continue;
    const counts = new Map<string, number>();
    for (const c of colors)
      counts.set(c.toLowerCase(), (counts.get(c.toLowerCase()) ?? 0) + 1);
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const [top, second] = ranked;
    const pick =
      top && top[1] > (second?.[1] ?? 0) ? top[0] : contrastText(pageBg);
    const selector = parent
      .split(".")
      .map(n => `>:nth-child(${Number(n)})`)
      .join("");
    css += `[data-block-id="${id}"]${selector}>*{color:${pick}!important}`;
  }
  return css;
}

/**
 * O que se escolhe para um bloco ou item vale para tudo dentro dele, que costuma ter `font-family` e `color` próprios
 * do template: a fonte e a cor do texto vão para todos os filhos; com `block`, a cor de fundo vai também para as caixas
 * de cima do conteúdo (a seção do bloco cobre o fundo do invólucro). Os seletores dos filhos ficam em `:where()`, com
 * o peso de um atributo só: um item que tem cor própria (`elementStylesCss`, seletor por caminho) continua com a dele.
 * `root` é o seletor do próprio bloco ou item.
 */
export function inheritedCss(
  root: string,
  style: BlockStyle | undefined,
  block = false
): string {
  if (!style) return "";
  const decls = [
    style.fontFamily ? `font-family:${style.fontFamily}!important` : "",
    style.color ? `color:${style.color}!important` : "",
  ]
    .filter(Boolean)
    .join(";");
  let css = decls ? `${root} :where(*){${decls}}` : "";
  const bg = block ? style.background : undefined;
  if (bg !== undefined && String(bg).trim() !== "") {
    // Cor lisa vira `background-color`, para não apagar a imagem de fundo da seção; degradê precisa do `background`.
    const prop = /gradient|url\(/i.test(String(bg))
      ? "background"
      : "background-color";
    css += `${root}>:where(:not(style,script,.sb-free)){${prop}:${bg}!important}`;
  }
  return css;
}

const TRANSLATE_VALUE = /^-?\d+(\.\d+)?px -?\d+(\.\d+)?px$/;

/**
 * Deslocamento livre (`translate: Xpx Ypx`). Só vale em tela larga: no celular/tablet o item volta
 * ao lugar, senão ele sairia da tela. `.sb-narrow` é o preview estreito do editor.
 */
export function translateCss(
  selector: string,
  value: string | number | undefined
): string {
  if (typeof value !== "string" || !TRANSLATE_VALUE.test(value)) return "";
  return `@media (min-width:861px){${selector}{translate:${value}!important}}.sb-narrow ${selector}{translate:none!important}`;
}

/**
 * Enquadramento de imagem: zoom e posição dentro da moldura. Guardado como `"zoom x y"` (ex.: `"1.5 -20 10"`):
 * zoom de 1 a 4 e x/y de -100 a 100 (% do quanto a foto pode andar para cada lado; positivo empurra a foto
 * para a direita/baixo). O zoom é `scale` dentro da moldura, que passa a cortar o que sobra (`overflow:hidden`).
 */
export interface Frame {
  x: number;
  y: number;
  z: number;
}

export const FRAME_ZOOM_MAX = 4;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : 0));

export function parseFrame(value: unknown): Frame {
  const [z, x, y] = String(value ?? "")
    .trim()
    .split(/\s+/)
    .map(Number);
  return {
    x: clamp(x ?? 0, -100, 100),
    y: clamp(y ?? 0, -100, 100),
    z: clamp(z ?? 1, 1, FRAME_ZOOM_MAX) || 1,
  };
}

export const isDefaultFrame = (f: Frame) => f.z <= 1 && f.x === 0 && f.y === 0;

export const formatFrame = (f: Frame): string =>
  `${Math.round(clamp(f.z, 1, FRAME_ZOOM_MAX) * 100) / 100} ${Math.round(clamp(f.x, -100, 100))} ${Math.round(clamp(f.y, -100, 100))}`;

/** Declarações CSS (sem `!important`) do enquadramento, como pares propriedade/valor. */
export function frameDecls(f: Frame): Record<string, string> {
  const shift = (f.z - 1) / 2;
  return {
    "object-fit": "cover",
    "object-position": `${50 - f.x / 2}% ${50 - f.y / 2}%`,
    transform:
      f.z > 1
        ? `translate(${(f.x * shift).toFixed(2)}%,${(f.y * shift).toFixed(2)}%) scale(${f.z})`
        : "none",
  };
}

const FRAME_VALUE = /^\d+(\.\d+)? -?\d+ -?\d+$/;

export function frameCss(
  selector: string,
  parentSelector: string,
  value: string | number | undefined
): string {
  if (typeof value !== "string" || !FRAME_VALUE.test(value.trim())) return "";
  const f = parseFrame(value);
  if (isDefaultFrame(f)) return "";
  const decls = Object.entries(frameDecls(f))
    .map(([k, v]) => `${k}:${v}!important`)
    .join(";");
  return `${selector}{${decls}}${f.z > 1 ? `${parentSelector}{overflow:hidden!important}` : ""}`;
}
