import type { Block, Site } from "./index.js";

/**
 * Quem **coloca** espaços de anúncio nas páginas (o anúncio em si — imagem, link, forma — é do modal Anúncios e continua
 * com quem edita o site):
 * - `master`: o admin master (Lucas). Só ele vê "Anúncios" na aba Elementos e põe espaços novos;
 * - `user`: todos os outros. Usam os espaços que já existem, mas nenhum espaço novo entra por eles;
 * - `legacy`: o site segue a regra antiga (ligar os anúncios cria uma faixa no topo de cada página).
 */
export type AdPlacing = "legacy" | "master" | "user";

/** Espaço que só o master coloca (`blocks/ad-space.tsx`). */
export const AD_SPACE = "adSpace";

export const isAdBlock = (type: string | undefined) =>
  type === "adSlot" || type === AD_SPACE;

/** Bloco que existe só para mostrar anúncio (com a faixa do cabeçalho do Holofote): quem não é o master não o adiciona. */
export const isAdPlaceBlock = (type: string | undefined) =>
  isAdBlock(type) || type === "hfAdStrip";

/** Espaços que saíram do site, por id: desfazer a exclusão depois de salvar traz o espaço de volta. */
const GONE_KEY = "adsGone";
const GONE_MAX = 200;

const listsOf = (site: Site): (Block[] | undefined)[] => [
  site.header,
  site.footer,
  site.postLayout,
  site.categoryLayout,
  ...site.pages.map(p => p.blocks),
  ...site.posts.map(p => p.blocks),
];

function collect(list: Block[] | undefined, into: Map<string, Block>) {
  for (const b of list ?? []) {
    if (isAdPlaceBlock(b.type)) into.set(b.id, b);
    collect(b.children, into);
  }
}

/** Os blocos de anúncio do site, por id. */
export function adBlocksOf(site: Site): Map<string, Block> {
  const out = new Map<string, Block>();
  for (const list of listsOf(site)) collect(list, out);
  return out;
}

/** A lista sem os blocos recusados; a mesma referência quando nada muda. */
function filterList(list: Block[], fix: (b: Block) => Block | null): Block[] {
  let changed = false;
  const out: Block[] = [];
  for (const b of list) {
    const kept = isAdPlaceBlock(b.type) ? fix(b) : b;
    if (!kept) {
      changed = true;
      continue;
    }
    const children = kept.children && filterList(kept.children, fix);
    const next = children === kept.children ? kept : { ...kept, children };
    if (next !== b) changed = true;
    out.push(next);
  }
  return changed ? out : list;
}

function mapLists(site: Site, fix: (b: Block) => Block | null): Site {
  const f = <T extends Block[] | undefined>(list: T): T =>
    (list ? filterList(list, fix) : list) as T;
  const over = <T extends { blocks?: Block[] }>(items: T[]): T[] => {
    let changed = false;
    const out = items.map(item => {
      const blocks = f(item.blocks);
      if (blocks === item.blocks) return item;
      changed = true;
      return { ...item, blocks };
    });
    return changed ? out : items;
  };
  const next = {
    categoryLayout: f(site.categoryLayout),
    footer: f(site.footer),
    header: f(site.header),
    pages: over(site.pages),
    postLayout: f(site.postLayout),
    posts: over(site.posts),
  };
  return (Object.keys(next) as (keyof typeof next)[]).every(
    k => next[k] === site[k]
  )
    ? site
    : { ...site, ...next };
}

/**
 * `next` como quem não é o master pode deixar: só os espaços que já existiam em `before` (ou em `also`), com a
 * configuração que o master deu a eles. `dropped` = os espaços novos recusados.
 */
export function guardAdSpaces(
  before: Site,
  next: Site,
  also: Iterable<string> = []
): { dropped: string[]; site: Site } {
  const had = adBlocksOf(before);
  const allowed = new Set([...had.keys(), ...also]);
  const dropped: string[] = [];
  const site = mapLists(next, b => {
    if (!allowed.has(b.id)) {
      dropped.push(b.id);
      return null;
    }
    const was = had.get(b.id);
    return b.type === AD_SPACE &&
      was?.type === AD_SPACE &&
      was.props !== b.props
      ? { ...b, props: was.props }
      : b;
  });
  return { dropped, site };
}

/**
 * O mesmo, no servidor: `stored` é o site gravado. Guarda também (em `theme.adsGone`) os ids dos espaços excluídos,
 * para o desfazer de uma exclusão já salva não ser recusado como se fosse um espaço novo.
 */
export function keepAdSpaces(
  stored: Site,
  next: Site,
  also: Iterable<string> = []
): { dropped: string[]; site: Site } {
  const gone = (stored.theme[GONE_KEY] ?? "").split(",").filter(Boolean);
  const res = guardAdSpaces(stored, next, [...gone, ...also]);
  const now = adBlocksOf(res.site);
  const out = [...new Set([...gone, ...adBlocksOf(stored).keys()])]
    .filter(id => !now.has(id))
    .slice(-GONE_MAX)
    .join();
  if (out === (res.site.theme[GONE_KEY] ?? "")) return res;
  const { [GONE_KEY]: _, ...theme } = res.site.theme;
  return {
    dropped: res.dropped,
    site: {
      ...res.site,
      theme: out ? { ...theme, [GONE_KEY]: out } : theme,
    },
  };
}
