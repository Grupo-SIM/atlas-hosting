import { type CSSProperties, Fragment } from "react";
import { z } from "zod";
import { isAdBlock } from "../model/ad-access.js";
import type { Block, Post, PostAds, Site } from "../model/index.js";
import {
  type AdFormat,
  adManagerOf,
  isFreeSlot,
  managerSlotId,
  postSlotId,
  slotMedia,
} from "./ad-manager.js";
import { defineBlock } from "./define.js";
import { href } from "./helpers.js";
import type { FieldDef, RenderContext } from "./types.js";
import {
  backgroundVideoEmbed,
  parseMediaSource,
  parseYouTubeVideoId,
} from "./youtube.js";

const str = (d = "") => z.string().default(d);
const SAFE_SRC = /^(https?:\/\/|\/)/i;

/** Anúncios só aparecem quando o botão "Anúncios" do editor (`theme.ads`) está ligado. */
export const adsEnabled = (ctx: RenderContext) => ctx.site.theme.ads === "on";

const VIDEO_URL = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;
export const isVideoUrl = (url: string) => VIDEO_URL.test(url);

/**
 * Vídeo de plataforma num anúncio (link do YouTube, Vimeo, TikTok, Instagram, Facebook). YouTube e Vimeo tocam como
 * vídeo de fundo (`fill`: mudo, em laço, sem controles, cobrindo o espaço); os outros, no player oficial deles.
 */
export function adEmbed(src: string): { fill: boolean; src: string } | null {
  const value = src.trim();
  if (!value || isVideoUrl(value)) return null;
  const bg = backgroundVideoEmbed(value);
  if (bg) return { fill: true, src: bg };
  const media = parseMediaSource(value);
  if (media?.kind !== "embed" || media.title === "X") return null;
  if (media.src.startsWith("https://player.vimeo.com"))
    return {
      fill: true,
      src: `${media.src}${media.src.includes("?") ? "&" : "?"}background=1`,
    };
  return { fill: false, src: media.src };
}

/** Capa de um anúncio de vídeo de plataforma (miniatura do editor e prévias): só o YouTube tem. */
export function adEmbedThumb(src: string): string | null {
  const id = parseYouTubeVideoId(src);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/**
 * Uma mídia de anúncio. `link` vazio = usa o link do anúncio; `pages` vazio = aparece em todas as páginas
 * (senão, só nos lugares listados: `page:<id>`, `posts` ou `categories`; ver `adPlaceOf`).
 */
/**
 * Enquadramento da mídia no espaço (ajustado no modal "Como vai aparecer no site"). `x`/`y` (0–100) são o ponto da
 * mídia que fica fixo: com `zoom` 1 ele escolhe o que sobra do corte (`object-position`); com zoom é o centro do zoom.
 * `zoom` 1 = cobre o espaço (`object-fit: cover`); maior aproxima; menor afasta e deixa sobrar fundo nas bordas.
 */
export interface AdFrame {
  x: number;
  y: number;
  zoom: number;
}

export const AD_FRAME_DEFAULT: AdFrame = { x: 50, y: 50, zoom: 1 };
export const AD_ZOOM_MAX = 4;
const AD_ZOOM_MIN = 0.05;

const clampNum = (lo: number, hi: number, d: number) =>
  z.coerce
    .number()
    .catch(d)
    .transform(v => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d));

export const adFrameSchema = z.object({
  x: clampNum(0, 100, 50),
  y: clampNum(0, 100, 50),
  zoom: clampNum(AD_ZOOM_MIN, AD_ZOOM_MAX, 1),
});

/** Enquadramento padrão (centralizado, sem zoom) vira `undefined`: não guarda nada à toa. */
export function cleanAdFrame(frame: AdFrame | undefined): AdFrame | undefined {
  if (!frame) return undefined;
  const f = adFrameSchema.parse(frame);
  const r = (v: number, d = 100) => Math.round(v * d) / d;
  const out = { x: r(f.x, 10), y: r(f.y, 10), zoom: r(f.zoom, 1e4) };
  return out.x === 50 && out.y === 50 && out.zoom === 1 ? undefined : out;
}

/** Estilo da `<img>`/`<video>` do anúncio com o enquadramento escolhido (sem enquadramento: o corte centralizado). */
export function adFrameStyle(
  frame: AdFrame | undefined
): CSSProperties | undefined {
  const f = cleanAdFrame(frame);
  if (!f) return undefined;
  const origin = `${f.x}% ${f.y}%`;
  return {
    objectPosition: origin,
    ...(f.zoom !== 1
      ? { transform: `scale(${f.zoom})`, transformOrigin: origin }
      : {}),
  };
}

export const adItemSchema = z.object({
  frame: adFrameSchema.optional().catch(undefined),
  link: str(),
  /** "Anúncio N" do assistente (modal Anúncios → Criar anúncio): mídias com o mesmo nome são o mesmo anúncio. */
  name: z.string().max(80).optional().catch(undefined),
  pages: z.array(z.string()).default([]).catch([]),
  src: str(),
});
export const adItemsSchema = z.array(adItemSchema).default([]);

export interface AdItem {
  frame?: AdFrame;
  link?: string;
  name?: string;
  pages?: string[];
  /** Segundos desta mídia no rodízio (slide de um anúncio); vazio = os do espaço. */
  seconds?: number;
  src: string;
}

/** Lugares que uma mídia de anúncio pode escolher, além das páginas (`page:<id>`). */
export const AD_PLACE_POSTS = "posts";
export const AD_PLACE_CATEGORIES = "categories";

/** Onde a mídia pode aparecer, com o nome para quem edita: cada página do site, todos os posts, as categorias. */
export function adPlaces(site: Site): { label: string; value: string }[] {
  return [
    ...site.pages.map(p => ({
      label:
        p.slug === "" ? `${p.title || "Início"} (home)` : p.title || p.slug,
      value: `page:${p.id}`,
    })),
    ...(site.posts.length
      ? [{ label: "Todos os posts", value: AD_PLACE_POSTS }]
      : []),
    ...(site.categories.length
      ? [{ label: "Páginas de categoria", value: AD_PLACE_CATEGORIES }]
      : []),
  ];
}

/** Os lugares marcados que ainda existem no site (página excluída deixa de contar). */
export function adPagesOf(site: Site, pages: string[] | undefined): string[] {
  if (!pages?.length) return [];
  const valid = new Set(adPlaces(site).map(p => p.value));
  return pages.filter(p => valid.has(p));
}

/** Lugar da rota que está sendo desenhada: `posts`, `categories` ou `page:<id>` (página não encontrada = a 404). */
export function adPlaceOf(ctx: RenderContext): string | null {
  if (ctx.current.post) return AD_PLACE_POSTS;
  if (ctx.current.category) return AD_PLACE_CATEGORIES;
  const clean =
    (ctx.path ?? "/").split(/[?#]/)[0]?.replace(/^\/+|\/+$/g, "") ?? "";
  const page =
    ctx.site.pages.find(p => p.slug === clean) ??
    ctx.site.pages.find(p => p.slug === "404");
  return page ? `page:${page.id}` : null;
}

/** A mídia aparece nesta rota? Sem lugar marcado (ou só lugares que não existem mais), aparece em todas. */
export function adShowsHere(ctx: RenderContext, item: AdItem): boolean {
  const pages = adPagesOf(ctx.site, item.pages);
  if (pages.length === 0) return true;
  const place = adPlaceOf(ctx);
  return place !== null && pages.includes(place);
}

export const adItemFields: FieldDef[] = [
  { key: "src", kind: "media", label: "Imagem ou vídeo" },
];

export interface AdConfig {
  items: AdItem[];
  link: string;
  seconds: number;
}

const adConfigSchema = z
  .object({
    items: adItemsSchema,
    link: str(),
    seconds: z.coerce.number().min(2).max(60).default(6).catch(6),
  })
  .catch({ items: [], link: "", seconds: 6 });

/** Espaços publicitários do site: 1 = faixas do topo, 2/3/4 = anúncios empilhados na coluna lateral. */
export const AD_KEYS = ["banner", "side", "side2", "side3"] as const;
export type AdKey = (typeof AD_KEYS)[number];
/**
 * Quantos anúncios a coluna lateral mostra. No portal é uma escolha do site inteiro (`theme.adsSide`),
 * para valer igual em todas as páginas; nos outros temas, a do bloco.
 */
export const sideAdCount = (
  theme: Record<string, string>,
  own: string | number
): 1 | 2 | 3 => {
  const raw = theme.variant === "portal" ? (theme.adsSide ?? "1") : String(own);
  return raw === "3" ? 3 : raw === "2" ? 2 : 1;
};

/**
 * Até quantos anúncios a coluna lateral do feed de notícias desenha para completar a altura ao lado das notícias (os
 * que não cabem ficam fora da vista). Do 4º em diante, o espaço usa os anúncios do 1º da mesma coluna. São 12 porque
 * a coluna que continua ao lado dos blocos de baixo (`sideFlow`) desce até o fim da página.
 */
export const SIDE_FIT_MAX = 12;

/**
 * Chave e nome do espaço de cada anúncio da coluna lateral, na ordem: `side`, `side2`, `side3` e, depois, espaços
 * `side4`, `side5`… (chave `side3`, que só serve para a mídia antiga; o id do espaço vem do nome).
 */
export const sideAdKeys = (
  count: number
): { slot: "side" | "side2" | "side3"; spot?: string }[] =>
  Array.from({ length: count }, (_, n) =>
    n === 0
      ? { slot: "side" as const }
      : n === 1
        ? { slot: "side2" as const }
        : n === 2
          ? { slot: "side3" as const }
          : { slot: "side3" as const, spot: `side${n + 1}` }
  );

/**
 * Forma dos anúncios da coluna lateral no portal (`theme.adsSide`). A quantidade não é mais escolhida: a coluna mostra
 * quantos couberem na altura da página (`SIDE_FIT_MAX`); o 1, 2 e 3 de antes viraram retângulo, quadrado grande e
 * quadrado (no celular, a coluna mostra esse mesmo número, um embaixo do outro).
 */
export const SIDE_COUNT_OPTIONS = [
  { label: "Retângulo · 300 × 600", value: "1" },
  { label: "Quadrado grande · 300 × 300", value: "2" },
  { label: "Quadrado · 300 × 250", value: "3" },
];

/** A coluna da direita aceita os dois: retângulo (lateral) e quadrado; cada espaço toma a forma do anúncio dele. */
export const COLUMN_ACCEPTS: readonly AdFormat[] = ["lateral", "quadrado"];

/**
 * Forma de um espaço da coluna da direita do feed (`AdBox` com `column`): quadrado ou retângulo grande (300 × 600, o
 * lugar de dois quadrados). Quem edita troca clicando no espaço (no editor ou na prévia do modal Anúncios); a escolha
 * fica em `theme.adsShapes` (JSON id do espaço → forma). Sem escolha, vale a forma da coluna (`theme.adsSide`) ou a do
 * anúncio do espaço. Onde só cabe o quadrado (ao lado dos vídeos curtos, na vitrine) não há troca.
 */
export type SpotShape = "quadrado" | "retangulo";

interface Shapes {
  /** Retângulos que ficam exatamente no lugar dos dois quadrados (não havia altura para os 300 × 600 inteiros). */
  snug: Set<string>;
  value: Record<string, SpotShape>;
}
const NO_SHAPES: Shapes = { snug: new Set(), value: {} };
let shapesCache: (Shapes & { raw: string }) | null = null;

function readShapes(theme: Record<string, string>): Shapes {
  const raw = theme.adsShapes?.trim() ?? "";
  if (!raw) return NO_SHAPES;
  if (shapesCache?.raw === raw) return shapesCache;
  const value: Record<string, SpotShape> = {};
  const snug = new Set<string>();
  try {
    const obj = JSON.parse(raw) as unknown;
    if (obj && typeof obj === "object" && !Array.isArray(obj))
      for (const [id, v] of Object.entries(obj)) {
        if (v === "quadrado" || v === "retangulo") value[id] = v;
        if (v === "par") {
          value[id] = "retangulo";
          snug.add(id);
        }
      }
  } catch {
    // fica sem formas escolhidas
  }
  shapesCache = { raw, snug, value };
  return shapesCache;
}

/** As formas escolhidas para os espaços (`theme.adsShapes`); JSON estragado = nenhuma. */
export const adShapes = (
  theme: Record<string, string>
): Record<string, SpotShape> => readShapes(theme).value;

/** O retângulo deste espaço fica no tamanho do par de quadrados (`withAdShape` com `snug`). */
export const isSnugShape = (theme: Record<string, string>, slotId: string) =>
  readShapes(theme).snug.has(slotId);

/**
 * O valor novo de `theme.adsShapes` com o espaço `slotId` na forma `shape`. `snug`: o retângulo fica no lugar exato de
 * dois quadrados juntos (`blocks/ad-space.tsx`), um pouco menor que os 300 × 600.
 */
export const withAdShape = (
  theme: Record<string, string>,
  slotId: string,
  shape: SpotShape,
  snug = false
): string => {
  const now = readShapes(theme);
  return JSON.stringify({
    ...now.value,
    ...Object.fromEntries([...now.snug].map(id => [id, "par"])),
    [slotId]: snug && shape === "retangulo" ? "par" : shape,
  });
};

/** Tamanho (px) de cada forma na coluna: o quadrado é o da coluna (300 × 300 com `adsSide` 2; senão 300 × 250). */
export const spotShapeSize = (
  theme: Record<string, string>,
  shape: SpotShape
): { h: number; w: number } =>
  shape === "retangulo"
    ? { h: 600, w: 300 }
    : { h: sideAdCount(theme, 1) === 2 ? 300 : 250, w: 300 };

/**
 * Espaço onde só cabe o quadrado (ao lado dos vídeos curtos, célula vazia da vitrine). Com a lateral do portal em
 * 300 × 250, os anúncios dela têm o mesmo tamanho e também entram.
 */
export const squareAccepts = (
  theme: Record<string, string>
): readonly AdFormat[] =>
  theme.variant === "portal" && sideAdCount(theme, 1) === 3
    ? ["quadrado", "lateral"]
    : ["quadrado"];

/** Nome do espaço livre `n` (0 = o 1º) de um bloco: `free`, `free2`, `free3`… */
export const freeSpot = (n: number) => (n === 0 ? "free" : `free${n + 1}`);

/** Faixa "No meio do texto" entre as notícias de uma lista: `freetext`, `freetext2`… (o `n` é a ordem na lista). */
export const freeTextSpot = (n: number) =>
  n === 0 ? "freetext" : `freetext${n + 1}`;

/** Faixa larga livre no fim de uma lista de notícias. */
export const FREE_BANNER_SPOT = "freebanner";

/** A cada quantas notícias de uma lista entra uma faixa "No meio do texto" (espaço livre). */
export const FEED_AD_EVERY = 4;

/** Entre as notícias só entra o formato "No meio do texto" (mesmo tamanho da faixa larga, 970 × 150). */
export const TEXT_ACCEPTS: readonly AdFormat[] = ["texto"];

/** No fim da lista, a faixa larga. */
export const BANNER_ACCEPTS: readonly AdFormat[] = ["faixa"];

/** Os espaços livres (`isFreeSlot`) aparecem só no portal, com os anúncios ligados. */
export const freeAdsOn = (ctx: RenderContext) =>
  adsEnabled(ctx) && ctx.site.theme.variant === "portal";

/**
 * O espaço livre tem o que mostrar? No editor sempre (vazio, ele aparece para a pessoa escolher o anúncio); no site,
 * só com anúncio — sem nada, o lugar continua vazio como antes, sem caixa nenhuma.
 */
export function freeAdShows(
  ctx: RenderContext,
  spots: string[],
  accepts: readonly AdFormat[]
): boolean {
  if (!freeAdsOn(ctx)) return false;
  if (ctx.mode === "edit") return true;
  const m = adManagerOf(ctx.site.theme);
  const place = adPlaceOf(ctx);
  const blockId = ctx.blockId;
  if (!(m && place && blockId)) return false;
  return spots.some(spot =>
    slotMedia(m, managerSlotId(place, blockId, spot), accepts).items.some(i =>
      SAFE_SRC.test(i.src)
    )
  );
}

/** Quantos espaços de coluna cada bloco pode ter (para os de baixo começarem o rodízio depois deles). */
const FREE_CAPACITY: Record<string, number> = {
  mosaic: 2,
  newsFeed: SIDE_FIT_MAX,
  shortVideos: 1,
};

/** A lista de blocos (da página, do layout ou de dentro de outro bloco) em que o bloco está. */
function siblingsOf(list: Block[], id: string): Block[] | null {
  if (list.some(b => b.id === id)) return list;
  for (const b of list) {
    const inner = b.children?.length ? siblingsOf(b.children, id) : null;
    if (inner) return inner;
  }
  return null;
}

/** A lista de blocos em que o bloco que está sendo desenhado está (página, layout de categoria ou de post). */
function blockSiblings(ctx: RenderContext): Block[] | null {
  const id = ctx.blockId;
  if (!id) return null;
  const { site } = ctx;
  for (const list of [
    ...site.pages.map(p => p.blocks),
    site.categoryLayout,
    site.postLayout,
  ]) {
    const sibs = siblingsOf(list ?? [], id);
    if (sibs) return sibs;
  }
  return null;
}

/**
 * O bloco fica embaixo da coluna lateral de um feed que "continua ao lado dos blocos de baixo" (`sideFlow`)? Essa
 * coluna já ocupa a direita dele (até o próximo feed): ali não entra espaço livre, senão um ficaria por cima do outro.
 * Em vez disso, o bloco marca a direita como livre (`sideFreeAttrs`) e a coluna de cima desce até o fim dele.
 */
export function underSideFlow(ctx: RenderContext): boolean {
  const sibs = blockSiblings(ctx);
  const at = sibs?.findIndex(b => b.id === ctx.blockId) ?? -1;
  if (!sibs || at < 0) return false;
  for (let i = at - 1; i >= 0; i--) {
    const b = sibs[i];
    if (!b || b.hidden || b.type !== "newsFeed") continue;
    return b.props.showSide !== "no" && b.props.sideFlow === "yes";
  }
  return false;
}

/**
 * Marca o elemento até onde a direita do bloco fica vazia (`data-side-free`), quando ele está embaixo de uma coluna que
 * continua (`underSideFlow`) e os anúncios estão ligados: o script da página (`fx-runtime`) estica os anúncios dessa
 * coluna até o fim do último bloco seguido assim, quantos couberem.
 */
export const sideFreeAttrs = (
  ctx: RenderContext
): { "data-side-free"?: string } =>
  freeAdsOn(ctx) && underSideFlow(ctx) ? { "data-side-free": "" } : {};

/**
 * Os itens do bloco que a pessoa excluiu no editor (ficam ocultos: `display: none` no estilo do elemento), pelo
 * caminho (`"1.3"` = 3º filho da 1ª caixa do bloco). Um item oculto deixa o lugar dele vazio.
 */
export function hiddenPaths(ctx: RenderContext): Set<string> {
  const block = blockSiblings(ctx)?.find(b => b.id === ctx.blockId);
  return new Set(
    Object.entries(block?.elStyles ?? {})
      .filter(([, st]) => st?.display === "none")
      .map(([path]) => path)
  );
}

/**
 * Onde começa o rodízio dos espaços de coluna de um bloco: depois dos espaços dos blocos de cima. Assim, a coluna de
 * um feed mais abaixo mostra outros anúncios, e não os mesmos da coluna de cima (o script do site ainda faz cada
 * espaço que aparece na tela começar num anúncio diferente).
 */
export function columnOffset(ctx: RenderContext): number {
  const sibs = blockSiblings(ctx);
  if (!sibs) return 0;
  let n = 0;
  for (const b of sibs) {
    if (b.id === ctx.blockId) return n;
    n += FREE_CAPACITY[b.type] ?? 0;
  }
  return 0;
}

export type AdSize = "banner" | "side" | "square";

/** Tamanho ideal de uma mídia de anúncio e de onde vem. As proporções espelham o CSS (`renderer/styles.ts` e variantes). */
export interface AdSpec {
  h: number;
  /** Frase curta sobre o que faz o tamanho mudar (quantidade de anúncios na coluna, tema). */
  note?: string;
  size: AdSize;
  w: number;
}

/**
 * Tamanho ideal da imagem de um espaço de anúncio, em pixels. A faixa larga é 970×150 (Holofote e Zyrion usam
 * 728×90); o quadrado é 300×250; a coluna lateral **muda com a quantidade de anúncios**: 1 = 300×600, 2 = 300×300 e
 * 3 = 300×250 (cada um dos anúncios da coluna ganha menos altura).
 */
export function adSpec(
  size: AdSize,
  theme: Record<string, string>,
  sideCount: 1 | 2 | 3 = 1
): AdSpec {
  if (size === "banner") {
    const compact = theme.variant === "holofote" || theme.variant === "zyrion";
    return compact ? { h: 90, size, w: 728 } : { h: 150, size, w: 970 };
  }
  if (size === "square") return { h: 250, size, w: 300 };
  const h = sideCount === 1 ? 600 : sideCount === 2 ? 300 : 250;
  return {
    h,
    note:
      sideCount === 1
        ? "Com 1 anúncio na coluna lateral, ele é alto (300 × 600)."
        : `Com ${sideCount} anúncios na coluna lateral, cada um fica menor (300 × ${h}). Se você mudar a quantidade, o tamanho ideal muda.`,
    size,
    w: 300,
  };
}

/** Formato do anúncio: o do topo é a faixa larga; os três da lateral direita são da coluna. */
export const adSizeOfKey = (key: AdKey): AdSize =>
  key === "banner" ? "banner" : "side";

/**
 * Nome de cada anúncio do site para quem edita. São dois grupos que **não têm relação**: o do topo (faixa larga) e os
 * da lateral direita (1º, 2º e 3º, que dividem a coluna). Os números 1 a 4 do código (`AD_KEYS`) não aparecem para a
 * pessoa: a numeração corrida fazia parecer que o "1" e o "2" eram vizinhos.
 */
export const AD_NAMES: Record<AdKey, string> = {
  banner: "Topo (faixa larga)",
  side: "Lateral direita · 1º anúncio",
  side2: "Lateral direita · 2º anúncio",
  side3: "Lateral direita · 3º anúncio",
};

/** Nome de um espaço pelo formato (o editor numera: "Faixa larga 2"). */
export const SPOT_SIZE_NAMES: Record<AdSize, string> = {
  banner: "Faixa larga",
  side: "Lateral",
  square: "Quadrado",
};

/** Título do bloco de campos de cada anúncio no painel do tema. */
export const AD_TITLES: Record<AdKey, string> = {
  banner: "Anúncio do topo (faixa larga)",
  side: "Lateral direita, 1º anúncio",
  side2: "Lateral direita, 2º anúncio",
  side3: "Lateral direita, 3º anúncio",
};

/**
 * Regra de todos os posts para os anúncios dentro do texto (`theme.postAds`, JSON), definida no modal Anúncios →
 * Dentro dos posts. `null` = ainda não definida (vale o padrão do template, no bloco "Conteúdo do post").
 */
export function themePostAds(theme: Record<string, string>): PostAds | null {
  try {
    const raw = JSON.parse(theme.postAds || "null") as Partial<PostAds> | null;
    if (!raw || typeof raw !== "object") return null;
    return cleanPostAds(raw);
  } catch {
    return null;
  }
}

/** Números dentro dos limites (0–10 anúncios, a cada 1–20 parágrafos). */
export function cleanPostAds(raw: Partial<PostAds>): PostAds {
  const n = (v: unknown, lo: number, hi: number, d: number) => {
    const x = Math.round(Number(v));
    return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
  };
  return {
    count: n(raw.count, 0, 10, 0),
    every: n(raw.every, 1, 20, 3),
    side: raw.side === true,
  };
}

/** A regra que vale num post: a dele (posts escolhidos), senão a de todos os posts, senão o padrão do template. */
export function postAdsRule(
  site: Site,
  post: Post | undefined,
  fallback: PostAds
): PostAds {
  return post?.ads ?? themePostAds(site.theme) ?? fallback;
}

/**
 * Anúncios de **dentro dos posts** — separados dos das páginas (topo e lateral): cada um com as suas mídias, link e
 * tempo, guardados no mesmo `theme.adsConfig`. Editados no modal de Anúncios, aba "Dentro dos posts".
 */
export const POST_AD_KEYS = ["postSide", "postInline"] as const;
export type PostAdKey = (typeof POST_AD_KEYS)[number];
export const isPostAdKey = (k: string): k is PostAdKey =>
  (POST_AD_KEYS as readonly string[]).includes(k);

export const POST_AD_NAMES: Record<PostAdKey, string> = {
  postInline: "Dentro do post · no meio do texto",
  postSide: "Dentro do post · ao lado do 1º parágrafo",
};

function adsConfigObject(
  theme: Record<string, string>
): Record<string, unknown> {
  try {
    const raw = JSON.parse(theme.adsConfig || "{}");
    return raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/**
 * O anúncio de dentro do post tem o que mostrar? (com o gerenciador, algum anúncio no espaço dele; senão, as mídias
 * antigas). Sem nada, o espaço e o rótulo não aparecem no site.
 */
export function postAdHasMedia(site: Site, key: PostAdKey): boolean {
  const m = adManagerOf(site.theme);
  if (m) return slotMedia(m, postSlotId(key)).items.length > 0;
  return postAdMedia(site.theme)[key].items.some(i => i.src.trim());
}

/** Mídias, link e tempo dos anúncios de dentro dos posts. */
export function postAdMedia(
  theme: Record<string, string>
): Record<PostAdKey, AdConfig> {
  const obj = adsConfigObject(theme);
  return {
    postInline: adConfigSchema.parse(obj.postInline),
    postSide: adConfigSchema.parse(obj.postSide),
  };
}

/** `theme.adsConfig` novo, com a mudança num anúncio (os outros continuam como estão). */
export function withAdConfig(
  theme: Record<string, string>,
  key: AdKey | PostAdKey,
  patch: Partial<AdConfig>
): string {
  const obj = adsConfigObject(theme);
  const current = adConfigSchema.parse(obj[key]);
  return JSON.stringify({ ...obj, [key]: { ...current, ...patch } });
}

/** Anúncios do site inteiro (`theme.adsConfig`, JSON): valem para todo espaço que não tem mídia própria. */
export function globalAds(
  theme: Record<string, string>
): Record<AdKey, AdConfig> {
  let raw: unknown = {};
  try {
    raw = JSON.parse(theme.adsConfig || "{}");
  } catch {
    raw = {};
  }
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    banner: adConfigSchema.parse(obj.banner),
    side: adConfigSchema.parse(obj.side),
    side2: adConfigSchema.parse(obj.side2),
    side3: adConfigSchema.parse(obj.side3),
  };
}

/**
 * **Espaço de anúncio** — cada faixa, lateral ou quadrado de cada página tem a sua mídia, independente dos outros:
 * `theme.adsConfig.spots["<lugar>|<bloco>:<posição>"]`. O lugar é a página (`page:<id>`), a categoria
 * (`category:<id>`, cada uma com os seus) ou a página dos posts (`posts`, a mesma em todos). A posição separa os
 * espaços de um mesmo bloco (a chave do anúncio — `banner`, `side`, `side2`… — ou um nome próprio).
 * Espaço sem mídia própria mostra os anúncios do site (`globalAds`: o rodízio da posição, com as páginas marcadas em
 * cada mídia, ou o anúncio fixo do bloco "Anúncio").
 */
export function adSpotPlace(ctx: RenderContext): string | null {
  if (ctx.current.post) return AD_PLACE_POSTS;
  if (ctx.current.category) return `category:${ctx.current.category.id}`;
  return adPlaceOf(ctx);
}

export const adSpotId = (place: string, blockId: string, spot: string) =>
  `${place}|${blockId}:${spot}`;

/** Lugar antigo (o do "Onde aparece" das mídias do anúncio geral) de um lugar de espaço: categoria → todas. */
export const legacyPlaceOf = (place: string) =>
  place.startsWith("category:") ? AD_PLACE_CATEGORIES : place;

/** Os espaços já configurados (cada um com a sua mídia, link e tempo). */
export function adSpots(
  theme: Record<string, string>
): Record<string, AdConfig> {
  const raw = adsConfigObject(theme).spots;
  if (!(raw && typeof raw === "object")) return {};
  const out: Record<string, AdConfig> = {};
  for (const [id, cfg] of Object.entries(raw as Record<string, unknown>))
    out[id] = adConfigSchema.parse(cfg);
  return out;
}

/** `theme.adsConfig` novo com a mudança num espaço (`null` = o espaço volta a mostrar o anúncio geral). */
export function withAdSpot(
  theme: Record<string, string>,
  id: string,
  next: AdConfig | null
): string {
  const obj = adsConfigObject(theme);
  const spots = {
    ...((obj.spots && typeof obj.spots === "object" ? obj.spots : {}) as Record<
      string,
      unknown
    >),
  };
  if (next) spots[id] = next;
  else delete spots[id];
  return JSON.stringify({ ...obj, spots });
}

/**
 * O que um espaço mostra e de onde vem: `spot` = mídia só dele; `general` = os anúncios do site na posição (rodízio
 * ou o anúncio fixo, mídias marcadas para este lugar ou para todos); `block` = a mídia antiga do bloco "Anúncio"
 * (fora do portal).
 */
export function adSpotConfig(
  site: Site,
  id: string,
  key: AdKey,
  block?: { adName?: string; items: AdItem[]; link: string; seconds: number }
): AdConfig & { from: "block" | "general" | "spot" } {
  const own = adSpots(site.theme)[id];
  if (own) return { ...own, from: "spot" };
  const place = legacyPlaceOf(id.slice(0, id.indexOf("|")));
  const shared = sharedAdMedia(
    site,
    key,
    block ?? { items: [], link: "", seconds: 6 },
    block?.adName,
    i => {
      const pages = adPagesOf(site, i.pages);
      return pages.length === 0 || pages.includes(place);
    }
  );
  return {
    from: shared.from,
    items: shared.here.map(({ pages: _pages, ...rest }) => rest),
    link: shared.link,
    seconds: shared.seconds,
  };
}

/**
 * O que um espaço sem mídia própria mostra: a mídia antiga do bloco "Anúncio" (fora do portal) ou a da posição no
 * site inteiro (faixa larga = banner; lateral e quadrado = coluna) — o rodízio, ou só o anúncio fixo (`adName`, as
 * mídias com esse nome; sem nenhuma na posição, as de outra posição do mesmo formato). `here` = as que valem neste lugar.
 */
function sharedAdMedia(
  site: Site,
  key: AdKey | PostAdKey,
  block: { items: AdItem[]; link: string; seconds: number },
  adName: string | undefined,
  showsHere: (item: AdItem) => boolean
): {
  all: AdItem[];
  from: "block" | "general";
  here: AdItem[];
  link: string;
  seconds: number;
} {
  // No portal de notícias só vale o espaço numerado: a mesma mídia em todas as páginas.
  const numbered = site.theme.variant === "portal";
  const own = numbered ? [] : block.items.filter(i => SAFE_SRC.test(i.src));
  const shared = isPostAdKey(key)
    ? postAdMedia(site.theme)[key]
    : globalAds(site.theme)[key];
  const useOwn = own.length > 0;
  const fixed = adName?.trim();
  const pool = (useOwn ? own : shared.items).filter(i => SAFE_SRC.test(i.src));
  const sameSize = (): AdItem[] =>
    isPostAdKey(key)
      ? []
      : AD_KEYS.filter(k => adSizeOfKey(k) === adSizeOfKey(key)).flatMap(
          k => globalAds(site.theme)[k].items
        );
  const named = (list: AdItem[]) =>
    list.filter(i => i.name?.trim() === fixed && SAFE_SRC.test(i.src));
  const all = fixed
    ? named(pool).length
      ? named(pool)
      : named(sameSize())
    : pool;
  return {
    all,
    from: useOwn ? "block" : "general",
    here: all.filter(showsHere),
    link: useOwn ? block.link : shared.link,
    seconds: useOwn ? block.seconds : shared.seconds,
  };
}

/** A página já tem um bloco de anúncio (em qualquer nível)? */
export function hasAdSlot(
  blocks: { children?: unknown[]; type: string }[]
): boolean {
  return blocks.some(
    b =>
      isAdBlock(b.type) ||
      hasAdSlot((b.children ?? []) as { children?: unknown[]; type: string }[])
  );
}

/**
 * Caixa de anúncio: imagens e vídeos que passam sozinhos, sem nenhum botão. A rotação é feita pelo
 * script dos efeitos (`fx-runtime.ts`); sem JS fica parado no primeiro item.
 * Sem itens: some no site; no editor mostra um espaço reservado.
 */
export function AdBox({
  accepts,
  adName,
  column,
  ctx,
  format,
  items,
  label,
  link,
  offset = 0,
  seconds,
  size,
  slot,
  spot,
}: {
  /**
   * Formatos que o espaço aceita (vazio = só o do `size`). Na coluna da direita (`COLUMN_ACCEPTS`) o espaço toma a
   * forma do anúncio dele: retângulo ou quadrado. Espaço livre sem tipo mostra os anúncios desses formatos que já
   * aparecem na página (`slotAds`).
   */
  accepts?: readonly AdFormat[];
  /**
   * Espaço empilhado na coluna da direita do feed, com a forma da coluna (`sideAdCount`): troca entre quadrado e
   * retângulo grande (`SpotShape`, `theme.adsShapes`). Sem ele, o espaço não troca de forma (onde só cabe o quadrado).
   */
  column?: 1 | 2 | 3;
  ctx: RenderContext;
  /**
   * Formato do espaço, quando não é o do `size`: a faixa "No meio do texto" entre as notícias tem a caixa da faixa
   * larga (`size` banner) e é do formato `texto`.
   */
  format?: AdFormat;
  items: AdItem[];
  label: string;
  link: string;
  /**
   * Anúncio fixo deste espaço ("Anúncio 1"…, criado no assistente): mostra só as mídias com esse nome. Vazio = o
   * rodízio de todas as mídias da posição.
   */
  adName?: string;
  /**
   * Começa a rotação na mídia de número `offset` (os anúncios seguidos no meio de um post mostram propagandas
   * diferentes, em vez da mesma repetida).
   */
  offset?: number;
  seconds: number;
  size: "banner" | "side" | "square";
  /**
   * Anúncio do site (vazio: faixa = topo, lateral/quadrado = 1º da lateral direita). `postSide`/`postInline` são os
   * de dentro dos posts, com mídias próprias.
   */
  slot?: AdKey | PostAdKey;
  /**
   * Nome do espaço dentro do bloco, quando o bloco tem dois com a mesma chave (ex.: coluna esquerda e direita);
   * vazio = a chave. Com o bloco e o lugar, identifica o espaço (`adSpotId`), que tem a sua própria mídia.
   */
  spot?: string;
}) {
  const key: AdKey | PostAdKey =
    slot ?? (size === "banner" ? "banner" : "side");
  // Espaço independente (topo e laterais): o lugar (página, categoria ou posts) + o bloco + a posição nele.
  const place = isPostAdKey(key) ? null : adSpotPlace(ctx);
  const spotId =
    !isPostAdKey(key) && place && ctx.blockId
      ? adSpotId(place, ctx.blockId, spot ?? key)
      : undefined;
  const ownFormat: AdFormat =
    format ??
    (size === "banner" ? "faixa" : size === "side" ? "lateral" : "quadrado");
  const acc: readonly AdFormat[] = accepts?.length ? accepts : [ownFormat];
  const free = Boolean(spot && isFreeSlot(`:${spot}`));
  // Atributos para o modal Anúncios: o formato do espaço (a classe muda com a forma do anúncio) e o que ele aceita.
  const formatAttrs =
    acc.length > 1 || free || format
      ? {
          "data-ad-accepts": acc.length > 1 ? acc.join(" ") : undefined,
          "data-ad-format": ownFormat,
        }
      : {};
  // Gerenciador de anúncios (modal Anúncios): o espaço é o lugar (as categorias juntas) + o bloco + a posição.
  const manager = adManagerOf(ctx.site.theme);
  const mPlace = isPostAdKey(key) ? AD_PLACE_POSTS : adPlaceOf(ctx);
  const slotId = isPostAdKey(key)
    ? postSlotId(key)
    : mPlace && ctx.blockId
      ? managerSlotId(mPlace, ctx.blockId, spot ?? key)
      : undefined;
  if (!adsEnabled(ctx)) {
    // No editor, explica por que o espaço está vazio; no site publicado, não ocupa lugar.
    return ctx.mode === "edit" ? (
      <div
        className={`sb-ad sb-ad-${size}`}
        data-ad-key={key}
        data-ad-slot={slotId}
        data-ad-spot={spotId}
        {...formatAttrs}
      >
        <div className="sb-ad-box">
          <div className="sb-ad-ph">
            Anúncios desligados — ligue o botão "Anúncios" no topo do editor
            para mostrar este espaço
          </div>
        </div>
      </div>
    ) : null;
  }
  let all: AdItem[];
  let here: AdItem[];
  let baseLink: string;
  let secs: number;
  /** Forma da caixa: a do `size`, ou a do anúncio quando a coluna aceita retângulo e quadrado. */
  let shape = size;
  const ownSpot =
    !manager && spotId ? adSpots(ctx.site.theme)[spotId] : undefined;
  if (manager) {
    // Os anúncios do espaço: o avulso dele ou os do tipo, se alternando (só os que valem nesta página).
    const own = slotId
      ? slotMedia(manager, slotId, acc)
      : { format: null, items: [], seconds: 6 };
    all = own.items.filter(i => SAFE_SRC.test(i.src));
    here = all;
    baseLink = "";
    secs = own.seconds;
    if (
      size === "side" &&
      own.format === "quadrado" &&
      acc.includes("quadrado")
    )
      shape = "square";
  } else if (free) {
    // Espaço livre só existe no gerenciador: no modelo antigo fica vazio (no editor, o espaço reservado).
    all = [];
    here = [];
    baseLink = "";
    secs = seconds;
  } else if (ownSpot) {
    // Mídia só deste espaço (modal Anúncios → "Cada espaço").
    all = ownSpot.items.filter(i => SAFE_SRC.test(i.src));
    here = all;
    baseLink = ownSpot.link;
    secs = ownSpot.seconds;
  } else {
    // Sem mídia própria: o rodízio da posição ou o anúncio fixo, só as mídias marcadas para esta página.
    const shared = sharedAdMedia(
      ctx.site,
      key,
      { items, link, seconds },
      adName,
      i => adShowsHere(ctx, i)
    );
    all = shared.all;
    here = shared.here;
    baseLink = shared.link;
    secs = shared.seconds;
  }
  // Forma escolhida para o espaço da coluna (clique no espaço): o retângulo grande ocupa o lugar de dois quadrados.
  const picked =
    column && slotId ? adShapes(ctx.site.theme)[slotId] : undefined;
  if (picked) shape = picked === "quadrado" && column === 1 ? "square" : "side";
  const tall = picked === "retangulo";
  const boxClass = ["sb-ad", `sb-ad-${shape}`, tall ? "sb-ad-tall" : ""]
    .filter(Boolean)
    .join(" ");
  const spotShape: SpotShape | undefined = column
    ? shape === "side" && (tall || column === 1)
      ? "retangulo"
      : "quadrado"
    : undefined;
  const name = isPostAdKey(key)
    ? POST_AD_NAMES[key]
    : ownFormat === "texto"
      ? "No meio do texto"
      : spotId
        ? SPOT_SIZE_NAMES[shape]
        : AD_NAMES[key];
  const fixed = ownSpot || manager ? "" : adName?.trim();
  const shift = here.length ? offset % here.length : 0;
  const media = [...here.slice(shift), ...here.slice(0, shift)];
  if (media.length === 0 && ctx.mode !== "edit") return null;

  // Link de cada mídia (o próprio ou o do anúncio). Todos iguais: um link só em volta da caixa, como sempre foi.
  const links = media.map(i => i.link?.trim() || baseLink);
  const linkUrl = links.every(l => l === links[0]) ? (links[0] ?? "") : null;
  const target = (url: string) =>
    /^https?:/i.test(url) ? "_blank" : undefined;

  const secOf = (item: AdItem) =>
    item.seconds ? Math.max(2, Math.min(60, item.seconds)) : undefined;
  const mediaEl = (
    item: AdItem,
    className: string | undefined,
    linked: boolean
  ) => {
    // Os segundos vão na mídia que roda (`.sb-ad-item`); dentro de um link próprio, ficam no link.
    const sec = className ? secOf(item) : undefined;
    const embed = adEmbed(item.src);
    if (embed) {
      // Com link (ou no editor, onde clicar seleciona o anúncio) o vídeo não recebe o clique; sem link, o player
      // das redes (TikTok, Instagram) fica clicável para dar o play.
      const play = !(embed.fill || linked || ctx.mode === "edit");
      const cls = [
        className,
        "sb-ad-embed",
        embed.fill ? "fill" : "",
        play ? "play" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const thumb = adEmbedThumb(item.src);
      return (
        <span className={cls} data-sec={sec}>
          {ctx.thumbnail ? (
            thumb ? (
              <img alt="" loading="lazy" src={thumb} />
            ) : null
          ) : (
            <iframe
              allow="autoplay; encrypted-media; picture-in-picture"
              loading="lazy"
              src={embed.src}
              tabIndex={-1}
              title="Vídeo do anúncio"
            />
          )}
        </span>
      );
    }
    return isVideoUrl(item.src) ? (
      <video
        autoPlay={!ctx.thumbnail}
        className={className}
        data-sec={sec}
        loop={media.length === 1}
        muted
        playsInline
        preload={ctx.thumbnail ? "none" : "metadata"}
        src={ctx.thumbnail ? undefined : item.src}
        style={adFrameStyle(item.frame)}
      />
    ) : (
      <img
        alt=""
        className={className}
        data-sec={sec}
        loading="lazy"
        src={item.src}
        style={adFrameStyle(item.frame)}
      />
    );
  };

  const inner =
    media.length === 0 ? (
      <div className="sb-ad-ph">
        {manager || free
          ? `${name} — sem anúncio; crie um no botão “Anúncios”`
          : all.length
            ? `${fixed || name} — nenhuma mídia marcada para esta página; clique para escolher`
            : fixed
              ? `${fixed} — não existe mais (ou não tem mídia neste formato); clique para escolher outro`
              : spotId
                ? `${name} — clique para escolher a imagem ou o vídeo deste espaço`
                : `${name} — clique para escolher a imagem ou o vídeo`}
      </div>
    ) : (
      media.map((item, i) => {
        const cls = i === 0 ? "sb-ad-item on" : "sb-ad-item";
        if (linkUrl !== null)
          return (
            <Fragment key={item.src}>
              {mediaEl(item, cls, Boolean(linkUrl))}
            </Fragment>
          );
        // Links diferentes: cada mídia leva o seu (a rotação troca a mídia e o link juntos).
        const url = links[i] ?? "";
        return url ? (
          <a
            className={`${cls} sb-ad-a`}
            data-sec={secOf(item)}
            href={href(ctx, url)}
            key={item.src}
            rel="noopener sponsored"
            target={target(url)}
          >
            {mediaEl(item, undefined, true)}
          </a>
        ) : (
          <div
            className={`${cls} sb-ad-a`}
            data-sec={secOf(item)}
            key={item.src}
          >
            {mediaEl(item, undefined, false)}
          </div>
        );
      })
    );

  // Mais de uma mídia: a barrinha de passagem, um traço por mídia; o da atual enche no tempo dela (o `fx-runtime`
  // marca `run`/`done`), mostrando que há outra depois.
  const box = (
    <div className="sb-ad-box">
      {inner}
      {media.length > 1 ? (
        <span aria-hidden="true" className="sb-ad-bar">
          {media.map(item => (
            <i key={item.src} />
          ))}
        </span>
      ) : null}
    </div>
  );
  return (
    <div
      className={boxClass}
      data-ad-key={key}
      data-ad-shape={spotShape}
      data-ad-slot={slotId}
      data-ad-spot={spotId}
      data-ads=""
      data-sec={Math.max(2, secs)}
      {...formatAttrs}
    >
      {label ? <span className="sb-ad-label">{label}</span> : null}
      {linkUrl ? (
        <a
          href={href(ctx, linkUrl)}
          rel="noopener sponsored"
          target={target(linkUrl)}
        >
          {box}
        </a>
      ) : (
        box
      )}
    </div>
  );
}

const SIZE_OPTIONS = [
  { label: "Faixa larga (banner)", value: "banner" },
  { label: "Coluna alta (lateral)", value: "side" },
  { label: "Quadrado", value: "square" },
];

const adSlot = defineBlock(
  z.object({
    /** Anúncio fixo ("Anúncio 1"…): todo espaço marcado com ele mostra o mesmo; vazio = rodízio da posição. */
    adName: z.string().max(80).default("").catch(""),
    items: adItemsSchema,
    label: str("Publicidade"),
    link: str(),
    seconds: z.coerce.number().min(2).max(60).default(6).catch(6),
    size: z
      .enum(["banner", "side", "square"])
      .default("banner")
      .catch("banner"),
    slot: z.enum(["auto", "1", "2", "3", "4"]).default("auto").catch("auto"),
  }),
  {
    fields: [
      { key: "size", kind: "select", label: "Formato", options: SIZE_OPTIONS },
      {
        help: 'Vazio = rodízio de todos os anúncios da posição. Com "Anúncio 1", este espaço mostra só ele — e mudar o Anúncio 1 muda todos os espaços marcados com ele.',
        key: "adName",
        kind: "text",
        label: "Anúncio fixo deste espaço (ex.: Anúncio 1)",
      },
      {
        key: "slot",
        kind: "select",
        label:
          "Qual anúncio do site este espaço mostra (mesma mídia em todas as páginas)",
        options: [
          {
            label: "Automático (faixa = topo, lateral = 1º da lateral direita)",
            value: "auto",
          },
          { label: AD_NAMES.banner, value: "1" },
          { label: AD_NAMES.side, value: "2" },
          { label: AD_NAMES.side2, value: "3" },
          { label: AD_NAMES.side3, value: "4" },
        ],
      },
      {
        itemFields: adItemFields,
        key: "items",
        kind: "list",
        label:
          "Mídia só deste espaço (vazio = usa o anúncio do site escolhido acima; no portal de notícias esta lista é ignorada)",
      },
      {
        key: "seconds",
        kind: "number",
        label: "Segundos por imagem (vídeo passa até o fim)",
      },
      { key: "link", kind: "url", label: "Link ao clicar no anúncio" },
      { key: "label", kind: "text", label: "Rótulo (vazio = sem rótulo)" },
    ],
    group: "media",
    label: "Anúncio (imagem/vídeo)",
    render: (p, ctx) => (
      <div className="sb-container sb-ad-wrap">
        <AdBox
          adName={p.adName}
          ctx={ctx}
          items={p.items}
          label={p.label}
          link={p.link}
          seconds={p.seconds}
          size={p.size}
          slot={p.slot === "auto" ? undefined : AD_KEYS[Number(p.slot) - 1]}
        />
      </div>
    ),
    type: "adSlot",
  }
);

export const adBlocks = [adSlot];
