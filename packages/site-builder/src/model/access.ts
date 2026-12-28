import { getBlockDefinition } from "../blocks/registry.js";
import type { FieldDef } from "../blocks/types.js";
import { isAdBlock } from "./ad-access.js";
import type { Block, Page, Post, Site } from "./index.js";

/**
 * Níveis de acesso dos usuários de uma conta (subcontas do Criador de Sites): **Administrador** (tudo, inclusive
 * gerenciar os outros usuários), **Editor** (só as funções marcadas) e **Visualizador** (abre o editor e vê, sem salvar).
 *
 * A regra vale para qualquer template porque não olha botão por botão: `restrictSite` compara o site salvo com o que
 * veio do editor e só deixa passar a parte de cada função liberada (o texto de um bloco é "Textos e imagens"; a cor
 * dele, "Cores"; mover o bloco, "Blocos"…). O servidor grava o resultado (o navegador nunca é a barreira) e o editor
 * usa o mesmo cálculo para recusar na hora o que a pessoa não pode mudar (`deniedPermissions`).
 */

export const SITE_PERMISSIONS = [
  {
    desc: "Criar, editar e excluir posts (título, capa, texto, categoria).",
    key: "posts",
    label: "Posts",
  },
  {
    desc: "Textos, imagens, vídeos e links dos blocos das páginas, do cabeçalho e do rodapé.",
    key: "content",
    label: "Textos, imagens e links",
  },
  {
    desc: "Cores de botões, textos, fundos e bordas (inclusive degradê), as cores de cada página e as do site inteiro.",
    key: "colors",
    label: "Cores",
  },
  {
    desc: "Fontes, tamanhos, espaçamentos, arredondamento, sombras, efeitos e posição dos itens.",
    key: "style",
    label: "Estilo e efeitos",
  },
  {
    desc: "Adicionar, excluir, mover, duplicar e ocultar blocos e itens (inclusive os da aba Elementos).",
    key: "layout",
    label: "Blocos e elementos",
  },
  {
    desc: "Criar, renomear e excluir páginas, o endereço delas e o nome do site.",
    key: "pages",
    label: "Páginas",
  },
  { desc: "Itens do menu e submenus.", key: "menu", label: "Menu" },
  {
    desc: "Criar, renomear e excluir categorias.",
    key: "categories",
    label: "Categorias",
  },
  {
    desc: "Fontes do site e as opções e cores do modelo (painel do tema).",
    key: "theme",
    label: "Tema do site",
  },
  {
    desc: "Ligar os anúncios, imagens, vídeos, links e regras de cada espaço de anúncio.",
    key: "ads",
    label: "Anúncios",
  },
  {
    desc: "Atualizar o site no ar (no endereço que a conta principal já escolheu).",
    key: "publish",
    label: "Publicar",
  },
  { desc: "Usar a Atlas IA no editor.", key: "ai", label: "Atlas IA" },
  {
    desc: "Criar, editar e remover outros usuários da conta, sem dar a eles mais acesso do que tem.",
    key: "team",
    label: "Usuários e acessos",
  },
] as const;

export type SitePermission = (typeof SITE_PERMISSIONS)[number]["key"];

export const ALL_PERMISSIONS: readonly SitePermission[] = SITE_PERMISSIONS.map(
  p => p.key
);

export const ACCESS_ROLES = [
  {
    desc: "Faz tudo nos sites liberados e gerencia os outros usuários (sem passar do próprio acesso).",
    key: "admin",
    label: "Administrador",
  },
  {
    desc: "Só as funções marcadas abaixo.",
    key: "editor",
    label: "Editor",
  },
  {
    desc: "Abre o editor e vê os sites liberados, sem alterar nada.",
    key: "viewer",
    label: "Visualizador",
  },
] as const;

export type AccessRole = (typeof ACCESS_ROLES)[number]["key"];

export const isAccessRole = (v: unknown): v is AccessRole =>
  v === "admin" || v === "editor" || v === "viewer";

export const isSitePermission = (v: unknown): v is SitePermission =>
  typeof v === "string" && (ALL_PERMISSIONS as readonly string[]).includes(v);

/** As funções que o nível dá: Administrador = todas; Visualizador = nenhuma; Editor = as marcadas (válidas). */
export function permissionsOf(
  role: AccessRole,
  permissions: readonly string[] = []
): SitePermission[] {
  if (role === "admin") return [...ALL_PERMISSIONS];
  if (role === "viewer") return [];
  return ALL_PERMISSIONS.filter(p => permissions.includes(p));
}

/** Subconta de antes dos níveis de acesso ("só posts"): cria, edita e publica posts. */
export const LEGACY_POSTS_PERMISSIONS: SitePermission[] = ["posts", "publish"];

/** O acesso é o antigo "só posts" (o editor usa a tela própria dos posts)? */
export const isPostsOnly = (perms: readonly SitePermission[]) =>
  perms.includes("posts") && perms.every(p => p === "posts" || p === "publish");

/** Funções que mexem no site (sem Publicar, IA e Usuários, que são ações e não partes do site). */
const SITE_PARTS: readonly SitePermission[] = [
  "posts",
  "content",
  "colors",
  "style",
  "layout",
  "pages",
  "menu",
  "categories",
  "theme",
  "ads",
];

/** Pode salvar alguma coisa no site? (Visualizador e quem só publica: não.) */
export const canEditSite = (perms: readonly SitePermission[]) =>
  perms.some(p => SITE_PARTS.includes(p));

/** Tem todas as partes do site (o editor funciona como o do dono, sem nada recusado)? */
export const editsEverything = (perms: readonly SitePermission[]) =>
  SITE_PARTS.every(p => perms.includes(p));

// --- classificação ---------------------------------------------------------------------------------------------------

/** Chaves de estilo que são cor (texto, fundo, borda e as de "ao passar o mouse"). */
const COLOR_STYLE_KEYS = new Set([
  "background",
  "borderColor",
  "color",
  "hoverBackground",
  "hoverBorderColor",
  "hoverColor",
]);

const COLOR_VALUE =
  /^\s*(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|[a-z-]*gradient\(|transparent\s*$|var\(--sb-)/i;

const isColorValue = (v: unknown) =>
  typeof v === "string" && COLOR_VALUE.test(v);

/** Chaves do tema que são dos anúncios. */
const isAdThemeKey = (k: string) =>
  /^ads/i.test(k) || k === "adManager" || k === "postAds";

/** Chaves do tema que só a conta principal muda (manutenção do site: ação própria, no topo do editor). */
const isOwnerThemeKey = (k: string) => /^maintenance/i.test(k);

/** Parte do tema: anúncio, cor (pelo valor, salvo ou novo) ou o resto do tema (fontes e opções). */
function themeKeyPermission(
  key: string,
  a: unknown,
  b: unknown
): SitePermission | null {
  if (isOwnerThemeKey(key)) return null;
  if (isAdThemeKey(key)) return "ads";
  if (key === "allBg" || key === "allText") return "colors";
  if (isColorValue(a) || isColorValue(b)) return "colors";
  return "theme";
}

const colorPropsCache = new Map<string, Set<string>>();

/** Props do bloco editadas como cor (campos `color`, inclusive os de dentro de um "modal"). */
function colorProps(type: string): Set<string> {
  const hit = colorPropsCache.get(type);
  if (hit) return hit;
  const out = new Set<string>();
  const walk = (fields: FieldDef[] | undefined) => {
    for (const f of fields ?? []) {
      if (f.kind === "color") out.add(f.key);
      if (f.kind === "modal") walk(f.itemFields);
    }
  };
  walk(getBlockDefinition(type)?.fields);
  colorPropsCache.set(type, out);
  return out;
}

/** Função que libera uma prop do bloco: cor (campo de cor) → Cores; anúncio → Anúncios; o resto → Textos. */
function propPermission(
  type: string,
  key: string,
  a: unknown,
  b: unknown
): SitePermission {
  if (isAdBlock(type)) return "ads";
  if (colorProps(type).has(key)) return "colors";
  // Prop de cor sem campo (ex.: guardada pela barra flutuante): pelo valor.
  if (
    /color$|^bg$|background/i.test(key) &&
    (isColorValue(a) || isColorValue(b))
  )
    return "colors";
  return "content";
}

/** Esconder um item (o "Excluir" de um item) e mudar a ordem dele (setinhas) são de "Blocos e elementos". */
const LAYOUT_STYLE_KEYS = new Set(["display", "order"]);

const styleKeyPermission = (k: string): SitePermission =>
  COLOR_STYLE_KEYS.has(k)
    ? "colors"
    : LAYOUT_STYLE_KEYS.has(k)
      ? "layout"
      : "style";

// --- mesclagem -------------------------------------------------------------------------------------------------------

type Rec = Record<string, unknown>;

/** Igualdade profunda com atalho por referência (o editor muda o site sem copiar o que não mexeu). */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => sameValue(x, bb[i]));
  }
  const ka = Object.keys(a).filter(k => (a as Rec)[k] !== undefined);
  const kb = Object.keys(b).filter(k => (b as Rec)[k] !== undefined);
  return (
    ka.length === kb.length &&
    ka.every(k => sameValue((a as Rec)[k], (b as Rec)[k]))
  );
}

/**
 * Chave a chave: a do `incoming` quando a função dela está liberada, senão a do `stored` (chave apagada vale como
 * mudança). Sem nenhuma mudança negada, devolve o próprio `incoming` (mantém a referência).
 */
function mergeKeys<T extends Rec | undefined>(
  stored: T,
  incoming: T,
  allowed: (key: string, a: unknown, b: unknown) => boolean
): T {
  if (stored === incoming) return incoming;
  const s = (stored ?? {}) as Rec;
  const i = (incoming ?? {}) as Rec;
  let denied = false;
  const out: Rec = {};
  for (const k of new Set([...Object.keys(s), ...Object.keys(i)])) {
    if (sameValue(s[k], i[k]) || allowed(k, s[k], i[k])) {
      if (i[k] !== undefined) out[k] = i[k];
    } else {
      denied = true;
      if (s[k] !== undefined) out[k] = s[k];
    }
  }
  if (!denied) return incoming;
  // Nada sobrou de um lado que não existia: continua não existindo.
  if (
    Object.keys(out).length === 0 &&
    (stored === undefined || incoming === undefined)
  )
    return stored === undefined ? stored : incoming;
  return out as T;
}

interface Ctx {
  has: (p: SitePermission) => boolean;
  /** Todos os blocos do site salvo e do que veio, por id (um bloco pode mudar de lugar na árvore). */
  iIdx: Map<string, Block>;
  sIdx: Map<string, Block>;
}

/** Todos os blocos da árvore, por id (para achar no que veio um bloco que mudou de lugar). */
function indexBlocks(
  blocks: Block[] | undefined,
  into = new Map<string, Block>()
) {
  for (const b of blocks ?? []) {
    into.set(b.id, b);
    indexBlocks(b.children, into);
  }
  return into;
}

/** Estilos por item: em cada caminho, a parte de cor (Cores) e a de estilo (Estilo e efeitos) separadas. */
function mergeElStyles(
  stored: Block["elStyles"],
  incoming: Block["elStyles"],
  ctx: Ctx
): Block["elStyles"] {
  if (stored === incoming) return incoming;
  const s = stored ?? {};
  const i = incoming ?? {};
  const out: NonNullable<Block["elStyles"]> = {};
  for (const path of new Set([...Object.keys(s), ...Object.keys(i)])) {
    const v = mergeKeys(s[path], i[path], k => ctx.has(styleKeyPermission(k)));
    if (v && Object.keys(v).length) out[path] = v;
  }
  if (sameValue(out, incoming ?? {})) return incoming;
  return Object.keys(out).length ? out : undefined;
}

/** Ajustes por aparelho: em cada aparelho, as mesmas regras do estilo do bloco e dos itens. */
function mergeByDevice(
  stored: Block["byDevice"],
  incoming: Block["byDevice"],
  ctx: Ctx
): Block["byDevice"] {
  if (stored === incoming) return incoming;
  const out: NonNullable<Block["byDevice"]> = {};
  for (const d of ["desktop", "tablet", "mobile"] as const) {
    const s = stored?.[d];
    const i = incoming?.[d];
    const style = mergeKeys(s?.style, i?.style, k =>
      ctx.has(styleKeyPermission(k))
    );
    const elStyles = mergeElStyles(s?.elStyles, i?.elStyles, ctx);
    const layer = {
      ...(style && Object.keys(style).length ? { style } : {}),
      ...(elStyles ? { elStyles } : {}),
    };
    if (Object.keys(layer).length) out[d] = layer;
  }
  if (sameValue(out, incoming ?? {})) return incoming;
  return Object.keys(out).length ? out : undefined;
}

/** Um bloco que existe nos dois lados: cada parte dele pela função que a libera. */
function mergeBlock(sb: Block, ib: Block, ctx: Ctx): Block {
  if (sb === ib) return ib;
  const layout = ctx.has("layout");
  const type = layout ? ib.type : sb.type;
  const props = mergeKeys(sb.props, ib.props, (k, a, b) =>
    ctx.has(propPermission(type, k, a, b))
  );
  const style = mergeKeys(sb.style, ib.style, k =>
    ctx.has(styleKeyPermission(k))
  );
  const elStyles = mergeElStyles(sb.elStyles, ib.elStyles, ctx);
  const byDevice = mergeByDevice(sb.byDevice, ib.byDevice, ctx);
  const pick = <K extends keyof Block>(k: K, p: SitePermission): Block[K] =>
    sameValue(sb[k], ib[k]) || ctx.has(p) ? ib[k] : sb[k];
  const children =
    sb.children === undefined && ib.children === undefined
      ? undefined
      : mergeBlocks(sb.children ?? [], ib.children ?? [], ctx);
  const out: Block = {
    ...ib,
    anchor: pick("anchor", "content"),
    byDevice,
    children,
    elStyles,
    fx: pick("fx", "style"),
    groups: pick("groups", "style"),
    hidden: pick("hidden", "layout"),
    links: pick("links", "content"),
    origin: pick("origin", "layout"),
    place: pick("place", "style"),
    posts: pick("posts", "content"),
    props,
    seats: pick("seats", "style"),
    style,
    type,
  };
  for (const k of Object.keys(out) as (keyof Block)[])
    if (out[k] === undefined) delete out[k];
  return sameValue(out, ib) ? ib : out;
}

/**
 * Lista de blocos (página, cabeçalho, rodapé, layout dos posts…). Com "Blocos" liberado vale a ordem e a lista que
 * vieram (bloco novo entra inteiro); sem, a lista salva, com as partes liberadas de cada bloco.
 */
function mergeBlocks(stored: Block[], incoming: Block[], ctx: Ctx): Block[] {
  if (stored === incoming) return incoming;
  if (ctx.has("layout")) {
    // Bloco que já existia (mesmo vindo de outro lugar da árvore) continua com as partes dele conferidas.
    const out = incoming.map(ib => {
      const sb = ctx.sIdx.get(ib.id);
      return sb ? mergeBlock(sb, ib, ctx) : ib;
    });
    return out.every((b, i) => b === incoming[i]) ? incoming : out;
  }
  const out = stored.map(sb => {
    const ib = ctx.iIdx.get(sb.id);
    return ib ? mergeBlock(sb, ib, ctx) : sb;
  });
  return out.length === incoming.length &&
    out.every((b, i) => b === incoming[i])
    ? incoming
    : out;
}

function mergePage(sp: Page, ip: Page, ctx: Ctx): Page {
  if (sp === ip) return ip;
  const meta = ctx.has("pages");
  const out: Page = {
    ...(meta ? ip : sp),
    blocks: mergeBlocks(sp.blocks, ip.blocks, ctx),
    colors:
      sameValue(sp.colors, ip.colors) || ctx.has("colors")
        ? ip.colors
        : sp.colors,
  };
  if (out.colors === undefined) delete out.colors;
  return sameValue(out, ip) ? ip : out;
}

function mergePages(stored: Page[], incoming: Page[], ctx: Ctx): Page[] {
  if (stored === incoming) return incoming;
  const byId = new Map(stored.map(p => [p.id, p]));
  const inById = new Map(incoming.map(p => [p.id, p]));
  const out = ctx.has("pages")
    ? incoming.map(ip => {
        const sp = byId.get(ip.id);
        return sp ? mergePage(sp, ip, ctx) : ip;
      })
    : stored.map(sp => {
        const ip = inById.get(sp.id);
        return ip ? mergePage(sp, ip, ctx) : sp;
      });
  return out.length === incoming.length &&
    out.every((p, i) => p === incoming[i])
    ? incoming
    : out;
}

/** Posts: com "Posts" vale a lista que veio (menos os anúncios de cada post, sem "Anúncios"); sem, a salva. */
function mergePostList(
  stored: Post[],
  incoming: Post[],
  ctx: Ctx,
  cats: Set<string>
): Post[] {
  if (stored === incoming) return incoming;
  const byId = new Map(stored.map(p => [p.id, p]));
  // Sem "Categorias", post não aponta para categoria que não existe no site salvo (não cria nem renomeia categoria).
  const fixCat = (p: Post): Post =>
    !ctx.has("categories") && p.categoryId && !cats.has(p.categoryId)
      ? { ...p, categoryId: null }
      : p;
  const withAds = (base: Post, from: Post | undefined): Post => {
    const ads = from?.ads;
    if (sameValue(base.ads, ads)) return base;
    const out = { ...base, ads };
    if (ads === undefined) delete out.ads;
    return out;
  };
  let out: Post[];
  if (ctx.has("posts")) {
    out = incoming.map(ip => {
      const sp = byId.get(ip.id);
      const p = ctx.has("ads") ? ip : withAds(ip, sp);
      return fixCat(p);
    });
  } else {
    const inById = new Map(incoming.map(p => [p.id, p]));
    out = stored.map(sp =>
      ctx.has("ads") && inById.has(sp.id) ? withAds(sp, inById.get(sp.id)) : sp
    );
  }
  return out.length === incoming.length &&
    out.every((p, i) => sameValue(p, incoming[i]))
    ? incoming
    : out;
}

/**
 * O site que pode ser gravado: o salvo (`stored`) com as mudanças do `incoming` que as funções liberadas permitem.
 * Com tudo liberado devolve o próprio `incoming`. Vale para qualquer template (não depende de bloco nem de botão).
 */
export function restrictSite(
  stored: Site,
  incoming: Site,
  perms: readonly SitePermission[]
): Site {
  if (stored === incoming) return incoming;
  const set = new Set(perms);
  const lists = (site: Site) => [
    ...site.pages.map(p => p.blocks),
    site.header,
    site.footer,
    site.postLayout,
    site.categoryLayout,
  ];
  const sIdx = new Map<string, Block>();
  const iIdx = new Map<string, Block>();
  for (const l of lists(stored)) indexBlocks(l, sIdx);
  for (const l of lists(incoming)) indexBlocks(l, iIdx);
  const ctx: Ctx = { has: p => set.has(p), iIdx, sIdx };
  const categories =
    ctx.has("categories") || sameValue(stored.categories, incoming.categories)
      ? incoming.categories
      : stored.categories;
  const cats = new Set(categories.map(c => c.id));
  const out: Site = {
    ...incoming,
    categories,
    categoryLayout: mergeBlocks(
      stored.categoryLayout,
      incoming.categoryLayout,
      ctx
    ),
    footer: mergeBlocks(stored.footer, incoming.footer, ctx),
    header: mergeBlocks(stored.header, incoming.header, ctx),
    menu:
      ctx.has("menu") || sameValue(stored.menu, incoming.menu)
        ? incoming.menu
        : stored.menu,
    name: ctx.has("pages") ? incoming.name : stored.name,
    pages: mergePages(stored.pages, incoming.pages, ctx),
    postLayout: mergeBlocks(stored.postLayout, incoming.postLayout, ctx),
    posts: mergePostList(stored.posts, incoming.posts, ctx, cats),
    theme: mergeKeys(stored.theme, incoming.theme, (k, a, b) => {
      const p = themeKeyPermission(k, a, b);
      return p !== null && ctx.has(p);
    }),
  };
  // Chaves que o Site não conhece (de versões futuras): ficam como estão salvas.
  for (const k of Object.keys(incoming) as (keyof Site)[])
    if (!(k in SITE_SHAPE))
      (out as unknown as Rec)[k] = (stored as unknown as Rec)[k];
  return sameValue(out, incoming) ? incoming : out;
}

const SITE_SHAPE: Record<keyof Site, true> = {
  categories: true,
  categoryLayout: true,
  footer: true,
  header: true,
  menu: true,
  name: true,
  pages: true,
  postLayout: true,
  posts: true,
  theme: true,
};

/**
 * As funções que faltam para a mudança de `prev` para `next` passar inteira (vazio = pode). Para a mensagem do editor
 * ("Seu acesso não permite mudar Cores").
 */
export function deniedPermissions(
  prev: Site,
  next: Site,
  perms: readonly SitePermission[]
): SitePermission[] {
  if (restrictSite(prev, next, perms) === next) return [];
  const missing = SITE_PARTS.filter(p => !perms.includes(p));
  const needed = missing.filter(
    p =>
      restrictSite(
        prev,
        next,
        ALL_PERMISSIONS.filter(x => x !== p)
      ) !== next
  );
  // Mudança que nenhuma função sozinha libera (ex.: manutenção, chave nova): sem nome.
  return needed.length ? needed : missing.length ? missing.slice(0, 1) : [];
}

export const permissionLabel = (p: SitePermission) =>
  SITE_PERMISSIONS.find(x => x.key === p)?.label ?? p;

/**
 * Regra de concessão: ninguém dá mais do que tem. Administrador só por quem é Administrador; funções que quem concede
 * não tem são tiradas. Devolve o nível e as funções que valem.
 */
export function clampGrant(
  granter: {
    permissions: readonly SitePermission[];
    role: AccessRole | "owner";
  },
  role: AccessRole,
  permissions: readonly string[]
): { permissions: SitePermission[]; role: AccessRole } | { error: string } {
  if (granter.role === "owner") {
    return {
      permissions:
        role === "editor" ? permissionsOf("editor", permissions) : [],
      role,
    };
  }
  if (role === "admin" && granter.role !== "admin")
    return { error: "Só um Administrador pode criar outro Administrador." };
  const wanted = role === "editor" ? permissionsOf("editor", permissions) : [];
  const over = wanted.filter(p => !granter.permissions.includes(p));
  if (over.length)
    return {
      error: `Você não pode dar acesso que não tem: ${over.map(permissionLabel).join(", ")}.`,
    };
  return { permissions: wanted, role };
}
