import type { Block, Site } from "./index.js";

/**
 * Regra dos espaços de anúncio de um site (o anúncio em si — imagem, link, forma — é do modal Anúncios):
 * - `all`: quem edita vê "Anúncios" na aba Elementos e põe espaços onde quiser;
 * - `legacy`: o site segue a regra antiga (ligar os anúncios cria uma faixa no topo de cada página).
 */
export type AdPlacing = "all" | "legacy";

/** Espaço colocado pela aba Elementos (`blocks/ad-space.tsx`). */
export const AD_SPACE = "adSpace";

export const isAdBlock = (type: string | undefined) =>
  type === "adSlot" || type === AD_SPACE;

/** Bloco que existe só para mostrar anúncio (com a faixa do cabeçalho do Holofote): entra por Elementos → Anúncios, não pela lista das Camadas. */
export const isAdPlaceBlock = (type: string | undefined) =>
  isAdBlock(type) || type === "hfAdStrip";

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
