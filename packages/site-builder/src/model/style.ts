import { type ByDevice, DEVICE_IDS, DEVICE_MEDIA } from "./device.js";
import { iconValueUrl, isIconPath } from "./icon-set.js";

/** Estilo por bloco, editado no painel de propriedades. Só estas propriedades CSS são aceitas. */
export const BLOCK_STYLE_KEYS = [
  "alignItems",
  // Alinhamento de um item na coluna flex que as setinhas criam (mantém o botão do tamanho e no lado de antes).
  "alignSelf",
  "animation",
  "aspectRatio",
  // Vidro fosco: desfoca o que está atrás do item (`blur(8px)`), visto através de um fundo semitransparente.
  "backdropFilter",
  "background",
  "borderColor",
  "borderRadius",
  "borderStyle",
  "borderWidth",
  "boxShadow",
  // Caixa diminuída pelas alças abaixo do que tem dentro: a altura dela (`"420px visible"`), com o conteúdo passando por
  // cima, como no Canva. Sem o `visible` (gravados antes), corta o resto. Só em tela larga (`footprintCss`): no celular o
  // texto ocupa mais altura e a caixa volta a caber tudo.
  "clipHeight",
  // Máscara (Avançado → Máscara): recorta o item numa forma (`circle(50%)`, `polygon(…)`).
  "clipPath",
  "color",
  "display",
  // ID do item no HTML (Conteúdo → ID do botão / Avançado → Layout): âncora `#id` e rastreio de cliques. Não vira
  // CSS; o bloco leva os IDs em `data-sb-ids` e o `ids-runtime` os põe nos itens do site publicado.
  "elId",
  // Desfoque do próprio item (`blur(4px)`): texto, imagem, botão, caixa.
  "filter",
  // "auto" e "0" no item de fileira flex que as alças redimensionaram (a caixa de 50% do zyrion): sem isso o
  // `flex-basis`/`flex-grow` do template mandava na largura e a alça não mudava nada. Só em tela larga (`footprintCss`).
  "flexBasis",
  "flexDirection",
  "flexGrow",
  // "0" no item que as alças deixaram mais largo que o espaço: numa fileira flex ele não é espremido de volta.
  "flexShrink",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  // Lugar do item no layout depois das alças (`"Bpx"`, `"Bpx Rpx"` ou `"Bpx Rpx Tpx"`: margens de baixo, da direita e de cima), para ele crescer ou
  // encolher sem mexer nos vizinhos, como no Canva. Só em tela larga, como o `translate` (ver `footprintCss`).
  "footprint",
  "frame",
  "gap",
  "height",
  // Tamanho (`"389px"` ou `"389px 64px"`) do item que ficou parado enquanto a caixa em volta dele mudou pelas alças. Só
  // em tela larga (`footprintCss`), como o `translate` que vai junto.
  "holdSize",
  // Ocultar por aparelho (Avançado → Responsivo): "desktop tablet mobile" (os que escondem). Ver `hideCss`.
  "hideOn",
  "hoverBackground",
  "hoverBorderColor",
  "hoverColor",
  // Ícone do item (Conteúdo → Ícone): `i:<nome>` da biblioteca (`model/icon-set.ts`) ou o endereço de uma imagem.
  // Posição ("before" | "after") e espaço até o texto (px). Ver `iconCss`.
  "icon",
  "iconGap",
  "iconPos",
  // "isolate": camada própria para um item ir para trás de tudo dentro dela (Camadas → Enviar para trás).
  "isolation",
  // Alinhamento dos itens de uma fileira (ex.: os ícones das redes sociais): esquerda, centro ou direita.
  "justifyContent",
  // Espaçamento entre letras (`0.05em`, acompanha o tamanho da letra) e entre linhas (múltiplo: `1.4`), como no Canva.
  "letterSpacing",
  "lineHeight",
  "margin",
  "maxWidth",
  "maxHeight",
  "minHeight",
  // "0" quando a alça diminui um item que tem largura mínima no template.
  "minWidth",
  "objectFit",
  "opacity",
  "order",
  // "visible" no que cortava um item arrastado para fora dele (Camadas → Trazer para frente).
  "overflow",
  "padding",
  "position",
  // Transformar (Avançado): girar (`15deg`) e espelhar (`scale: -1 1`).
  "rotate",
  "scale",
  "textAlign",
  "textDecoration",
  "textShadow",
  "textTransform",
  "translate",
  "width",
  "zIndex",
  // Escala do item inteiro (quina das alças): letra, espaçamento e ícones juntos, sobre o tamanho de cada aparelho.
  "zoom",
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
  allowed.has(key) &&
  // O ícone das coleções grandes vem com o traço inteiro, maior que qualquer outro valor de estilo.
  (safeValue(value) || (key === "icon" && isIconPath(value)));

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
export const ELEMENT_PATH = /^\d{1,3}(\.\d{1,3}){0,19}$/;

/**
 * Caminho de estilo (`elStyles`): o `ELEMENT_PATH` ou com `*` no lugar do item de uma lista repetida (ex.:
 * "1.1.*.2" = o 2º elemento de cada card do feed). O estilo vale para todos os itens da lista, inclusive os que entrarem
 * depois (post novo). Só os estilos aceitam `*`; grupos, efeitos e links usam caminhos exatos.
 */
export const STYLE_PATH = /^(\d{1,3}|\*)(\.(\d{1,3}|\*)){0,19}$/;

const UNITLESS = new Set([
  "aspectRatio",
  "lineHeight",
  "opacity",
  "fontWeight",
  "order",
  "zIndex",
  "zoom",
]);

/** O valor é um degradê CSS (`linear-gradient(…)`, `radial-gradient(…)`…). */
export const isGradient = (v: unknown): v is string =>
  typeof v === "string" && /gradient\(/i.test(v);

/** Primeira cor de um degradê: a `color` de reserva do texto em degradê (sublinhado, cursor, navegador antigo). */
export function gradientFirstColor(g: string): string {
  return (
    /(#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|transparent)/i.exec(g)?.[1] ??
    "currentColor"
  );
}

/**
 * Tags de texto que recebem o degradê do texto de um bloco ou item (cada uma recorta o degradê nas próprias letras e
 * mantém a cor de fundo que já tinha — um botão continua com o fundo dele). `div` e `section` ficam de fora: costumam
 * ter imagem de fundo, que o degradê apagaria.
 */
const TEXT_TAGS =
  "h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,span,strong,em,b,i,u,small,label,a,button,td,th,dt,dd,cite,q,mark,time,summary,caption,legend";

/** Fundo como camada de `background-image` (cor lisa vira um degradê de uma cor só). */
const asLayer = (v: string) =>
  /gradient\(|url\(/i.test(v) ? v : `linear-gradient(${v},${v})`;

/** Fundo que dá para usar como camada: uma cor, um degradê ou uma imagem (não o atalho `background` com várias partes). */
const layerable = (v: string) =>
  /^(?:[a-z-]+-gradient\(.*\)|url\(.*\)|#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|[a-z]+|var\(--[\w-]+\))$/i.test(
    v.trim()
  );

/**
 * Letras do texto em degradê. O preenchimento é `var(--sb-tfill, transparent)`: transparente deixa ver o degradê
 * recortado nas letras; uma cor lisa escolhida mais perto (num item de dentro, no hover) põe `--sb-tfill` e vence.
 * Assim a cor lisa não precisa mexer no `-webkit-text-fill-color` — o texto em degradê dos próprios templates fica
 * como está.
 */
const fillDecls = (g: string) => [
  "-webkit-text-fill-color:var(--sb-tfill,transparent)",
  `color:var(--sb-tfill,${gradientFirstColor(g)})`,
];

/** Texto em degradê nas letras e mantendo a cor de fundo do elemento (a última camada, transparente, segura o fundo). */
const textLayerDecls = (g: string) => [
  `background-image:${g},linear-gradient(transparent,transparent)`,
  "-webkit-background-clip:text,border-box",
  "background-clip:text,border-box",
  "background-origin:padding-box,border-box",
  "background-size:100% 100%",
  "background-repeat:no-repeat",
  ...fillDecls(g),
];

/** Começo de um escopo de texto em degradê: tira a cor lisa (`--sb-tfill`) que viria de fora. */
const tfillReset = (root: string) =>
  `${root},${root} :where(*){--sb-tfill:initial!important}`;

/**
 * Fundo, texto e borda quando o texto ou a borda são um degradê: viram camadas de `background-image` (de cima para
 * baixo: o degradê do texto recortado nas letras, o fundo escolhido, o degradê da borda), sem perder a cor de fundo
 * do template. A borda em degradê com fundo escolhido mantém os cantos arredondados; sem fundo escolhido ela vai por
 * `border-image` (cantos retos) — no editor, escolher a borda em degradê já copia para o fundo a cor que o item mostra.
 * `text: false` (o invólucro de um bloco): o texto não é pintado na raiz, só nas tags de texto de dentro.
 * `null` quando nem o texto nem a borda são degradê: aí vale o CSS de sempre.
 */
export function paintDecls(
  style: { background?: unknown; borderColor?: unknown; color?: unknown },
  text = true
): string[] | null {
  const tg = text && isGradient(style.color) ? style.color : undefined;
  const border = isGradient(style.borderColor) ? style.borderColor : undefined;
  if (!(tg || border)) return null;
  const rawBg =
    style.background !== undefined ? String(style.background).trim() : "";
  const bg = rawBg && layerable(rawBg) ? rawBg : undefined;
  const ring = border && bg;
  if (tg && !ring && !bg) {
    const out = textLayerDecls(tg);
    if (border) out.push(`border-image:${border} 1`);
    return out;
  }
  const imgs: string[] = [];
  const clips: string[] = [];
  const origins: string[] = [];
  if (tg) {
    imgs.push(tg);
    clips.push("text");
    origins.push("padding-box");
  }
  if (bg) {
    imgs.push(asLayer(bg));
    clips.push(ring ? "padding-box" : "border-box");
    origins.push(ring ? "padding-box" : "border-box");
  }
  if (ring) {
    imgs.push(border);
    clips.push("border-box");
    origins.push("border-box");
  }
  const out = imgs.length
    ? [
        `background-image:${imgs.join(",")}`,
        `-webkit-background-clip:${clips.join(",")}`,
        `background-clip:${clips.join(",")}`,
        `background-origin:${origins.join(",")}`,
        "background-size:100% 100%",
        "background-repeat:no-repeat",
      ]
    : [];
  if (tg) out.push(...fillDecls(tg));
  if (ring) out.push("border-color:transparent");
  else if (border) out.push(`border-image:${border} 1`);
  return out;
}

/**
 * CSS do degradê de um bloco ou item (`root`): a raiz com `paintDecls` e, com texto em degradê, as tags de texto de
 * dentro com o degradê nas próprias letras. Vazio quando não há texto nem borda em degradê.
 */
export function gradientPaintCss(
  root: string,
  style: { background?: unknown; borderColor?: unknown; color?: unknown },
  block = false
): string {
  const decls = paintDecls(style, !block);
  let css = decls?.length
    ? `${root}{${decls.map(d => `${d}!important`).join(";")}}`
    : "";
  if (isGradient(style.color))
    css += `${tfillReset(root)}${root} :where(${TEXT_TAGS}){${textLayerDecls(
      style.color
    )
      .map(d => `${d}!important`)
      .join(";")}}`;
  return css;
}

/** Chaves que o `paintDecls` já pinta (não saem de novo como declaração comum). */
export function layeredKeys(
  style: { background?: unknown; borderColor?: unknown; color?: unknown },
  /** `false` = invólucro de bloco (o texto em degradê vai só para as tags de dentro). */
  text = true
): Set<string> {
  const out = new Set<string>();
  // `color: linear-gradient(…)` nunca vale como declaração comum.
  if (isGradient(style.color)) out.add("color");
  if (!paintDecls(style, text)) return out;
  if (isGradient(style.borderColor)) out.add("borderColor");
  const bg = style.background !== undefined ? String(style.background) : "";
  if (bg.trim() && layerable(bg)) out.add("background");
  return out;
}

/** Cor lisa do texto; o `--sb-tfill` faz ela vencer também um texto em degradê de fora (ver `fillDecls`). */
const solidText = (c: string | number) =>
  `color:${c}!important;--sb-tfill:${c}!important`;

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
  style: Record<string, string | number> | undefined,
  /** Estilo sem hover do mesmo elemento: com degradê no texto ou na borda, o `:hover` refaz as camadas juntando os dois. */
  base?: Record<string, string | number>,
  /** Invólucro de bloco: o texto em degradê vai só para as tags de texto de dentro (ver `gradientPaintCss`). */
  block = false
): string {
  if (!style) return "";
  const set = (v: unknown) =>
    v !== undefined && v !== null && String(v).trim() !== "";
  const hover = {
    background: set(style.hoverBackground) ? style.hoverBackground : undefined,
    borderColor: set(style.hoverBorderColor)
      ? style.hoverBorderColor
      : undefined,
    color: set(style.hoverColor) ? style.hoverColor : undefined,
  };
  if (!(hover.background || hover.borderColor || hover.color)) return "";
  const merged = {
    background: hover.background ?? base?.background,
    borderColor: hover.borderColor ?? base?.borderColor,
    color: hover.color ?? base?.color,
  };
  // Texto em degradê no elemento e cor lisa no hover: o que está dentro (que tem o degradê) também troca.
  const solidOverGradient =
    hover.color && !isGradient(hover.color) && isGradient(base?.color)
      ? `${selector}:hover :where(*){${solidText(hover.color)}}`
      : "";
  if (paintDecls(merged, !block) || isGradient(merged.color)) {
    // Degradê no texto ou na borda (no hover ou já no elemento): refaz as camadas com o que muda no hover.
    const skip = layeredKeys(merged, !block);
    const plain = [
      hover.background && !skip.has("background")
        ? `background:${hover.background}!important`
        : "",
      hover.color && !skip.has("color") ? solidText(hover.color) : "",
      hover.borderColor && !skip.has("borderColor")
        ? `border-color:${hover.borderColor}!important`
        : "",
    ]
      .filter(Boolean)
      .join(";");
    return (
      (plain ? `${selector}:hover{${plain}}` : "") +
      gradientPaintCss(`${selector}:hover`, merged, block) +
      solidOverGradient
    );
  }
  const decls = Object.entries(style)
    .filter(([k, v]) => isHoverKey(k) && set(v))
    .map(([k, v]) =>
      k === "hoverColor"
        ? solidText(v)
        : `${HOVER_STYLE_PROPS[k as keyof typeof HOVER_STYLE_PROPS]}:${v}!important`
    )
    .join(";");
  return (decls ? `${selector}:hover{${decls}}` : "") + solidOverGradient;
}

/** CSS (com `!important`, para vencer estilos inline do bloco) dos estilos por elemento de um bloco. */
export function elementStylesCss(
  blockId: string,
  elStyles: Record<string, Record<string, string | number>> | undefined,
  /** Fundo da página (`theme.bg`): decide preto ou branco em `siblingColorCss`. */
  pageBg?: string,
  /** Ajustes de um aparelho (já dentro da `@media` dele): o deslocamento vale ali (ver `translateCss`). */
  inDevice = false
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
    // Texto ou borda em degradê: o degradê (e o fundo, que vira camada) saem pelo `gradientPaintCss`.
    const skip = layeredKeys(style);
    const decls = Object.entries(style)
      .filter(([k]) => !(SPECIAL_KEYS.has(k) || isHoverKey(k)))
      .filter(([k]) => !skip.has(k))
      .map(([k, v]) => {
        if (k === "color") return solidText(v);
        const prop = k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
        const value =
          typeof v === "number" && !UNITLESS.has(k) && v !== 0 ? `${v}px` : v;
        // Proporção definida: a altura vem dela, então o mínimo do espaço vazio não pode segurar a caixa.
        if (k === "aspectRatio")
          return `${prop}:${value}!important;min-height:0!important`;
        // Safari antes do 18 só conhece o vidro fosco com o prefixo.
        if (k === "backdropFilter")
          return `-webkit-backdrop-filter:${value}!important;${prop}:${value}!important`;
        return `${prop}:${value}!important`;
      })
      .join(";");
    if (decls) css += `[data-block-id="${id}"]${selector}{${decls}}`;
    // Caixa em volta de uma cópia solta: sem caixa, os enfeites dela (sombra, faixa) cairiam em cima da cópia.
    if (style.display === "contents")
      css += `[data-block-id="${id}"]${selector}::before,[data-block-id="${id}"]${selector}::after{display:none!important}`;
    css += gradientPaintCss(`[data-block-id="${id}"]${selector}`, style);
    css += hoverCss(`[data-block-id="${id}"]${selector}`, style, style);
    css += translateCss(
      `[data-block-id="${id}"]${selector}`,
      style.translate,
      inDevice
    );
    css += footprintCss(
      `[data-block-id="${id}"]${selector}`,
      style.footprint,
      inDevice,
      style
    );
    css += wideWidthCss(
      `[data-block-id="${id}"]${selector}`,
      style.width,
      inDevice,
      style.maxWidth
    );
    css += frameCss(
      `[data-block-id="${id}"]${selector}`,
      `[data-block-id="${id}"]${selector.split(">:nth-child").slice(0, -1).join(">:nth-child")}`,
      style.frame
    );
    css += inheritedCss(`[data-block-id="${id}"]${selector}`, style);
    css += iconCss(`[data-block-id="${id}"]${selector}`, style);
    css += maskCss(`[data-block-id="${id}"]${selector}`, style);
    css += hideCss(`[data-block-id="${id}"]${selector}`, style.hideOn);
  }
  css += siblingColorCss(id, elStyles, pageBg);
  return css;
}

/**
 * CSS do estilo do próprio bloco (o invólucro) como regra com `!important`. O estilo geral do bloco vai inline; os
 * ajustes por aparelho (`byDevice`) precisam de regra, dentro da faixa de largura de cada um.
 */
export function blockStyleCss(
  blockId: string,
  raw: Record<string, string | number> | undefined,
  /** Ajustes de um aparelho (já dentro da `@media` dele): o deslocamento vale ali (ver `translateCss`). */
  inDevice = false
): string {
  const style = cleanStyle(raw);
  if (!style) return "";
  const sel = `[data-block-id="${blockId.replace(/["<>]/g, "")}"]`;
  const skip = layeredKeys(style, false);
  const decls = Object.entries(style)
    .filter(([k]) => !(SPECIAL_KEYS.has(k) || isHoverKey(k)))
    .filter(([k]) => !skip.has(k))
    .map(([k, v]) => {
      // Altura do bloco é mínima, como no estilo geral: o conteúdo que cresce empurra os blocos de baixo.
      const prop =
        k === "height"
          ? "min-height"
          : k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
      const value =
        typeof v === "number" && !UNITLESS.has(k) && v !== 0 ? `${v}px` : v;
      return k === "backdropFilter"
        ? `-webkit-backdrop-filter:${value}!important;${prop}:${value}!important`
        : `${prop}:${value}!important`;
    })
    .join(";");
  return (
    (decls ? `${sel}{${decls}}` : "") +
    gradientPaintCss(sel, style, true) +
    hoverCss(sel, style, style, true) +
    translateCss(sel, style.translate, inDevice) +
    inheritedCss(sel, style, true) +
    maskCss(sel, style, true) +
    hideCss(sel, style.hideOn)
  );
}

/**
 * Ajustes por aparelho de um bloco (`byDevice`): o estilo do bloco e dos itens de cada aparelho, dentro da faixa
 * de largura dele (`DEVICE_MEDIA`). Vai depois do estilo geral, então vence ali e só ali.
 */
export function deviceStylesCss(
  blockId: string,
  byDevice: ByDevice | undefined,
  pageBg?: string
): string {
  if (!byDevice) return "";
  let css = "";
  for (const d of DEVICE_IDS) {
    const layer = byDevice[d];
    if (!layer) continue;
    const inner =
      blockStyleCss(blockId, layer.style, true) +
      elementStylesCss(blockId, layer.elStyles, pageBg, true);
    if (inner) css += `@media ${DEVICE_MEDIA[d]}{${inner}}`;
  }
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
    css += isGradient(text)
      ? `${root} :where(*){color:${gradientFirstColor(text)}!important}${tfillReset(root)}${root} :where(${TEXT_TAGS}){${textLayerDecls(
          text
        )
          .map(d => `${d}!important`)
          .join(";")}}`
      : `${root} :where(*){${solidText(text)}}`;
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

/** Contraste entre duas cores em hex (1 a 21, como no WCAG). */
export function contrastOf(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map(i => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi = 0, lo = 0] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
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
    // Degradê (ex.: os links do menu com texto em degradê): os irmãos sem cor própria ganham o mesmo degradê.
    css += isGradient(pick)
      ? gradientPaintCss(`[data-block-id="${id}"]${selector}>*`, {
          color: pick,
        })
      : `[data-block-id="${id}"]${selector}>*{color:${pick}!important}`;
  }
  return css;
}

/**
 * O que se escolhe para um bloco ou item vale para tudo dentro dele, que costuma ter `font-family` e `color` próprios
 * do template: a fonte, a cor do texto e o negrito, itálico e sublinhado ligados vão para todos os filhos (num
 * cartão-link o título é um `<strong>`/`<h3>` com peso próprio, que não herdaria); com `block`, a cor de fundo vai também para as caixas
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
    // Texto em degradê: vai pelo `gradientPaintCss` (tags de texto de dentro), não pela `color` de todos.
    style.color && !isGradient(style.color) ? solidText(style.color) : "",
    // Só o que liga o destaque desce para os filhos: tirar (400, normal, none) vale para o próprio item e deixa os de
    // dentro como o modelo e o texto fazem (o **negrito** no meio de um parágrafo continua negrito).
    Number(style.fontWeight) >= 600
      ? `font-weight:${Number(style.fontWeight)}!important`
      : "",
    style.fontStyle === "italic" ? "font-style:italic!important" : "",
    String(style.textDecoration ?? "").includes("underline")
      ? "text-decoration:underline!important"
      : "",
    // Espaçamento de uma caixa com texto vale para todo o texto dela (o modelo às vezes fixa nos filhos).
    style.letterSpacing !== undefined
      ? `letter-spacing:${style.letterSpacing}!important`
      : "",
    style.lineHeight !== undefined
      ? `line-height:${style.lineHeight}!important`
      : "",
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

/** Chaves que não viram declaração CSS direta: cada uma tem a própria regra (`translateCss`, `frameCss`, `iconCss`…). */
const SPECIAL_KEYS = new Set([
  "clipHeight",
  "elId",
  "flexBasis",
  "flexGrow",
  "footprint",
  "frame",
  "hideOn",
  "holdSize",
  "icon",
  "iconGap",
  "iconPos",
  "translate",
]);

/** Ícone da biblioteca (`i:<nome>`) ou endereço de imagem que pode ir num `url()` sem escapar nada. */
const ICON_URL = /^(https?:\/\/|\/)[^\s"'()\\]+$/i;

/**
 * Ícone do item (`icon`, `iconPos`, `iconGap`): um `::before` (ou `::after`, depois do texto) do tamanho da letra. O
 * da biblioteca é uma máscara pintada com a cor do texto (acompanha o hover); uma imagem enviada aparece com as cores
 * dela. O espaço até o texto vai numa variável (`--sb-icon-gap`), então o ajuste de um aparelho muda só o espaço.
 */
export function iconCss(
  selector: string,
  style: { icon?: unknown; iconGap?: unknown; iconPos?: unknown }
): string {
  const gap = Number(style.iconGap);
  let css =
    style.iconGap !== undefined && Number.isFinite(gap)
      ? `${selector}{--sb-icon-gap:${Math.max(0, Math.min(200, gap))}px}`
      : "";
  const icon = typeof style.icon === "string" ? style.icon.trim() : "";
  const lib = iconValueUrl(icon);
  const img = !lib && ICON_URL.test(icon) ? `url("${icon}")` : undefined;
  if (!(lib || img)) return css;
  // O próprio item é um ícone (SVG, imagem ou desenho do CSS do template): o da biblioteca entra no lugar dele, no
  // mesmo tamanho e na cor dele.
  if (style.iconPos === "in")
    return `${css}${selector}{${
      lib
        ? `background:currentColor!important;-webkit-mask:${lib} center/contain no-repeat!important;mask:${lib} center/contain no-repeat!important`
        : `background:${img} center/contain no-repeat!important;-webkit-mask:none!important;mask:none!important`
    };object-position:-99999px 0!important}${selector}>*{display:none!important}${selector}::before,${selector}::after{content:none!important}`;
  const after = style.iconPos === "after";
  const paint = lib
    ? `background:currentColor!important;-webkit-mask:${lib} center/contain no-repeat!important;mask:${lib} center/contain no-repeat!important`
    : `background:${img} center/contain no-repeat!important;-webkit-mask:none!important;mask:none!important`;
  css += `${selector}::${after ? "after" : "before"}{content:""!important;display:inline-block!important;flex:none!important;align-self:center!important;width:1em!important;height:1em!important;vertical-align:-0.125em!important;${after ? "margin:0 0 0 var(--sb-icon-gap,8px)" : "margin:0 var(--sb-icon-gap,8px) 0 0"}!important;position:static!important;inset:auto!important;transform:none!important;opacity:1!important;border:0!important;border-radius:0!important;box-shadow:none!important;filter:none!important;animation:none!important;${paint}}`;
  return css;
}

/**
 * Ocultar por aparelho (`hideOn`): some do site publicado na faixa de largura de cada aparelho escolhido. No editor
 * (`.sb-edit`) continua lá, apagado, para dar para selecionar e voltar a mostrar.
 */
export function hideCss(selector: string, hideOn: unknown): string {
  if (typeof hideOn !== "string") return "";
  let css = "";
  for (const d of DEVICE_IDS) {
    if (!hideOn.split(/\s+/).includes(d)) continue;
    css += `@media ${DEVICE_MEDIA[d]}{.sb:not(.sb-edit) ${selector}{display:none!important}.sb-edit ${selector}{opacity:.35!important}}`;
  }
  return css;
}

/**
 * Máscara "Hexágono vazado": hexágono deitado com outro, menor (40%), aberto no meio — o fundo do site aparece ali. Os
 * dois contornos vão num polígono só (`evenodd`); a linha que liga um ao outro não tem largura.
 */
export const HEX_RING =
  "polygon(evenodd, 25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%, 25% 0%, 40% 30%, 60% 30%, 70% 50%, 60% 70%, 40% 70%, 30% 50%, 40% 30%)";

/**
 * O zoom do enquadramento (`frame`) aumenta a `<img>` inteira, e a máscara cresceria junto (as pontas sairiam da caixa):
 * o polígono desfaz o zoom, então o recorte fica parado e só a foto anda dentro dele.
 */
function framedPolygon(clip: string, value: unknown): string {
  const f = parseFrame(value);
  if (!(f.z > 1) || f.axis || !clip.startsWith("polygon(")) return "";
  const shift = (f.z - 1) / 2;
  const back = (n: string, pan: number) =>
    `${Number((50 + (Number(n) - 50 - pan * shift) / f.z).toFixed(3))}%`;
  return clip.replace(
    /(-?[\d.]+)% (-?[\d.]+)%/g,
    (_, x: string, y: string) => `${back(x, f.x)} ${back(y, f.y)}`
  );
}

/**
 * O que a máscara muda na foto. Hexágono vazado: a proporção do hexágono regular (senão ele achata com a foto),
 * cortando o que sobra (`cover`); sai junto com a máscara, e proporção ou altura escolhidas nas alças valem mais.
 * `block`: a máscara é do bloco Imagem inteiro — fora de um item solto, onde o bloco tem o tamanho da foto, quem é
 * recortada é a foto, não a faixa da página em volta dela.
 */
export function maskCss(
  selector: string,
  style: Record<string, string | number>,
  block = false
): string {
  const clip = String(style.clipPath ?? "");
  const framed = block ? "" : framedPolygon(clip, style.frame);
  const still = framed
    ? `${selector}:is(img,video){clip-path:${framed}!important}`
    : "";
  if (clip !== HEX_RING) return still;
  const own =
    style.aspectRatio !== undefined ||
    (style.height !== undefined && style.height !== "auto");
  const ratio = own
    ? ""
    : `{aspect-ratio:1.155!important;height:auto!important;min-height:0!important;max-height:none!important;object-fit:${style.objectFit ?? "cover"}!important}`;
  if (block) {
    const flow = `${selector}:not(.sb-free>*)`;
    return `${flow}:has(>.sb-image){clip-path:none!important}${flow}>.sb-image :is(img,video){clip-path:${HEX_RING}!important}${ratio && `${selector}>.sb-image :is(img,video)${ratio}`}`;
  }
  return (ratio && `${selector}:is(img,video)${ratio}`) + still;
}

const TRANSLATE_VALUE = /^-?\d+(\.\d+)?px -?\d+(\.\d+)?px$/;

/**
 * Item mais largo que o espaço dele (as alças deixam um texto passar da coluna, até a largura da página: `150%`). Só
 * em tela larga: no celular e no tablet estreito ele volta a caber (`max-width:100%`), senão a página rolaria para o
 * lado. `.sb-narrow` é o preview estreito do editor.
 *
 * `inDevice`: largura gravada nos ajustes de um aparelho (tablet, celular). Ela foi escolhida naquela tela, com a alça
 * parando na borda da página, então vale como está: limitar ao espaço fazia o item voltar ao tamanho de antes ao soltar
 * a alça (o painel mostrava 200% e a tela, o espaço). O `.sb` corta o que passar da tela (`overflow-x:clip`).
 */
export function wideWidthCss(
  selector: string,
  value: string | number | undefined,
  inDevice = false,
  /** `none` com largura em px: a foto que a alça deixou passar da coluna (a coluna acompanhava a foto, sem base de %). */
  maxWidth?: string | number
): string {
  if (inDevice) return "";
  const pct =
    typeof value === "string" ? /^(\d+(?:\.\d+)?)%$/.exec(value) : null;
  const px =
    maxWidth === "none" &&
    (typeof value === "number" ||
      (typeof value === "string" && /^\d+(?:\.\d+)?px$/.test(value)));
  if (!((pct && Number(pct[1]) > 100) || px)) return "";
  return `@media (max-width:860px){${selector}{max-width:100%!important}}.sb-narrow ${selector}{max-width:100%!important}`;
}

const HOLD_VALUE = /^(\d{1,5}(?:\.\d+)?px)(?: (\d{1,5}(?:\.\d+)?px))?$/;
const FOOTPRINT_VALUE =
  /^-?\d{1,5}(\.\d{1,2})?px( -?\d{1,5}(\.\d{1,2})?px){0,2}$/;

/**
 * Lugar que o item ocupa no layout (`footprint`: `"Bpx"`, `"Bpx Rpx"` ou `"Bpx Rpx Tpx"`): as alças de foto, vídeo e caixa mudam o
 * tamanho dele e devolvem a diferença na margem de baixo (e na da direita, numa fileira), então a linha da grade, o
 * vizinho esticado e o que vem embaixo ficam onde estavam — o item cresce por cima, como no Canva. Como o `translate`,
 * o geral só vale em tela larga (no celular e no tablet o item volta ao fluxo) e fora do preview estreito do editor.
 */
export function footprintCss(
  selector: string,
  value: string | number | undefined,
  inDevice = false,
  /** `flexBasis`/`flexGrow` das alças: soltam a largura do item na fileira flex, também só em tela larga. */
  flex: {
    clipHeight?: unknown;
    flexBasis?: unknown;
    flexGrow?: unknown;
    holdSize?: unknown;
  } = {}
): string {
  const parts: string[] = [];
  if (typeof value === "string" && FOOTPRINT_VALUE.test(value)) {
    const [bottom, right, top] = value.split(" ");
    parts.push(`margin-bottom:${bottom}!important`);
    if (right) parts.push(`margin-right:${right}!important`);
    if (top) parts.push(`margin-top:${top}!important`);
  }
  if (flex.flexBasis === "auto") parts.push("flex-basis:auto!important");
  if (flex.flexGrow === "0" || flex.flexGrow === 0)
    parts.push("flex-grow:0!important");
  const clip = /^(\d{1,5}px)( visible)?$/.exec(String(flex.clipHeight ?? ""));
  if (clip?.[2])
    parts.push(`height:${clip[1]}!important;max-height:none!important`);
  else if (clip)
    parts.push(`height:${clip[1]}!important;overflow:hidden!important`);
  const hold = HOLD_VALUE.exec(String(flex.holdSize ?? ""));
  if (hold)
    parts.push(
      `width:${hold[1]}!important;min-width:0!important;max-width:none!important;flex:0 0 auto!important${hold[2] ? `;height:${hold[2]}!important` : ""}`
    );
  if (!parts.length) return "";
  const decls = parts.join(";");
  if (inDevice) return `${selector},.sb-narrow ${selector}{${decls}}`;
  return `@media (min-width:861px){.sb:not(.sb-narrow) ${selector}{${decls}}}`;
}

/**
 * Deslocamento livre (`translate: Xpx Ypx`). O geral só vale em tela larga: no celular/tablet o item volta
 * ao lugar, senão ele sairia da tela. `.sb-narrow` é o preview estreito do editor.
 *
 * `inDevice`: o deslocamento gravado nos ajustes de um aparelho (o arrasto no tablet/celular grava ali). A regra já
 * vai dentro da `@media` do aparelho (`deviceStylesCss`), então vale direto; a cópia sob `.sb-narrow` vence o
 * `translate:none` do geral no preview estreito (mesmo peso, vem depois).
 */
export function translateCss(
  selector: string,
  value: string | number | undefined,
  inDevice = false
): string {
  if (typeof value !== "string" || !TRANSLATE_VALUE.test(value)) return "";
  if (inDevice)
    return `${selector},.sb-narrow ${selector}{translate:${value}!important}`;
  return `@media (min-width:861px){${selector}{translate:${value}!important}}.sb-narrow ${selector}{translate:none!important}`;
}

/**
 * Enquadramento de imagem: zoom e posição dentro da moldura. Guardado como `"zoom x y"` (ex.: `"1.5 -20 10"`):
 * zoom de 1 a 4 e x/y de -100 a 100 (% do quanto a foto pode andar para cada lado; positivo empurra a foto
 * para a direita/baixo). O zoom é `scale` dentro da moldura, que passa a cortar o que sobra (`overflow:hidden`).
 */
export interface Frame {
  /**
   * Imagem de fundo (`background`, não `<img>`): por qual lado a imagem enche o lugar no zoom 100% — `w` (largura) ou
   * `h` (altura), medido no editor com a proporção da imagem e a do lugar. Sem isso, o enquadramento é de `<img>`.
   */
  axis?: "h" | "w";
  x: number;
  y: number;
  z: number;
}

export const FRAME_ZOOM_MAX = 4;
/** Zoom abaixo de 100%: a imagem encolhe dentro do lugar (aparece inteira, com sobra em volta). */
export const FRAME_ZOOM_MIN = 0.5;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : 0));

export function parseFrame(value: unknown): Frame {
  const parts = String(value ?? "")
    .trim()
    .split(/\s+/);
  const [z, x, y] = parts.map(Number);
  const axis = parts[3] === "w" || parts[3] === "h" ? parts[3] : undefined;
  return {
    ...(axis ? { axis } : {}),
    x: clamp(x ?? 0, -100, 100),
    y: clamp(y ?? 0, -100, 100),
    // Sem zoom gravado (ou 0, ou lixo): 100%.
    z: z && z > 0 ? clamp(z, FRAME_ZOOM_MIN, FRAME_ZOOM_MAX) : 1,
  };
}

export const isDefaultFrame = (f: Frame) => f.z === 1 && f.x === 0 && f.y === 0;

export const formatFrame = (f: Frame): string =>
  `${Math.round(clamp(f.z, FRAME_ZOOM_MIN, FRAME_ZOOM_MAX) * 100) / 100} ${Math.round(clamp(f.x, -100, 100))} ${Math.round(clamp(f.y, -100, 100))}${f.axis ? ` ${f.axis}` : ""}`;

/** Enquadramento de imagem de fundo: tamanho pelo lado que enche o lugar, vezes o zoom, e a posição. */
export function frameBgDecls(f: Frame): Record<string, string> {
  const pct = `${Math.round(f.z * 1000) / 10}%`;
  return {
    "background-position": `${50 - f.x / 2}% ${50 - f.y / 2}%`,
    "background-repeat": "no-repeat",
    "background-size": f.axis === "h" ? `auto ${pct}` : `${pct} auto`,
  };
}

/** Declarações CSS (sem `!important`) do enquadramento, como pares propriedade/valor. */
export function frameDecls(f: Frame): Record<string, string> {
  const shift = (f.z - 1) / 2;
  return {
    "object-fit": "cover",
    "object-position": `${50 - f.x / 2}% ${50 - f.y / 2}%`,
    transform:
      f.z > 1
        ? `translate(${(f.x * shift).toFixed(2)}%,${(f.y * shift).toFixed(2)}%) scale(${f.z})`
        : f.z < 1
          ? `scale(${f.z})`
          : "none",
  };
}

const FRAME_VALUE = /^\d+(\.\d+)? -?\d+ -?\d+( [wh])?$/;

export function frameCss(
  selector: string,
  parentSelector: string,
  value: string | number | undefined
): string {
  if (typeof value !== "string" || !FRAME_VALUE.test(value.trim())) return "";
  const f = parseFrame(value);
  if (isDefaultFrame(f)) return "";
  if (f.axis)
    return `${selector}{${Object.entries(frameBgDecls(f))
      .map(([k, v]) => `${k}:${v}!important`)
      .join(";")}}`;
  const decls = Object.entries(frameDecls(f))
    .map(([k, v]) => `${k}:${v}!important`)
    .join(";");
  return `${selector}{${decls}}${f.z > 1 ? `${parentSelector}{overflow:hidden!important}` : ""}`;
}
