import {
  AD_KEYS,
  type AdKey,
  type AdSize,
  adSpotConfig,
  SPOT_SIZE_NAMES,
} from "../blocks/ads.js";
import { categoryPath, postPath } from "../blocks/helpers.js";
import type { Block, Site } from "../model/index.js";
import { resolveRoute } from "../renderer/routes.js";
import { findBlock } from "./tree.js";

/**
 * Espaços de anúncio no editor (modal Anúncios): cada faixa, lateral ou quadrado de cada página, categoria ou da
 * página dos posts tem a sua mídia (`adSpotId` em `blocks/ads.tsx`). O modal escolhe o lugar (o canvas vai para lá)
 * e lista os espaços que o canvas desenhou, na ordem da página.
 */
export interface AdSpotInfo {
  /** Bloco onde o espaço está. */
  blockId: string;
  /** Anúncio fixo do bloco "Anúncio" ("Anúncio 1"…), quando o espaço não tem mídia própria. */
  fixed?: string;
  /** De onde vem a mídia hoje: só dele (`spot`), dos anúncios do site (`general`) ou do bloco (`block`). */
  from: "block" | "general" | "spot";
  id: string;
  key: AdKey;
  /** "Faixa larga 2", "Lateral 1"… (numerados na ordem da página, por formato). */
  label: string;
  size: AdSize;
  /** Primeira mídia (miniatura na lista). */
  src: string;
  /** Onde fica: o bloco ("Feed de notícias + mais lidas") ou, no bloco "Anúncio", o bloco de baixo. */
  where: string;
}

/** Bloco de um espaço (`<lugar>|<bloco>:<posição>`). */
export function blockIdOfSpot(id: string): string {
  const rest = id.slice(id.indexOf("|") + 1);
  return rest.slice(0, rest.lastIndexOf(":"));
}

/** Lugares que o modal oferece: cada página, cada categoria e a página dos posts (vale para todos). */
export function adPlaceOptions(site: Site): { label: string; value: string }[] {
  const firstPost =
    site.posts.find(p => p.status === "published") ?? site.posts[0];
  return [
    ...site.pages.map(p => ({
      label:
        p.slug === ""
          ? `Página · ${p.title || "Início"} (home)`
          : `Página · ${p.title || p.slug}`,
      value: p.slug ? `/${p.slug}/` : "/",
    })),
    ...site.categories.map(c => ({
      label: `Categoria · ${c.name}`,
      value: categoryPath(c),
    })),
    ...(firstPost
      ? [
          {
            label: "Posts (a página de todos os posts)",
            value: postPath(firstPost),
          },
        ]
      : []),
  ];
}

/** A opção do lugar onde o canvas está (num post, a dos posts). */
export function adPlaceOfPath(site: Site, path: string): string {
  const route = resolveRoute(site, path, "edit");
  if (route.kind === "post") {
    const firstPost =
      site.posts.find(p => p.status === "published") ?? site.posts[0];
    return firstPost ? postPath(firstPost) : path;
  }
  if (route.kind === "category") return categoryPath(route.category);
  if (route.kind === "page")
    return route.page.slug ? `/${route.page.slug}/` : "/";
  return path;
}

const SIZES: AdSize[] = ["banner", "side", "square"];

/**
 * O que o bloco "Anúncio" guarda e vale enquanto o espaço não tem mídia própria: o anúncio fixo ("Anúncio 1"…) e a
 * mídia antiga do bloco (fora do portal).
 */
export function blockAdItems(block: Block | undefined) {
  if (block?.type !== "adSlot") return undefined;
  return {
    adName: String(block.props.adName ?? ""),
    items: Array.isArray(block.props.items)
      ? (block.props.items as { src: string }[])
      : [],
    link: String(block.props.link ?? ""),
    seconds: Number(block.props.seconds) || 6,
  };
}

/**
 * Os espaços que o canvas desenhou (`[data-ad-spot]`), na ordem da página, com nome, onde ficam e a mídia de agora.
 * O mesmo espaço desenhado duas vezes (versões de tela) conta uma vez.
 */
export function scanAdSpots(
  root: ParentNode,
  site: Site,
  labelOf: (type: string) => string
): AdSpotInfo[] {
  const seen = new Set<string>();
  const found: Omit<AdSpotInfo, "label">[] = [];
  for (const el of root.querySelectorAll<HTMLElement>("[data-ad-spot]")) {
    const id = el.dataset.adSpot ?? "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const raw = el.dataset.adKey ?? "";
    const key = (AD_KEYS as readonly string[]).includes(raw)
      ? (raw as AdKey)
      : "banner";
    const size =
      SIZES.find(s => el.classList.contains(`sb-ad-${s}`)) ?? "banner";
    const host = el.closest<HTMLElement>("[data-block-id]");
    const blockId = blockIdOfSpot(id);
    const type = host?.dataset.blockType ?? "";
    let where = type ? labelOf(type) : "";
    if (type === "adSlot") {
      // Bloco "Anúncio" sozinho: diz o que vem embaixo dele ("antes de Vídeos curtos").
      let next = host?.nextElementSibling as HTMLElement | null;
      while (next && !next.dataset.blockType)
        next = next.nextElementSibling as HTMLElement | null;
      where = next?.dataset.blockType
        ? `antes de “${labelOf(next.dataset.blockType)}”`
        : "no fim da página";
    }
    const own = blockAdItems(findBlock(site, blockId));
    const cfg = adSpotConfig(site, id, key, own as never);
    found.push({
      blockId,
      fixed: cfg.from === "spot" ? undefined : own?.adName.trim() || undefined,
      from: cfg.from,
      id,
      key,
      size,
      src: cfg.items.find(i => i.src.trim())?.src.trim() ?? "",
      where,
    });
  }
  const total = (s: AdSize) => found.filter(f => f.size === s).length;
  const count: Partial<Record<AdSize, number>> = {};
  return found.map(f => {
    count[f.size] = (count[f.size] ?? 0) + 1;
    const n = total(f.size) > 1 ? ` ${count[f.size]}` : "";
    return { ...f, label: `${SPOT_SIZE_NAMES[f.size]}${n}` };
  });
}
