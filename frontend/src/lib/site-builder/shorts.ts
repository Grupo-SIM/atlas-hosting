import { type Block, type Site, shortFeedStale } from "@repo/site-builder";
import { fetchYoutubeShorts } from "./youtube";

const ROOTS = ["header", "footer", "postLayout", "categoryLayout"] as const;

function* everyBlock(site: Site): Generator<Block> {
  const walk = function* (blocks: Block[]): Generator<Block> {
    for (const b of blocks) {
      yield b;
      if (b.children) yield* walk(b.children);
    }
  };
  for (const root of ROOTS) yield* walk(site[root] ?? []);
  for (const page of site.pages) yield* walk(page.blocks);
  for (const post of site.posts) yield* walk(post.blocks);
}

/**
 * Antes de publicar: busca de novo os últimos Shorts dos blocos "Vídeos curtos" ligados a um canal do YouTube, para
 * o site no ar mostrar os vídeos mais recentes. Falha ao buscar mantém o que já estava (nunca derruba a publicação).
 */
export async function withFreshShorts(
  site: Site,
  fetchShorts: typeof fetchYoutubeShorts = fetchYoutubeShorts,
  now = Date.now()
): Promise<Site> {
  const next = structuredClone(site);
  const cache = new Map<
    string,
    Promise<Awaited<ReturnType<typeof fetchShorts>>>
  >();
  for (const block of everyBlock(next)) {
    if (block.type !== "shortVideos" || block.props.source !== "youtube")
      continue;
    const id = (block.props.channel as { id?: string } | undefined)?.id ?? "";
    if (!id) continue;
    // Publicar busca sempre (não espera as 6 h do editor), mas só uma vez por canal.
    if (!cache.has(id)) cache.set(id, fetchShorts(id));
    try {
      const items = await (cache.get(id) as Promise<
        Awaited<ReturnType<typeof fetchShorts>>
      >);
      if (items.length)
        block.props = {
          ...block.props,
          feed: { at: new Date(now).toISOString(), channel: id, items },
        };
    } catch (error) {
      console.warn("[shorts] não atualizou antes de publicar:", error);
    }
  }
  return next;
}

export { shortFeedStale };
