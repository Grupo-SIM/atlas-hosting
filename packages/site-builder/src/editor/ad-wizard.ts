import {
  AD_PLACE_CATEGORIES,
  AD_PLACE_POSTS,
  type AdFrame,
  type AdItem,
  type AdKey,
  type AdSize,
  type AdSpec,
  adPlaces,
  adSpec,
  globalAds,
  type PostAdKey,
  postAdMedia,
  sideAdCount,
  withAdConfig,
} from "../blocks/ads.js";
import { categoryPath } from "../blocks/helpers.js";
import type { Block, Site } from "../model/index.js";
import { allRoots, updateBlockProps } from "./tree.js";

/**
 * Assistente "Criar anúncio" (modal Anúncios): formato → imagem e link → páginas → prévia em cada página → vira o
 * "Anúncio N". Por baixo são as mesmas listas de mídias de cada posição (`theme.adsConfig`): cada anúncio criado é
 * uma mídia com `name`, link e páginas, e as mídias de uma posição passam uma depois da outra sozinhas.
 */

export type AdPosition = AdKey | PostAdKey;

export interface AdPositionInfo {
  key: AdPosition;
  /** Nome curto para quem edita: Topo, Lateral direita 1º, Dentro do post… */
  name: string;
  /** Onde fica, em uma frase. */
  where: string;
  /** Formato da mídia (posições do mesmo formato podem trocar entre si na prévia). */
  size: AdSize;
  /** `pages`: escolhe as páginas; `posts`: aparece dentro dos posts (sem escolha de página). */
  scope: "pages" | "posts";
}

export const AD_POSITIONS: AdPositionInfo[] = [
  {
    key: "banner",
    name: "Topo",
    scope: "pages",
    size: "banner",
    where: "Faixa larga no alto da página, logo abaixo do cabeçalho.",
  },
  {
    key: "side",
    name: "Lateral direita · 1º",
    scope: "pages",
    size: "side",
    where:
      "Coluna da direita, o primeiro de cima. No celular vai para depois do conteúdo.",
  },
  {
    key: "side2",
    name: "Lateral direita · 2º",
    scope: "pages",
    size: "side",
    where: "Coluna da direita, o segundo.",
  },
  {
    key: "side3",
    name: "Lateral direita · 3º",
    scope: "pages",
    size: "side",
    where: "Coluna da direita, o terceiro.",
  },
  {
    key: "postInline",
    name: "Dentro do post · meio do texto",
    scope: "posts",
    size: "banner",
    where: "Faixa no meio do texto de cada post.",
  },
  {
    key: "postSide",
    name: "Dentro do post · ao lado do 1º parágrafo",
    scope: "posts",
    size: "square",
    where: "Quadrado ao lado do primeiro parágrafo dos posts.",
  },
];

export const positionInfo = (key: AdPosition): AdPositionInfo =>
  AD_POSITIONS.find(p => p.key === key) ?? (AD_POSITIONS[0] as AdPositionInfo);

/** Posições que existem neste site (a lateral mostra só a quantidade escolhida: 1, 2 ou 3). */
export function availablePositions(site: Site): AdPositionInfo[] {
  const side = sideAdCount(site.theme, 1);
  return AD_POSITIONS.filter(
    p => !(p.key === "side2" && side < 2) && !(p.key === "side3" && side < 3)
  );
}

/** Tamanho ideal da mídia na posição. */
export function positionSpec(site: Site, key: AdPosition): AdSpec {
  return adSpec(positionInfo(key).size, site.theme, sideAdCount(site.theme, 1));
}

/** Mídias de uma posição, como estão guardadas. */
function itemsOf(site: Site, key: AdPosition): AdItem[] {
  if (key === "postInline" || key === "postSide")
    return postAdMedia(site.theme)[key].items;
  return globalAds(site.theme)[key].items;
}

/** Um anúncio da lista: o nome e as mídias dele em cada posição. */
export interface AdEntry {
  name: string;
  parts: { index: number; item: AdItem; key: AdPosition }[];
}

const NUMBER = /^Anúncio (\d+)$/;

/**
 * Anúncios do site, para a lista do modal: as mídias com o mesmo nome formam um anúncio (o assistente grava uma
 * por posição); mídia antiga, sem nome, vira um anúncio próprio, com o nome da posição.
 */
export function listAds(site: Site): AdEntry[] {
  const out: AdEntry[] = [];
  for (const p of AD_POSITIONS) {
    itemsOf(site, p.key).forEach((item, index) => {
      if (!item.src.trim()) return;
      const name = item.name?.trim();
      const found = name ? out.find(e => e.name === name) : undefined;
      if (found) found.parts.push({ index, item, key: p.key });
      else
        out.push({
          name: name || `Sem nome · ${p.name}`,
          parts: [{ index, item, key: p.key }],
        });
    });
  }
  const num = (e: AdEntry) => Number(NUMBER.exec(e.name)?.[1] ?? 1e9);
  return out.sort((a, b) => num(a) - num(b));
}

/** Nome do próximo anúncio: "Anúncio N", um a mais que o maior número já usado. */
export function nextAdName(site: Site): string {
  const max = listAds(site).reduce(
    (m, e) => Math.max(m, Number(NUMBER.exec(e.name)?.[1] ?? 0)),
    0
  );
  return `Anúncio ${max + 1}`;
}

/** O que o assistente grava. `assign`: lugar (`page:<id>`, `posts`, `categories`) → posição naquele lugar. */
export interface WizardAd {
  /** Todas as páginas (também as criadas depois) com a posição principal: nenhuma troca na prévia. */
  all: boolean;
  assign: Record<string, AdPosition>;
  frame?: AdFrame;
  link: string;
  /** Banner próprio de algumas páginas (lugar → imagem); as outras usam `src`. */
  media?: Record<string, { frame?: AdFrame; src: string }>;
  name: string;
  position: AdPosition;
  src: string;
}

/**
 * Grava o anúncio: tira as mídias antigas com o mesmo nome (editando) e põe uma mídia em cada posição usada, com as
 * páginas dela. Dentro do post não tem escolha de página. Devolve o `theme.adsConfig` novo.
 */
export function saveWizardAd(site: Site, ad: WizardAd): string {
  let theme = { ...site.theme };
  for (const p of AD_POSITIONS) {
    const items = itemsOf({ ...site, theme } as Site, p.key);
    const kept = items.filter(i => (i.name?.trim() || "") !== ad.name);
    if (kept.length !== items.length)
      theme = {
        ...theme,
        adsConfig: withAdConfig(theme, p.key, { items: kept }),
      };
  }
  const mediaOf = (frame: AdFrame | undefined, src: string) => ({
    ...(frame ? { frame } : {}),
    link: ad.link.trim(),
    name: ad.name,
    src: src.trim(),
  });
  const base = mediaOf(ad.frame, ad.src);
  const add = (
    key: AdPosition,
    pages: string[],
    media: ReturnType<typeof mediaOf> = base
  ) => {
    const items = itemsOf({ ...site, theme } as Site, key);
    theme = {
      ...theme,
      adsConfig: withAdConfig(theme, key, {
        items: [...items, { ...media, pages }],
      }),
    };
  };
  if (positionInfo(ad.position).scope === "posts") {
    add(ad.position, []);
    return theme.adsConfig ?? "{}";
  }
  // Uma mídia para cada posição + banner: as páginas com a mesma posição e o mesmo banner ficam juntas.
  const own = (place: string) => {
    const m = ad.media?.[place];
    return m?.src.trim() ? m : null;
  };
  const groups = new Map<
    string,
    { key: AdPosition; media: ReturnType<typeof mediaOf>; places: string[] }
  >();
  for (const [place, key] of Object.entries(ad.assign)) {
    const m = own(place);
    const media = m ? mediaOf(m.frame, m.src) : base;
    const id = `${key}\n${media.src}\n${JSON.stringify(media.frame ?? null)}`;
    const g = groups.get(id) ?? { key, media, places: [] };
    g.places.push(place);
    groups.set(id, g);
  }
  // Todas as páginas, sem troca de posição nem de banner: lista vazia (vale também para as páginas criadas depois).
  const single =
    groups.size === 1 && [...groups.values()][0]?.key === ad.position;
  for (const g of groups.values())
    add(g.key, ad.all && single ? [] : g.places, g.media);
  return theme.adsConfig ?? "{}";
}

/** Dá um nome ("Anúncio N") a todas as mídias de um anúncio, sem mudar mais nada (anúncio antigo, sem nome). */
export function nameAd(site: Site, entry: AdEntry, name: string): string {
  let theme = { ...site.theme };
  for (const p of AD_POSITIONS) {
    const at = new Set(
      entry.parts.filter(x => x.key === p.key).map(x => x.index)
    );
    if (!at.size) continue;
    const items = itemsOf({ ...site, theme } as Site, p.key);
    theme = {
      ...theme,
      adsConfig: withAdConfig(theme, p.key, {
        items: items.map((it, i) => (at.has(i) ? { ...it, name } : it)),
      }),
    };
  }
  return theme.adsConfig ?? "{}";
}

/** Tira o anúncio inteiro (todas as mídias com esse nome; sem nome, só a mídia da lista). */
export function removeAd(site: Site, entry: AdEntry): string {
  let theme = { ...site.theme };
  for (const p of AD_POSITIONS) {
    const gone = new Set(
      entry.parts.filter(x => x.key === p.key).map(x => x.index)
    );
    if (!gone.size) continue;
    const items = itemsOf({ ...site, theme } as Site, p.key);
    theme = {
      ...theme,
      adsConfig: withAdConfig(theme, p.key, {
        items: items.filter((_, i) => !gone.has(i)),
      }),
    };
  }
  return theme.adsConfig ?? "{}";
}

/** Quantos espaços de anúncio (blocos "Anúncio", em qualquer página) estão fixados neste anúncio. */
export function fixedSlotCount(site: Site, name: string): number {
  const walk = (blocks: Block[]): number =>
    blocks.reduce(
      (n, b) =>
        n +
        (b.type === "adSlot" && String(b.props.adName ?? "").trim() === name
          ? 1
          : 0) +
        walk(b.children ?? []),
      0
    );
  return allRoots(site).reduce((n, [, blocks]) => n + walk(blocks), 0);
}

/**
 * Renomeou um anúncio no assistente (pílula com o nome): os espaços fixados no nome antigo ("Este espaço mostra")
 * passam para o novo, em vez de ficarem apontando para um anúncio que não existe mais.
 */
export function renameFixedSlots(site: Site, from: string, to: string): Site {
  const old = from.trim();
  if (!old || old === to.trim()) return site;
  const ids: string[] = [];
  const walk = (blocks: Block[] | undefined) => {
    for (const b of blocks ?? []) {
      if (b.type === "adSlot" && String(b.props.adName ?? "").trim() === old)
        ids.push(b.id);
      walk(b.children ?? []);
    }
  };
  for (const [, blocks] of allRoots(site)) walk(blocks);
  return ids.reduce(
    (next, id) => updateBlockProps(next, id, { adName: to.trim() }),
    site
  );
}

/** Endereço que a prévia abre para um lugar: a página, o post mais recente ou a primeira categoria. */
export function placePath(site: Site, place: string): string | null {
  if (place === AD_PLACE_POSTS) {
    const post =
      site.posts.find(p => p.status === "published") ?? site.posts[0];
    return post ? `/${post.slug}/` : null;
  }
  if (place === AD_PLACE_CATEGORIES) {
    const cat = site.categories[0];
    return cat ? categoryPath(cat) : null;
  }
  const page = site.pages.find(p => `page:${p.id}` === place);
  return page ? (page.slug ? `/${page.slug}/` : "/") : null;
}

/** Os lugares que dá para escolher (com o nome), sem os que não têm o que mostrar. */
export function wizardPlaces(site: Site): { label: string; value: string }[] {
  return adPlaces(site).filter(p => placePath(site, p.value) !== null);
}

/**
 * Site da prévia: anúncios ligados e, na posição de cada lugar, só a mídia nova — para ver exatamente como ela fica
 * ali, sem as outras do rodízio nem a mídia própria de algum espaço.
 */
export function previewSite(
  site: Site,
  key: AdPosition,
  item: Pick<AdItem, "frame" | "link" | "src">
): Site {
  const theme = { ...site.theme, ads: "on" };
  // Sem a mídia própria dos espaços ("Cada espaço"): ela vale por cima do rodízio e esconderia o anúncio novo.
  const { spots: _spots, ...config } = JSON.parse(
    withAdConfig(theme, key, { items: [{ ...item, pages: [] }] })
  ) as Record<string, unknown>;
  return {
    ...site,
    theme: { ...theme, adsConfig: JSON.stringify(config) },
  };
}
