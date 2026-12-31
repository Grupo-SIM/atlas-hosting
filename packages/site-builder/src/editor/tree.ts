import { createBlock, getBlockDefinition } from "../blocks/registry.js";
import {
  isContainer,
  SECTION,
  SECTION_COLUMN,
  type SectionLayout,
  sectionColumns,
} from "../blocks/section.js";
import { TEXT_BOX } from "../blocks/text-box.js";
import { type DeviceId, patchDeviceStyle } from "../model/device.js";
import { cleanFx } from "../model/fx.js";
import {
  BLOCK_ANCHOR,
  type Block,
  type Fx,
  type PostSource,
  type Site,
} from "../model/index.js";
import { safeLink } from "../model/links.js";
import { cleanPlace, type Place } from "../model/place.js";
import {
  cleanSeats,
  SEAT_DEVICES,
  type Seat,
  type SeatDevice,
} from "../model/seat.js";
import { ELEMENT_PATH, isStyleEntry, STYLE_PATH } from "../model/style.js";
import { NO_CATEGORY, PAGE_CATEGORY } from "../renderer/post-source.js";
import type { Route } from "../renderer/routes.js";
import {
  fineTranslate,
  parseTranslate,
  type ToTranslate,
} from "./free-move.js";
import { cleanGroups } from "./groups.js";

/**
 * Cada "raiz" é uma lista de blocos editável do site:
 * `header`, `footer`, `postLayout`, `categoryLayout`, `page:<id>` ou `post:<id>`.
 */
export type RootKey = string;

export const rootLabel = (site: Site, key: RootKey): string => {
  if (key === "header") return "Cabeçalho";
  if (key === "footer") return "Rodapé";
  if (key === "postLayout") return "Layout dos posts";
  if (key === "categoryLayout") return "Layout das categorias";
  if (key.startsWith("page:"))
    return site.pages.find(p => p.id === key.slice(5))?.title ?? "Página";
  if (key.startsWith("post:"))
    return `Post: ${site.posts.find(p => p.id === key.slice(5))?.title ?? ""}`;
  return key;
};

/** Uma parte do site que se repete (o mesmo blocos em várias páginas): mudar nela muda em todas. */
export interface SharedPart {
  /** Blocos da parte (vazio = o template não usa). */
  blocks: Block[];
  key: "categoryLayout" | "footer" | "header" | "postLayout";
  label: string;
  /** Onde ela aparece, para quem edita ("em 12 páginas, nos posts e nas categorias"). */
  scope: string;
  /** Rota para ver a parte no canvas (vazio = não tem onde aparecer). */
  path: string;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * Cabeçalho, rodapé, layout dos posts e layout das categorias: o que é igual em várias páginas. `current` é a rota
 * aberta (a parte abre nela quando aparece lá).
 */
export function sharedParts(site: Site, current?: Route): SharedPart[] {
  const withChrome = site.pages.filter(p => !p.bare && p.slug !== "404");
  const firstPage = withChrome.find(p => p.slug === "") ?? withChrome[0];
  const pagePath = (slug: string) => (slug ? `/${slug}/` : "/");
  const extras = [
    site.posts.length ? "nos posts" : "",
    site.categories.length ? "nas categorias" : "",
  ].filter(Boolean);
  const chromeScope = `em ${plural(withChrome.length, "página", "páginas")}${
    extras.length
      ? `${extras.length > 1 ? ", " : " e "}${extras.join(" e ")}`
      : ""
  }`;
  // Cabeçalho e rodapé abrem na página aberta, se ela os mostra; senão na home.
  const here =
    current?.kind === "page" && !current.page.bare
      ? pagePath(current.page.slug)
      : current?.kind === "post"
        ? `/${current.post.slug}/`
        : current?.kind === "category"
          ? `/category/${current.category.slug}/`
          : firstPage
            ? pagePath(firstPage.slug)
            : "";
  const latest = [...site.posts].sort((a, b) =>
    (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")
  )[0];
  const post = current?.kind === "post" ? current.post : latest;
  const category =
    current?.kind === "category" ? current.category : site.categories[0];
  return [
    {
      blocks: site.header,
      key: "header" as const,
      label: "Cabeçalho",
      path: here,
      scope: chromeScope,
    },
    {
      blocks: site.footer,
      key: "footer" as const,
      label: "Rodapé",
      path: here,
      scope: chromeScope,
    },
    {
      blocks: site.postLayout,
      key: "postLayout" as const,
      label: "Layout dos posts",
      path: post ? `/${post.slug}/` : "",
      scope: `em ${site.posts.length === 1 ? "1 post" : `todos os ${site.posts.length} posts`} (o texto de cada post fica no corpo dele)`,
    },
    {
      blocks: site.categoryLayout,
      key: "categoryLayout" as const,
      label: "Layout das categorias",
      path: category ? `/category/${category.slug}/` : "",
      scope: `em ${site.categories.length === 1 ? "1 categoria" : `todas as ${site.categories.length} categorias`}`,
    },
  ].filter(p => p.blocks.length > 0 && p.path);
}

/** Texto do aviso de um bloco que está numa parte que se repete (ou `undefined` para conteúdo de uma página só). */
export function sharedNote(site: Site, root: RootKey): string | undefined {
  const part = sharedParts(site).find(p => p.key === root);
  return part
    ? `Faz parte do ${part.label}: o que você mudar aqui muda ${part.scope}.`
    : undefined;
}

export function rootBlocks(site: Site, key: RootKey): Block[] | undefined {
  if (key === "header") return site.header;
  if (key === "footer") return site.footer;
  if (key === "postLayout") return site.postLayout;
  if (key === "categoryLayout") return site.categoryLayout;
  if (key.startsWith("page:"))
    return site.pages.find(p => p.id === key.slice(5))?.blocks;
  if (key.startsWith("post:"))
    return site.posts.find(p => p.id === key.slice(5))?.blocks;
  return undefined;
}

export function allRoots(site: Site): [RootKey, Block[]][] {
  return [
    ["header", site.header],
    ["footer", site.footer],
    ["postLayout", site.postLayout],
    ["categoryLayout", site.categoryLayout],
    ...site.pages.map(p => [`page:${p.id}`, p.blocks] as [string, Block[]]),
    ...site.posts.map(p => [`post:${p.id}`, p.blocks] as [string, Block[]]),
  ];
}

/** Raiz que o usuário edita ao abrir cada rota. */
export function rootForRoute(route: Route): RootKey {
  switch (route.kind) {
    case "page":
      return `page:${route.page.id}`;
    case "post":
      return `post:${route.post.id}`;
    case "category":
      return "categoryLayout";
    default:
      return "header";
  }
}

interface Located {
  index: number;
  list: Block[];
}

function locateIn(list: Block[], id: string): Located | undefined {
  for (let index = 0; index < list.length; index++) {
    const block = list[index];
    if (!block) continue;
    if (block.id === id) return { index, list };
    const inner = block.children ? locateIn(block.children, id) : undefined;
    if (inner) return inner;
  }
  return undefined;
}

function locate(site: Site, id: string): Located | undefined {
  for (const [, blocks] of allRoots(site)) {
    const found = locateIn(blocks, id);
    if (found) return found;
  }
  return undefined;
}

export function findBlock(site: Site, id: string): Block | undefined {
  const at = locate(site, id);
  return at?.list[at.index];
}

/**
 * Grava de onde o bloco puxa os posts (`Block.posts`) e a paginação; vazio (sem categoria, sem pular e sem paginação)
 * = o padrão do bloco.
 */
export function setBlockPosts(
  site: Site,
  id: string,
  posts: PostSource | undefined,
  /**
   * Endereço da categoria aberta, para um bloco do Layout das categorias: a escolha vale só nela (`postsByCategory`).
   * Uma categoria fixa no bloco inteiro (o jeito antigo, que fazia todas as categorias mostrarem a mesma) vira "a
   * categoria da página aberta": cada uma volta a mostrar os posts dela.
   */
  pageCategory?: string
): Site {
  const next = clone(site);
  const at = locate(next, id);
  const block = at?.list[at.index];
  if (!block) return site;
  const category = posts?.category?.trim();
  const skip = Math.max(0, Math.floor(posts?.skip ?? 0));
  const paging =
    posts?.paging === "more" || posts?.paging === "pages"
      ? posts.paging
      : undefined;
  const per = Math.min(60, Math.max(1, Math.floor(posts?.per ?? 0) || 0));
  const clean: PostSource = {
    ...(category ? { category } : {}),
    ...(paging && posts?.per ? { paging, per } : {}),
    ...(skip ? { skip } : {}),
  };
  if (pageCategory) {
    const own = { ...block.postsByCategory };
    if (Object.keys(clean).length) own[pageCategory] = clean;
    else delete own[pageCategory];
    if (Object.keys(own).length) block.postsByCategory = own;
    else delete block.postsByCategory;
    const shared = block.posts?.category;
    if (shared && shared !== PAGE_CATEGORY && shared !== NO_CATEGORY)
      block.posts = { ...block.posts, category: PAGE_CATEGORY };
    return next;
  }
  if (Object.keys(clean).length) block.posts = clean;
  else delete block.posts;
  return next;
}

/** Raiz que contém o bloco — para o canvas saber qual lista destacar. */
export function rootOf(site: Site, id: string): RootKey | undefined {
  return allRoots(site).find(([, blocks]) => locateIn(blocks, id))?.[0];
}

function pathIn(
  list: Block[],
  id: string,
  trail: Block[]
): Block[] | undefined {
  for (const block of list) {
    if (block.id === id) return trail;
    const inner = block.children
      ? pathIn(block.children, id, [...trail, block])
      : undefined;
    if (inner) return inner;
  }
  return undefined;
}

/** Ancestrais do bloco (do mais externo ao pai) e a raiz que o contém. */
export function ancestorsOf(
  site: Site,
  id: string
): { ancestors: Block[]; root: RootKey } | undefined {
  for (const [key, blocks] of allRoots(site)) {
    const ancestors = pathIn(blocks, id, []);
    if (ancestors) return { ancestors, root: key };
  }
  return undefined;
}

const clone = (site: Site): Site => structuredClone(site);

export function updateBlockProps(
  site: Site,
  id: string,
  patch: Record<string, unknown>
): Site {
  const next = clone(site);
  const block = findBlock(next, id);
  if (block) {
    block.props = { ...block.props, ...patch };
    if (block.type === SECTION && "cols" in patch) fitSection(block);
  }
  return next;
}

/** Filhos no fluxo do bloco (os itens soltos, com `place`, ficam por cima e não contam). */
const flowKids = (block: Block): Block[] =>
  (block.children ?? []).filter(c => !c.place);

/**
 * Deixa as colunas da seção de acordo com `cols`, sem perder nada: de uma para várias, o que havia vai para a primeira
 * coluna; para menos, o conteúdo das que saem vai para o fim da última que fica; para uma, tudo fica direto na seção.
 */
function fitSection(block: Block) {
  const want = sectionColumns(block.props.cols);
  const loose = (block.children ?? []).filter(c => c.place);
  const flow = flowKids(block);
  const cols = flow.filter(c => c.type === SECTION_COLUMN);
  const direct = flow.filter(c => c.type !== SECTION_COLUMN);
  let kids: Block[];
  if (want === 1) {
    kids = flow.flatMap(c =>
      c.type === SECTION_COLUMN ? (c.children ?? []) : [c]
    );
  } else {
    while (cols.length < want) cols.push(createBlock(SECTION_COLUMN));
    kids = cols.slice(0, want);
    const first = kids[0];
    const last = kids[want - 1];
    if (first && direct.length)
      first.children = [...direct, ...(first.children ?? [])];
    const rest = cols.slice(want).flatMap(c => c.children ?? []);
    if (last && rest.length)
      last.children = [...(last.children ?? []), ...rest];
  }
  const all = [...kids, ...loose];
  block.children = all.length ? all : undefined;
}

/** Seção nova já com as colunas vazias da divisão escolhida (o "+" do canvas e das Camadas). */
export function newSection(cols: SectionLayout): Block {
  const block = createBlock(SECTION);
  block.props = { ...block.props, cols };
  fitSection(block);
  return block;
}

/** O bloco guarda outros e ainda não tem nada dentro. */
export const isEmptyContainer = (block: Block | undefined): boolean =>
  Boolean(block) &&
  isContainer(block?.type) &&
  !(block?.children ?? []).some(c => !c.hidden);

/**
 * Modo "Só neste aparelho" do editor: com um aparelho aqui, o estilo gravado por `updateBlockStyle` e
 * `updateElementStyle` (todas as ferramentas do editor passam por eles: painel, barra, alças, arrasto, ocultar item)
 * vai para os ajustes dele (`byDevice`), e o estilo geral fica como estava. `null` = estilo geral (todas as telas).
 */
let styleScope: DeviceId | null = null;

export const setStyleScope = (device: DeviceId | null) => {
  styleScope = device;
};

export const getStyleScope = () => styleScope;

/**
 * Aparelho do preview do editor. O deslocamento livre (`translate`) geral só vale em tela larga (no celular/tablet
 * o item volta ao lugar, ver `translateCss`); então, no tablet e no celular, o que o arrasto, as setas e as alças
 * gravam de `translate` vai sempre para os ajustes daquele aparelho, com ou sem "Só neste aparelho". Antes o arrasto
 * nem existia ali: o item seguia o ponteiro e voltava sozinho ao soltar.
 */
let moveDevice: DeviceId = "desktop";

export const setMoveDevice = (device: DeviceId) => {
  moveDevice = device;
};

/** Para onde vai o `translate` agora: o aparelho estreito, o do "Só neste aparelho" ou `null` (o geral). */
const translateScope = (): DeviceId | null =>
  moveDevice !== "desktop" ? moveDevice : styleScope;

/**
 * Propriedades que valem em todas as telas mesmo com "Só neste aparelho": o ID do item, o ícone e a posição dele e o
 * "Ocultar em…" (que já diz em quais aparelhos). O espaço do ícone (`iconGap`) segue o modo, como o resto.
 */
const GLOBAL_STYLE_KEYS = new Set(["elId", "hideOn", "icon", "iconPos"]);

/** Separa do `patch` o que vai sempre para o estilo geral (`GLOBAL_STYLE_KEYS`), quando há um aparelho em jogo. */
function splitGlobal(patch: Record<string, string | number | undefined>): {
  global: Record<string, string | number | undefined>;
  rest: Record<string, string | number | undefined>;
} | null {
  if (!styleScope) return null;
  // Troca do ícone do template: a cor e o giro que vão com o desenho novo valem onde ele vale, em todas as telas.
  if ("icon" in patch && "iconPos" in patch) return { global: patch, rest: {} };
  const global: Record<string, string | number | undefined> = {};
  const rest: Record<string, string | number | undefined> = {};
  for (const [k, v] of Object.entries(patch))
    (GLOBAL_STYLE_KEYS.has(k) ? global : rest)[k] = v;
  return Object.keys(global).length ? { global, rest } : null;
}

/** Tira o enquadramento (zoom e posição) da foto de um item, no geral e em cada aparelho. */
export function withoutPhotoFrame(site: Site, id: string, path: string): Site {
  const next = structuredClone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  for (const layer of [block, ...Object.values(block.byDevice ?? {})])
    if (layer?.elStyles?.[path]) delete layer.elStyles[path].frame;
  return next;
}

/** Tamanho novo no item: sai o que as alças de uma caixa tinham fixado antes (senão ele venceria o novo). */
function freshSize(
  patch: Record<string, string | number | undefined>
): Record<string, string | number | undefined> {
  const has = (...keys: string[]) => keys.some(k => k in patch);
  const out = { ...patch };
  if (has("width", "height", "aspectRatio", "zoom") && !has("holdSize"))
    out.holdSize = undefined;
  if (has("height", "minHeight") && !has("clipHeight"))
    out.clipHeight = undefined;
  return out;
}

/** Roda `fn` gravando nos ajustes de `device` (`null` = estilo geral). */
function withStyleScope<T>(device: DeviceId | null, fn: () => T): T {
  const before = styleScope;
  styleScope = device;
  try {
    return fn();
  } finally {
    styleScope = before;
  }
}

/**
 * Roda `fn` gravando tudo no aparelho do preview (no computador, como sempre). As alças da caixa usam: a altura e a
 * largura saem junto com o lugar dos itens de dentro, medidos neste aparelho, e não podem mudar os outros.
 */
export const onPreviewDevice = <T>(fn: () => T): T =>
  withStyleScope(translateScope(), fn);

/**
 * Deslocamento livre do item (`path`; vazio = o bloco) que vale no preview agora: no tablet/celular, só o do
 * aparelho (o geral não aparece ali); no computador, o geral com o do "Só neste aparelho" por cima.
 */
export function savedTranslate(
  block: Block | undefined,
  path = ""
): string | number | undefined {
  const scope = translateScope();
  const layer = scope ? block?.byDevice?.[scope] : undefined;
  const own = (path ? layer?.elStyles?.[path] : layer?.style)?.translate;
  if (moveDevice !== "desktop") return own;
  return own ?? (path ? block?.elStyles?.[path] : block?.style)?.translate;
}

/**
 * Estilo gravado do item que vale no preview agora: o geral com o do aparelho por cima (também sem "Só neste aparelho",
 * porque as alças gravam no aparelho parte do que mudam no tablet e no celular).
 */
export function savedStyle(
  block: Block | undefined,
  path: string
): Record<string, string | number> | undefined {
  const scope = translateScope();
  const base = block?.elStyles?.[path];
  const layer = scope ? block?.byDevice?.[scope]?.elStyles?.[path] : undefined;
  return layer ? { ...base, ...layer } : base;
}

/**
 * As alças já guardaram margem à direita no lugar do item (`footprint` com mais de uma medida)? Ao mudar o tamanho de
 * novo ela precisa continuar, senão um item centralizado pulava para o lado ao soltar.
 */
export function savedSideMargin(block: Block | undefined, path: string) {
  const scope = translateScope();
  const own = scope ? block?.byDevice?.[scope]?.elStyles?.[path] : undefined;
  const value =
    own?.footprint ??
    (moveDevice === "desktop" ? block?.elStyles?.[path]?.footprint : undefined);
  return typeof value === "string" && value.trim().includes(" ");
}

/** Largura em % maior que o espaço (`150%`): no estilo geral, só vale em tela larga (ver `wideWidthCss`). */
const widerThanSpace = (v: string | number | undefined) => {
  const m = typeof v === "string" ? /^(\d+(?:\.\d+)?)%$/.exec(v) : null;
  return Boolean(m && Number(m[1]) > 100);
};

/**
 * No tablet/celular, sem "Só neste aparelho": separa do `patch` o que no estilo geral não apareceria ali e vai para os
 * ajustes do aparelho; o resto segue para o estilo geral, como sempre.
 * - `translate` (e o `display` que vai junto dele, para texto em linha andar).
 * - `width` (com o `maxWidth` que a alça põe junto) mais largo que o espaço, ou quando o aparelho já tem largura própria
 *   para o item (`layer`): no geral ele voltaria a caber no espaço ao soltar a alça, e a do aparelho venceria a nova.
 */
function splitMove(
  patch: Record<string, string | number | undefined>,
  layer?: Record<string, string | number>
): {
  move: Record<string, string | number | undefined>;
  rest: Record<string, string | number | undefined>;
} | null {
  if (styleScope || moveDevice === "desktop") return null;
  const keys: string[] = [];
  if ("translate" in patch) keys.push("translate", "display");
  // O lugar e o tamanho guardados pelas alças (`footprint`, `clipHeight`, `holdSize`) foram medidos no layout deste aparelho.
  if ("footprint" in patch) keys.push("footprint");
  // Tirar o que não existe no aparelho segue para o geral (o tamanho novo também vai para lá).
  for (const k of ["clipHeight", "holdSize"])
    if (k in patch && (patch[k] || layer?.[k] !== undefined)) keys.push(k);
  // A altura que as alças puseram neste aparelho venceria a nova do geral.
  if (layer?.minHeight !== undefined || layer?.height !== undefined)
    keys.push("height", "minHeight");
  if (
    layer &&
    "width" in patch &&
    (widerThanSpace(patch.width) || layer.width !== undefined)
  )
    keys.push("width", "maxWidth");
  if (!keys.some(k => k in patch)) return null;
  const move: Record<string, string | number | undefined> = {};
  const rest: Record<string, string | number | undefined> = {};
  for (const [key, value] of Object.entries(patch))
    (keys.includes(key) ? move : rest)[key] = value;
  return { move, rest };
}

/** Roda `fn` gravando no estilo geral (a IA, por exemplo, não segue o modo do editor). */
export function withGeneralStyle<T>(fn: () => T): T {
  const before = moveDevice;
  moveDevice = "desktop";
  try {
    return withStyleScope(null, fn);
  } finally {
    moveDevice = before;
  }
}

/** Estilo do item (`path`; vazio = o bloco) como está no modo atual: o geral com o ajuste do aparelho por cima. */
export function scopedStyle(
  block: Block | undefined,
  path = ""
): Record<string, string | number> {
  const base = (path ? block?.elStyles?.[path] : block?.style) ?? {};
  if (!styleScope) return base;
  const layer = block?.byDevice?.[styleScope];
  return {
    ...base,
    ...((path ? layer?.elStyles?.[path] : layer?.style) ?? {}),
  };
}

/** `undefined`/vazio apaga a propriedade de estilo. */
export function updateBlockStyle(
  site: Site,
  id: string,
  patch: Record<string, string | number | undefined>
): Site {
  const always = splitGlobal(patch);
  if (always) {
    const base = withStyleScope(null, () =>
      updateBlockStyle(site, id, always.global)
    );
    return Object.keys(always.rest).length
      ? updateBlockStyle(base, id, always.rest)
      : base;
  }
  const split = splitMove(patch);
  if (split) {
    const base = Object.keys(split.rest).length
      ? updateBlockStyle(site, id, split.rest)
      : site;
    return withStyleScope(moveDevice, () =>
      updateBlockStyle(base, id, split.move)
    );
  }
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  // Caixa de texto: a cor escolhida vale em todas as telas (sai a que o editor pôs só para a tela estreita).
  if (block.type === TEXT_BOX && "color" in patch) {
    delete block.props.narrow;
    for (const d of SEAT_DEVICES)
      if (!styleScope || styleScope === d) delete block.seats?.[d]?.color;
  }
  if (styleScope) {
    block.byDevice = patchDeviceStyle(
      block.byDevice,
      styleScope,
      "",
      patch,
      isStyleEntry
    );
    return next;
  }
  const style = { ...(block.style ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === "") delete style[key];
    // Valor que o servidor recusaria (`;`, `NaN`, propriedade fora da lista): não entra, senão nada mais salva.
    else if (isStyleEntry(key, value)) style[key] = value;
  }
  block.style = Object.keys(style).length ? style : undefined;
  return next;
}

export function updateElementStyle(
  site: Site,
  id: string,
  path: string,
  change: Record<string, string | number | undefined>
): Site {
  const patch = freshSize(change);
  // Caminho que o servidor não aceita (elemento fundo demais): melhor não aplicar do que travar o salvamento.
  if (!STYLE_PATH.test(path)) return site;
  const always = splitGlobal(patch);
  if (always) {
    const base = withStyleScope(null, () =>
      updateElementStyle(site, id, path, always.global)
    );
    return Object.keys(always.rest).length
      ? updateElementStyle(base, id, path, always.rest)
      : base;
  }
  const split = splitMove(
    patch,
    findBlock(site, id)?.byDevice?.[moveDevice]?.elStyles?.[path] ?? {}
  );
  if (split) {
    const base = Object.keys(split.rest).length
      ? updateElementStyle(site, id, path, split.rest)
      : site;
    return withStyleScope(moveDevice, () =>
      updateElementStyle(base, id, path, split.move)
    );
  }
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  if (styleScope) {
    block.byDevice = patchDeviceStyle(
      block.byDevice,
      styleScope,
      path,
      patch,
      isStyleEntry
    );
    return next;
  }
  const all = { ...(block.elStyles ?? {}) };
  const style = { ...(all[path] ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === "") delete style[key];
    else if (isStyleEntry(key, value)) style[key] = value;
  }
  if (Object.keys(style).length) all[path] = style;
  else delete all[path];
  block.elStyles = Object.keys(all).length ? all : undefined;
  return next;
}

/** Mescla `patch` nos efeitos do item (`path` vazio = bloco); `undefined` apaga o campo. */
export function updateBlockFx(
  site: Site,
  id: string,
  path: string,
  patch: Partial<Record<keyof Fx, Fx[keyof Fx]>>
): Site {
  if (path !== "" && !ELEMENT_PATH.test(path)) return site;
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  const all = { ...(block.fx ?? {}) };
  const fx: Record<string, unknown> = { ...(all[path] ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === false || value === 0) delete fx[key];
    else fx[key] = value;
  }
  const cleaned = cleanFx(fx as Fx);
  if (cleaned) all[path] = cleaned;
  else delete all[path];
  block.fx = Object.keys(all).length ? all : undefined;
  return next;
}

/**
 * Põe uma imagem ou um vídeo solto dentro do bloco `hostId`, na posição dada (como no Canva). O item é um bloco
 * "Imagem" filho com `place`; o bloco Imagem já mostra vídeo, YouTube e Vimeo pelo mesmo campo.
 */
export function addFreeMedia(
  site: Site,
  hostId: string,
  src: string,
  place: Place
): { id?: string; site: Site } {
  const next = clone(site);
  const host = findBlock(next, hostId);
  const clean = cleanPlace(place);
  if (!(host && clean)) return { site };
  const item = createBlock("image");
  item.props = { ...item.props, src };
  item.place = clean;
  host.children = [...(host.children ?? []), item];
  return { id: item.id, site: next };
}

/**
 * Põe uma cópia (ids novos) de um elemento pronto solto dentro do bloco `hostId`, na posição dada — ex.: os ícones de
 * redes sociais, que entram dentro de um bloco (como os do rodapé) em vez de virar uma seção nova da página.
 */
export function addFreeBlock(
  site: Site,
  hostId: string,
  saved: Block,
  place: Place
): { id?: string; site: Site } {
  const next = clone(site);
  const host = findBlock(next, hostId);
  const clean = cleanPlace(place);
  if (!(host && clean)) return { site };
  const item = withNewIds(structuredClone(saved));
  item.place = clean;
  host.children = [...(host.children ?? []), item];
  return { id: item.id, site: next };
}

/**
 * O bloco `host` mudou de altura (de `from` para `to` px na tela): os itens soltos dele (`place.y` é % da altura)
 * ficam no mesmo lugar em px. `skip` = o que já está na posição certa.
 */
function keepFreeInPlace(
  host: Block,
  from: number,
  to: number,
  skip: string[] = []
) {
  if (!(from > 0 && to > 0) || from === to) return;
  for (const c of host.children ?? []) {
    if (!c.place || skip.includes(c.id)) continue;
    c.place = cleanPlace({ ...c.place, y: (c.place.y * from) / to }) ?? c.place;
  }
}

/**
 * Cópia solta que entra logo embaixo do original abrindo espaço (ver `Block.reserve`): grava o espaço na cópia `id` e
 * mantém no lugar os outros itens soltos do bloco, que agora é mais alto (`height` → `height + reserve.add`, px).
 * `fresh` = as cópias novas, já posicionadas na altura nova.
 */
export function reserveFreeSpace(
  site: Site,
  id: string,
  reserve: NonNullable<Block["reserve"]>,
  height: number,
  fresh: string[] = [id]
): Site {
  const next = clone(site);
  const item = findBlock(next, id);
  const host = parentOf(next, id);
  if (!(item?.place && host)) return site;
  item.reserve = {
    add: Math.round(reserve.add),
    path: reserve.path,
    px: Math.round(reserve.px),
  };
  keepFreeInPlace(host, height, height + reserve.add, fresh);
  return next;
}

/**
 * A cópia solta saiu do lugar (foi arrastada): o espaço aberto embaixo do original fecha e o que estava embaixo
 * sobe. O bloco fica `add` px mais baixo (`height` = altura dele agora, px): os itens soltos ficam onde estão na tela.
 */
export function releaseReserve(site: Site, id: string, height: number): Site {
  const next = clone(site);
  const item = findBlock(next, id);
  const host = parentOf(next, id);
  if (!(item?.reserve && host)) return site;
  const { add, path, px } = item.reserve;
  delete item.reserve;
  // Outra cópia do mesmo original segura um espaço maior: a margem continua, o bloco não muda de altura.
  const held = host.children?.some(
    c => c.reserve?.path === path && c.reserve.px >= px
  );
  if (!held && height > add) keepFreeInPlace(host, height, height - add);
  return next;
}

/**
 * Imagem (bloco da página) arrastada no computador para cima de outro bloco: vira um item solto dele, na mesma
 * posição (`place` em % do bloco), como no Canva. Assim ela deixa de reservar um espaço vazio onde estava e, no
 * celular e no tablet, aparece junto do bloco em que foi posta (antes ou depois do conteúdo dele), em vez de voltar
 * para o lugar antigo da página. O deslocamento do arrasto (`translate`) sai, porque a posição agora é o `place`.
 */
export function pinToBlock(
  site: Site,
  id: string,
  hostId: string,
  place: Place
): Site {
  const clean = cleanPlace(place);
  if (!clean || id === hostId) return site;
  const next = clone(site);
  const at = locate(next, id);
  const host = findBlock(next, hostId);
  if (!(at && host)) return site;
  const [item] = at.list.splice(at.index, 1);
  if (!item) return site;
  if (item.style?.translate !== undefined) {
    const { translate: _t, ...rest } = item.style;
    item.style = Object.keys(rest).length ? rest : undefined;
  }
  if (item.elStyles) {
    for (const [path, style] of Object.entries(item.elStyles)) {
      if (style?.translate === undefined) continue;
      const { translate: _t, ...rest } = style;
      if (Object.keys(rest).length) item.elStyles[path] = rest;
      else delete item.elStyles[path];
    }
    if (Object.keys(item.elStyles).length === 0) item.elStyles = undefined;
  }
  item.place = clean;
  host.children = [...(host.children ?? []), item];
  return next;
}

/** Grava o lugar do item solto no tablet e/ou no celular; `null` tira (ele volta a ficar antes ou depois do bloco). */
export function setBlockSeats(
  site: Site,
  id: string,
  seats: Partial<Record<SeatDevice, Seat | null>>
): Site {
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block?.place) return site;
  const all = cleanSeats({ ...block.seats, ...seats });
  if (all) block.seats = all;
  else delete block.seats;
  return next;
}

/**
 * O que foi aceito na sugestão do editor ("No tablet e no celular"), aparelho por aparelho: o lugar do item solto, ou
 * escondê-lo ali. A caixa de texto acompanha o alinhamento (`text`) de onde encostou. Tudo numa alteração só.
 */
export function applySeatOptions(
  site: Site,
  id: string,
  options: Partial<
    Record<
      SeatDevice,
      { hide?: boolean; seat?: Seat; text?: "center" | "left" }
    >
  >
): Site {
  let next = site;
  for (const d of SEAT_DEVICES) {
    const option = options[d];
    const block = findBlock(next, id);
    if (!(option && block?.place)) continue;
    const others = String(block.style?.hideOn ?? "")
      .split(/\s+/)
      .filter(x => x && x !== d);
    const hidden = option.hide ? [...others, d] : others;
    next = updateBlockStyle(next, id, {
      hideOn: hidden.length ? hidden.join(" ") : undefined,
    });
    if (option.hide) continue;
    next = setBlockSeats(next, id, { [d]: option.seat ?? null });
    if (block.type !== TEXT_BOX || !option.text) continue;
    const align =
      option.text === (block.style?.textAlign ?? "left")
        ? undefined
        : option.text;
    if (align || block.byDevice?.[d]?.style?.textAlign) {
      const from = next;
      next = withStyleScope(d, () =>
        updateBlockStyle(from, id, { textAlign: align })
      );
    }
  }
  return next;
}

/** Nova posição (ou tamanho) do item solto. */
export function setBlockPlace(site: Site, id: string, place: Place): Site {
  const clean = cleanPlace(place);
  const next = clone(site);
  const block = findBlock(next, id);
  if (!(block?.place && clean)) return site;
  block.place = clean;
  return next;
}

/** Troca os grupos de elementos do bloco (lista vazia apaga). */
export function setBlockGroups(
  site: Site,
  id: string,
  groups: string[][]
): Site {
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  const clean = cleanGroups(groups);
  block.groups = clean.length ? clean : undefined;
  return next;
}

/**
 * Mesmo deslocamento extra (dx, dy em px do site) para vários elementos do bloco, numa alteração só. Os de `inline`
 * (texto em linha) passam a `inline-block`, senão o `translate` não vale neles. `own`: quanto somar ao `translate` de
 * cada um para ele andar (dx, dy) na página (`measureSiteShift`); sem ele, o próprio (dx, dy).
 */
export function shiftElements(
  site: Site,
  id: string,
  paths: string[],
  dx: number,
  dy: number,
  inline: ReadonlySet<string> = new Set(),
  own?: ReadonlyMap<string, ToTranslate>
): Site {
  let next = site;
  for (const path of paths) {
    const block = findBlock(next, id);
    if (!block) return site;
    const base = parseTranslate(savedTranslate(block, path));
    const by = own?.get(path)?.(dx, dy) ?? { x: dx, y: dy };
    const translate = fineTranslate({ x: base.x + by.x, y: base.y + by.y });
    const zero = translate === "0px 0px";
    next = updateElementStyle(next, id, path, {
      ...(inline.has(path) && !zero ? { display: "inline-block" } : {}),
      translate: zero ? undefined : translate,
    });
  }
  return next;
}

/** Troca os ajustes por aparelho do bloco (ex.: "Voltar ao geral" tira os de um aparelho). */
export function setBlockByDevice(
  site: Site,
  id: string,
  byDevice: Block["byDevice"]
): Site {
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  if (byDevice && Object.keys(byDevice).length)
    block.byDevice = structuredClone(byDevice);
  else delete block.byDevice;
  return next;
}

export function setBlockHidden(site: Site, id: string, hidden: boolean): Site {
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  block.hidden = hidden || undefined;
  return next;
}

/** Âncora vazia ou inválida remove o `id` do bloco. */
export function setBlockAnchor(site: Site, id: string, anchor: string): Site {
  const next = clone(site);
  const block = findBlock(next, id);
  if (!block) return site;
  const value = anchor.trim();
  block.anchor = BLOCK_ANCHOR.test(value) ? value : undefined;
  return next;
}

export function removeBlock(site: Site, id: string): Site {
  const next = clone(site);
  const at = locate(next, id);
  at?.list.splice(at.index, 1);
  return next;
}

export function moveBlock(site: Site, id: string, delta: -1 | 1): Site {
  const next = clone(site);
  const at = locate(next, id);
  if (!at) return site;
  const target = at.index + delta;
  if (target < 0 || target >= at.list.length) return site;
  const [moved] = at.list.splice(at.index, 1);
  if (moved) at.list.splice(target, 0, moved);
  return next;
}

/** O bloco contêiner que tem `id` entre os filhos (`undefined` = está direto na página, no cabeçalho ou no rodapé). */
function parentOf(site: Site, id: string): Block | undefined {
  const find = (list: Block[]): Block | undefined => {
    for (const b of list) {
      if (b.children?.some(c => c.id === id)) return b;
      const inner = b.children ? find(b.children) : undefined;
      if (inner) return inner;
    }
    return undefined;
  };
  for (const [, blocks] of allRoots(site)) {
    const found = find(blocks);
    if (found) return found;
  }
  return undefined;
}

/**
 * Setinhas da seleção: leva o bloco para depois do próximo vizinho **que aparece** (`shown`; pula os ocultos, os
 * itens soltos e os que não desenham nada — trocar com eles não mudava nada na tela). No começo ou no fim de um
 * contêiner, sai dele e fica antes ou depois do contêiner (vai para a seção vizinha). Sem para onde ir, devolve o
 * mesmo `site`.
 */
export function stepBlock(
  site: Site,
  id: string,
  dir: -1 | 1,
  shown: (block: Block) => boolean = b => !(b.hidden || b.place)
): Site {
  const at = locate(site, id);
  if (!at) return site;
  let to = at.index + dir;
  while (to >= 0 && to < at.list.length) {
    const b = at.list[to];
    if (b && shown(b)) break;
    to += dir;
  }
  if (to >= 0 && to < at.list.length) {
    const next = clone(site);
    const here = locate(next, id);
    if (!here) return site;
    const [moved] = here.list.splice(here.index, 1);
    // Subindo: entra no lugar do vizinho (ele desce). Descendo: a retirada já puxou o vizinho uma casa; `to` fica
    // logo depois dele.
    if (moved) here.list.splice(to, 0, moved);
    return next;
  }
  const parent = parentOf(site, id);
  return parent
    ? moveBlockTo(site, id, {
        id: parent.id,
        place: dir < 0 ? "before" : "after",
      })
    : site;
}

/** Cópia do bloco (e dos filhos) com ids novos. */
export function withNewIds(block: Block): Block {
  const copy = createBlock(block.type);
  return {
    ...copy,
    byDevice: block.byDevice ? structuredClone(block.byDevice) : undefined,
    children: block.children?.map(withNewIds),
    elStyles: block.elStyles ? structuredClone(block.elStyles) : undefined,
    fx: block.fx ? structuredClone(block.fx) : undefined,
    groups: block.groups ? structuredClone(block.groups) : undefined,
    hidden: block.hidden,
    links: block.links ? { ...block.links } : undefined,
    origin: block.origin,
    place: block.place ? { ...block.place } : undefined,
    posts: block.posts ? { ...block.posts } : undefined,
    postsByCategory: block.postsByCategory
      ? structuredClone(block.postsByCategory)
      : undefined,
    props: structuredClone(block.props),
    seats: block.seats ? structuredClone(block.seats) : undefined,
    style: block.style ? structuredClone(block.style) : undefined,
  };
}

export function duplicateBlock(
  site: Site,
  id: string
): { id?: string; site: Site } {
  const next = clone(site);
  const at = locate(next, id);
  const source = at?.list[at.index];
  if (!at || !source) return { site };
  const copy = withNewIds(source);
  at.list.splice(at.index + 1, 0, copy);
  return { id: copy.id, site: next };
}

/** Insere depois do bloco selecionado (se for da mesma raiz) ou no fim da raiz. */
/** Âncoras já usadas no site (em todas as páginas, posts e no cabeçalho/rodapé). */
function anchorsOf(site: Site): Set<string> {
  const out = new Set<string>();
  const walk = (blocks: Block[]) => {
    for (const b of blocks) {
      if (b.anchor) out.add(b.anchor);
      walk(b.children ?? []);
    }
  };
  for (const [, blocks] of allRoots(site)) walk(blocks);
  return out;
}

/** Bloco novo do tipo; ganha a âncora padrão dele se o site ainda não tem uma igual. */
function newBlockFor(site: Site, type: string): Block {
  const block = createBlock(type);
  const anchor = getBlockDefinition(type)?.anchor;
  if (anchor && !anchorsOf(site).has(anchor)) block.anchor = anchor;
  return block;
}

export function insertBlock(
  site: Site,
  key: RootKey,
  type: string,
  afterId?: string
): { id: string; site: Site } {
  const next = clone(site);
  const list = rootBlocks(next, key);
  const block = newBlockFor(next, type);
  if (!list) return { id: block.id, site };
  const at = afterId ? locateIn(list, afterId) : undefined;
  if (at) at.list.splice(at.index + 1, 0, block);
  else list.push(block);
  return { id: block.id, site: next };
}

/** Insere uma cópia (ids novos) de um bloco salvo, depois do `afterId` ou no fim da raiz. */
export function insertBlockCopy(
  site: Site,
  key: RootKey,
  saved: Block,
  afterId?: string
): { id: string; site: Site } {
  const next = clone(site);
  const list = rootBlocks(next, key);
  const block = withNewIds(structuredClone(saved));
  if (!list) return { id: block.id, site };
  const at = afterId ? locateIn(list, afterId) : undefined;
  if (at) at.list.splice(at.index + 1, 0, block);
  else list.push(block);
  return { id: block.id, site: next };
}

/** Onde soltar um bloco: antes/depois/dentro de outro, ou no início/fim de uma raiz. */
export type DropPlace = "after" | "before" | "inside";
export type DropTarget =
  | { id: string; place: DropPlace }
  | { end: boolean; root: RootKey };

const hasDescendant = (block: Block, id: string): boolean =>
  (block.children ?? []).some(c => c.id === id || hasDescendant(c, id));

/** Coloca `block` no destino; false se o destino não existe. */
function place(site: Site, block: Block, target: DropTarget): boolean {
  if ("root" in target) {
    const list = rootBlocks(site, target.root);
    if (!list) return false;
    if (target.end) list.push(block);
    else list.unshift(block);
    return true;
  }
  const at = locate(site, target.id);
  const host = at?.list[at.index];
  if (!(at && host)) return false;
  if (target.place === "inside") {
    // Seção com colunas: o que é posto "dentro" dela vai para a primeira coluna vazia, ou para a última.
    const cols =
      host.type === SECTION && block.type !== SECTION_COLUMN
        ? flowKids(host).filter(c => c.type === SECTION_COLUMN)
        : [];
    const into =
      cols.find(c => !flowKids(c).length) ?? cols[cols.length - 1] ?? host;
    into.children = [...(into.children ?? []), block];
  } else {
    at.list.splice(at.index + (target.place === "after" ? 1 : 0), 0, block);
  }
  return true;
}

/** Arrastar e soltar: move o bloco (com tudo dentro) para o destino. Sem mudança, devolve o mesmo `site`. */
export function moveBlockTo(site: Site, id: string, target: DropTarget): Site {
  const next = clone(site);
  const at = locate(next, id);
  const moving = at?.list[at.index];
  if (!(at && moving)) return site;
  if (
    "id" in target &&
    (target.id === id || hasDescendant(moving, target.id))
  ) {
    return site;
  }
  at.list.splice(at.index, 1);
  return place(next, moving, target) ? next : site;
}

/** Arrastar da lista "Adicionar bloco": cria o bloco direto no ponto solto. */
export function insertBlockAt(
  site: Site,
  type: string,
  target: DropTarget
): { id: string; site: Site } {
  const next = clone(site);
  const block = newBlockFor(next, type);
  return place(next, block, target)
    ? { id: block.id, site: next }
    : { id: block.id, site };
}

/** Cópia de um bloco pronto (Meus elementos, Ctrl+V) no destino, com ids novos. */
export function insertBlockCopyAt(
  site: Site,
  saved: Block,
  target: DropTarget
): { id: string; site: Site } {
  const next = clone(site);
  const block = withNewIds(structuredClone(saved));
  return place(next, block, target)
    ? { id: block.id, site: next }
    : { id: block.id, site };
}

/** Grava (ou, com endereço vazio, tira) o link próprio do item `path` do bloco (`Block.links`). */
export function setElementLink(
  site: Site,
  blockId: string,
  path: string,
  url: string
): Site {
  const next = clone(site);
  const at = locate(next, blockId);
  const block = at?.list[at.index];
  if (!block) return site;
  const safe = safeLink(url);
  const links = { ...(block.links ?? {}) };
  if (safe) links[path] = safe;
  else delete links[path];
  if (Object.keys(links).length) block.links = links;
  else delete block.links;
  return next;
}

/** Algum item do bloco tem a ordem trocada (CSS `order` gravado por arrastar ou pelas setas)? */
export function hasElementOrders(block: Block | undefined): boolean {
  const layers = Object.values(block?.byDevice ?? {}).map(l => l?.elStyles);
  return [block?.elStyles, ...layers].some(all =>
    Object.values(all ?? {}).some(st => "order" in st)
  );
}

/**
 * Volta os itens do bloco à ordem do modelo: tira o `order` de todos eles (o resto do estilo fica). Desfaz uma troca
 * que bagunçou a montagem do bloco (ex.: um botão trocado de lugar com uma coluna).
 */
export function clearElementOrders(site: Site, blockId: string): Site {
  const next = clone(site);
  const at = locate(next, blockId);
  const block = at?.list[at.index];
  if (!block) return site;
  let changed = false;
  /** Tira o `order` de todos os itens de um conjunto de estilos; devolve o que sobrou (ou `undefined`). */
  const strip = (all: Block["elStyles"]) => {
    if (!all) return all;
    const out = { ...all };
    for (const [path, st] of Object.entries(out)) {
      if (!("order" in st)) continue;
      const { order: _order, ...rest } = st;
      changed = true;
      if (Object.keys(rest).length) out[path] = rest;
      else delete out[path];
    }
    return Object.keys(out).length ? out : undefined;
  };
  block.elStyles = strip(block.elStyles);
  if (!block.elStyles) delete block.elStyles;
  // A ordem trocada só num aparelho também volta.
  if (block.byDevice) {
    for (const d of ["desktop", "tablet", "mobile"] as const) {
      const layer = block.byDevice[d];
      if (!layer?.elStyles) continue;
      const el = strip(layer.elStyles);
      if (el) block.byDevice[d] = { ...layer, elStyles: el };
      else if (layer.style) block.byDevice[d] = { style: layer.style };
      else delete block.byDevice[d];
    }
    if (!Object.keys(block.byDevice).length) delete block.byDevice;
  }
  if (!changed) return site;
  return next;
}

/**
 * Grava a ordem dos irmãos (CSS `order`) e, se preciso, o `display:flex` do pai para a ordem valer.
 * `parentPath` vazio = o próprio bloco.
 */
export function setElementOrders(
  site: Site,
  blockId: string,
  orders: {
    order: number;
    path: string;
    /** Estilo junto da ordem (ex.: a largura de antes, quando o pai vira coluna flex). */
    patch?: Record<string, string | number | undefined>;
  }[],
  parent?: { patch: Record<string, string | number | undefined>; path: string }
): Site {
  let next = site;
  for (const { order, patch, path } of orders)
    next = updateElementStyle(next, blockId, path, { ...patch, order });
  if (parent) {
    next = parent.path
      ? updateElementStyle(next, blockId, parent.path, parent.patch)
      : updateBlockStyle(next, blockId, parent.patch);
  }
  return next;
}
