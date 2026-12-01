/**
 * Vídeos para o botão "Vídeos" do editor: a lista do canal do YouTube do site (vídeos, Shorts e lives, pelo feed
 * público, sem chave) e links colados de outras plataformas (Instagram, TikTok, Facebook, Vimeo ou arquivo).
 *
 * O YouTube separa os envios de cada canal em playlists automáticas: `UULF…` (vídeos), `UUSH…` (Shorts) e `UULV…`
 * (lives — agendadas, ao vivo e gravadas). O feed de cada uma traz os 15 mais recentes.
 */
import { decodeXmlEntities } from "./short-sources.js";
import { isGifFile, isVideoFile, parseMediaSource, parseYouTubeVideoId } from "./youtube.js";

export type ChannelVideoKind = "lives" | "shorts" | "videos";

export const CHANNEL_VIDEO_KINDS: { label: string; value: ChannelVideoKind }[] = [
  { label: "Vídeos", value: "videos" },
  { label: "Shorts", value: "shorts" },
  { label: "Lives", value: "lives" },
];

export const isChannelVideoKind = (v: string): v is ChannelVideoKind =>
  v === "videos" || v === "shorts" || v === "lives";

/** Um vídeo para colocar no site (da lista do canal ou de um link colado). */
export interface ChannelVideo {
  /** Descrição do vídeo (vazia quando a plataforma não informa). */
  description: string;
  /** Capa horizontal (a dos posts e anúncios). */
  image: string;
  /** De onde veio: uma lista do canal ou um link colado. */
  kind: ChannelVideoKind | "link";
  /** Nome da plataforma ("YouTube", "TikTok"…), para mostrar na tela. */
  platform: string;
  /** Data de publicação (ISO) ou vazio. */
  publishedAt: string;
  title: string;
  /** Link do vídeo: é o que vai para o post, o "Vídeos curtos" e o anúncio. */
  url: string;
  /** Vídeo em pé (Shorts, Reels, TikTok): o único formato que cabe no "Vídeos curtos". */
  vertical: boolean;
}

const LIST_PREFIX: Record<ChannelVideoKind, string> = {
  lives: "UULV",
  shorts: "UUSH",
  videos: "UULF",
};

/** Feed RSS de uma das listas do canal (`UC…`). */
export const channelVideoFeed = (channelId: string, kind: ChannelVideoKind) =>
  `https://www.youtube.com/feeds/videos.xml?playlist_id=${LIST_PREFIX[kind]}${channelId.slice(2)}`;

/** Capa de um vídeo do YouTube. `hqdefault` existe em todos; `maxresdefault` só nos de alta resolução. */
export const youtubeThumb = (
  id: string,
  size: "hqdefault" | "maxresdefault" | "oardefault" = "hqdefault"
) => `https://i.ytimg.com/vi/${id}/${size}.jpg`;

const tag = (entry: string, name: string) =>
  new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(entry)?.[1] ?? "";

/** Vídeos do feed de uma lista do canal, do mais novo para o mais antigo. */
export function parseChannelVideos(
  xml: string,
  kind: ChannelVideoKind,
  limit = 15
): ChannelVideo[] {
  const out: ChannelVideo[] = [];
  for (const entry of xml.split("<entry>").slice(1)) {
    const id = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(entry)?.[1];
    if (!id) continue;
    const shorts = kind === "shorts";
    out.push({
      description: decodeXmlEntities(tag(entry, "media:description")).trim(),
      image: youtubeThumb(id),
      kind,
      platform: "YouTube",
      publishedAt: tag(entry, "published").trim(),
      title: decodeXmlEntities(tag(entry, "title")).trim(),
      url: shorts
        ? `https://www.youtube.com/shorts/${id}`
        : `https://www.youtube.com/watch?v=${id}`,
      vertical: shorts,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Uma página da lista do canal. `next` busca a seguinte; `total` é quantos a lista tem (só com a API). */
export interface ChannelVideoPage {
  items: ChannelVideo[];
  next?: string;
  total?: number;
}

/** Quantos vídeos por página quando a lista vem da API oficial do YouTube. */
export const CHANNEL_PAGE_SIZE = 24;

/** Endereço da API oficial do YouTube (Data API v3) para uma página da lista do canal. Custa 1 unidade da cota. */
export function youtubeApiPlaylistUrl(
  channelId: string,
  kind: ChannelVideoKind,
  key: string,
  pageToken?: string
): string {
  const params = new URLSearchParams({
    key,
    maxResults: String(CHANNEL_PAGE_SIZE),
    part: "snippet,contentDetails,status",
    playlistId: `${LIST_PREFIX[kind]}${channelId.slice(2)}`,
  });
  if (pageToken) params.set("pageToken", pageToken);
  return `https://www.googleapis.com/youtube/v3/playlistItems?${params}`;
}

interface ApiThumb {
  url?: string;
}
interface ApiItem {
  contentDetails?: { videoId?: string; videoPublishedAt?: string };
  snippet?: {
    description?: string;
    publishedAt?: string;
    thumbnails?: Partial<Record<"default" | "high" | "maxres" | "medium" | "standard", ApiThumb>>;
    title?: string;
  };
  status?: { privacyStatus?: string };
}

/** Uma página da resposta da API (`playlistItems.list`). Vídeos privados e excluídos ficam de fora. */
export function parseYoutubeApiPage(json: unknown, kind: ChannelVideoKind): ChannelVideoPage {
  const data = (json ?? {}) as {
    items?: ApiItem[];
    nextPageToken?: string;
    pageInfo?: { totalResults?: number };
  };
  const items: ChannelVideo[] = [];
  for (const it of data.items ?? []) {
    const id = it.contentDetails?.videoId ?? "";
    if (!/^[\w-]{11}$/.test(id)) continue;
    if (it.status?.privacyStatus && it.status.privacyStatus !== "public") continue;
    const t = it.snippet?.thumbnails ?? {};
    const shorts = kind === "shorts";
    items.push({
      description: (it.snippet?.description ?? "").trim(),
      image:
        t.maxres?.url ?? t.standard?.url ?? t.high?.url ?? t.medium?.url ?? youtubeThumb(id),
      kind,
      platform: "YouTube",
      publishedAt: it.contentDetails?.videoPublishedAt ?? it.snippet?.publishedAt ?? "",
      title: (it.snippet?.title ?? "").trim(),
      url: shorts ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
      vertical: shorts,
    });
  }
  return {
    items,
    next: data.nextPageToken || undefined,
    total: data.pageInfo?.totalResults,
  };
}

/** Plataforma de um link de vídeo, ou `null` se o link não é de vídeo que o site sabe tocar. */
export function videoPlatform(url: string): string | null {
  const value = url.trim();
  if (!value) return null;
  if (isVideoFile(value)) return /^(https?:\/\/|\/)/i.test(value) ? "Arquivo de vídeo" : null;
  if (isGifFile(value)) return /^(https?:\/\/|\/)/i.test(value) ? "GIF animado" : null;
  const media = parseMediaSource(value);
  if (media?.kind !== "embed" || media.title === "X") return null;
  // Post de foto do Instagram (`/p/`) também é "embed", mas não é vídeo garantido: aceita, a pessoa escolheu.
  return media.title;
}

/** Vídeo colado (de qualquer plataforma), com o que se sabe só pelo link. Título e capa a pessoa completa. */
export function linkVideo(url: string): ChannelVideo | null {
  const value = url.trim();
  const platform = videoPlatform(value);
  if (!platform) return null;
  const yt = parseYouTubeVideoId(value);
  const vertical =
    /\/shorts\//.test(value) ||
    ["Instagram", "TikTok"].includes(platform) ||
    /facebook\.com\/(?:[^/]+\/)?reel/i.test(value);
  return {
    description: "",
    // GIF: ele mesmo é a capa (e o que aparece nos cartões, já se mexendo).
    image: yt ? youtubeThumb(yt) : isGifFile(value) ? value : "",
    kind: "link",
    platform,
    publishedAt: "",
    title: "",
    url: value,
    vertical,
  };
}

/**
 * Identidade de um vídeo para saber onde ele já está no site: o ID no YouTube (o mesmo vídeo em `watch`, `shorts`,
 * `youtu.be`…) e, nas outras plataformas, o próprio link sem `?…`.
 */
export function videoKey(url: string): string {
  const yt = parseYouTubeVideoId(url);
  if (yt) return yt;
  const value = url.trim();
  try {
    const u = new URL(value);
    // Facebook `watch?v=ID`: o vídeo está no parâmetro, não no caminho.
    const v = u.searchParams.get("v");
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}${v ? `?v=${v}` : ""}`;
  } catch {
    return value.split(/[?#]/)[0]?.replace(/\/+$/, "") ?? "";
  }
}
