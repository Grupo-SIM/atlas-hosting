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
import type { Site } from "../model/index.js";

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
    where: "Faixa larga no alto da página, abaixo do cabeçalho.",
  },
  {
    key: "side",
    name: "Lateral direita · 1º",
    scope: "pages",
    size: "side",
    where: "Coluna da direita, o primeiro de cima.",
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
  const base = {
    ...(ad.frame ? { frame: ad.frame } : {}),
    link: ad.link.trim(),
    name: ad.name,
    src: ad.src.trim(),
  };
  const add = (key: AdPosition, pages: string[]) => {
    const items = itemsOf({ ...site, theme } as Site, key);
    theme = {
      ...theme,
      adsConfig: withAdConfig(theme, key, {
        items: [...items, { ...base, pages }],
      }),
    };
  };
  if (positionInfo(ad.position).scope === "posts") {
    add(ad.position, []);
    return theme.adsConfig ?? "{}";
  }
  const groups = new Map<AdPosition, string[]>();
  for (const [place, key] of Object.entries(ad.assign))
    groups.set(key, [...(groups.get(key) ?? []), place]);
  const moved = [...groups.keys()].some(k => k !== ad.position);
  for (const [key, places] of groups) {
    // Todas as páginas sem troca: lista vazia (vale também para as páginas criadas depois).
    add(key, ad.all && !moved ? [] : places);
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
 * ali, sem as outras do rodízio.
 */
export function previewSite(
  site: Site,
  key: AdPosition,
  item: Pick<AdItem, "frame" | "link" | "src">
): Site {
  const theme = { ...site.theme, ads: "on" };
  return {
    ...site,
    theme: {
      ...theme,
      adsConfig: withAdConfig(theme, key, {
        items: [{ ...item, pages: [] }],
      }),
    },
  };
}
