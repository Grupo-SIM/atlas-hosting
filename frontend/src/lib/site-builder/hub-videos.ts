import {
  AUTO_FEED_MAX,
  type Block,
  hasAutoVideos,
  isChannelVideoKind,
  type Site,
} from "@repo/site-builder";
import { fetchChannelVideos } from "./youtube";

function* everyBlock(site: Site): Generator<Block> {
  const walk = function* (blocks: Block[]): Generator<Block> {
    for (const b of blocks) {
      yield b;
      if (b.children) yield* walk(b.children);
    }
  };
  for (const root of [
    site.header,
    site.footer,
    site.postLayout,
    site.categoryLayout,
  ])
    yield* walk(root ?? []);
  for (const page of site.pages) yield* walk(page.blocks);
  for (const post of site.posts) yield* walk(post.blocks);
}

/**
 * Antes de publicar: busca de novo os últimos vídeos, Shorts ou lives dos blocos de vídeo no automático ("Vídeos em
 * alta" e os blocos de vídeo de qualquer template), para o site no ar sair com os mais recentes. Falha ao buscar mantém o que já estava (nunca derruba a publicação).
 */
export async function withFreshHubVideos(
  site: Site,
  fetchVideos: typeof fetchChannelVideos = fetchChannelVideos,
  now = Date.now()
): Promise<Site> {
  const next = structuredClone(site);
  const cache = new Map<string, ReturnType<typeof fetchVideos>>();
  for (const block of everyBlock(next)) {
    if (!hasAutoVideos(block.type) || block.props.auto !== "yes") continue;
    const id = (block.props.channel as { id?: string } | undefined)?.id ?? "";
    const kind = String(block.props.kind ?? "videos");
    if (!(id && isChannelVideoKind(kind))) continue;
    const key = `${id}:${kind}`;
    if (!cache.has(key)) cache.set(key, fetchVideos(id, kind));
    try {
      const page = await (cache.get(key) as ReturnType<typeof fetchVideos>);
      const items = page.items
        .slice(0, AUTO_FEED_MAX)
        .map(v => ({ image: v.image, title: v.title, url: v.url }));
      if (items.length)
        block.props = {
          ...block.props,
          feed: { at: new Date(now).toISOString(), channel: id, items, kind },
        };
    } catch (error) {
      console.warn("[vídeos do canal] não atualizou antes de publicar:", error);
    }
  }
  return next;
}
