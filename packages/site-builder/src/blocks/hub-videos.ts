/**
 * "Vídeos em alta" (bloco `hubVideos`, Portal): manual (links colados um por um) ou automático (os últimos vídeos,
 * Shorts ou lives de um canal do YouTube). No automático, os vídeos buscados ficam guardados no bloco (`feed`): o site
 * publicado usa estes, sem depender do YouTube. O editor busca quando o canal ou o tipo muda, ou o guardado tem mais de
 * 6 h; publicar busca de novo. Parte pura (sem rede).
 */
import { type ChannelVideoKind, youtubeThumb } from "./channel-videos.js";
import { SHORT_FEED_TTL_MS } from "./short-sources.js";
import { isGifFile, parseYouTubeVideoId } from "./youtube.js";

export interface HubVideoItem {
  duration: string;
  image: string;
  title: string;
  url: string;
}

export interface HubVideosFeed {
  at: string;
  channel: string;
  items: { image: string; title: string; url: string }[];
  kind: string;
}

export interface HubVideosProps {
  auto: string;
  channel: { id: string; input: string; name: string };
  count: number;
  feed: Partial<HubVideosFeed>;
  items: HubVideoItem[];
  kind: ChannelVideoKind;
}

/** Capa do vídeo: a escolhida; sem ela, a do próprio YouTube (link do YouTube), o próprio GIF (link de GIF); senão vazio. */
export function videoThumb(item: { image?: string; url?: string }): string {
  if (item.image) return item.image;
  if (item.url && isGifFile(item.url)) return item.url.trim();
  const id = parseYouTubeVideoId(item.url ?? "");
  return id ? youtubeThumb(id) : "";
}

/** O automático precisa buscar de novo? (canal ou tipo diferente do guardado, ou guardado há mais de 6 h) */
export function hubFeedStale(
  feed: Partial<HubVideosFeed> | undefined,
  channelId: string,
  kind: string,
  now = Date.now()
): boolean {
  if (!channelId) return false;
  if (!feed || feed.channel !== channelId || feed.kind !== kind) return true;
  const at = Date.parse(feed.at ?? "");
  return Number.isNaN(at) || now - at > SHORT_FEED_TTL_MS;
}

/**
 * Vídeos que o bloco mostra (o 1º vira o destaque): no automático, os do canal guardados (até `count`); sem eles
 * (canal sem vídeos, ainda não buscado), os colados à mão, para o site nunca ficar vazio. Toda capa vazia de link do
 * YouTube vira a thumbnail do YouTube.
 */
export function hubVideoList(p: HubVideosProps): {
  auto: boolean;
  items: HubVideoItem[];
} {
  const feed = p.feed;
  const fed =
    p.auto === "yes" &&
    p.channel.id &&
    feed.channel === p.channel.id &&
    feed.kind === p.kind &&
    feed.items?.length
      ? feed.items.slice(0, Math.max(1, p.count)).map(v => ({
          duration: "",
          image: v.image,
          title: v.title,
          url: v.url,
        }))
      : null;
  return {
    auto: Boolean(fed),
    items: (fed ?? p.items).map(v => ({ ...v, image: videoThumb(v) })),
  };
}
