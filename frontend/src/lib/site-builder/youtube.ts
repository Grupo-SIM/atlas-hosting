import {
  type ChannelVideo,
  type ChannelVideoKind,
  type ChannelVideoPage,
  channelVideoFeed,
  isYouTubeChannelId,
  parseChannelVideos,
  parseYoutubeApiPage,
  parseYoutubeFeed,
  type ShortFeedItem,
  videoPlatform,
  youtubeApiPlaylistUrl,
  youtubeShortsFeeds,
  youtubeThumb,
} from "@repo/site-builder";

const HANDLE = /^[\w.-]{3,30}$/;
const LEGACY_NAME = /^[\w.-]{1,100}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
]);
const FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=";
const TIMEOUT_MS = 8000;

export type ChannelTarget =
  | { id: string; kind: "id" }
  | { kind: "page"; path: string }
  | { error: string; kind: "error" };

const VIDEO_PATHS = new Set(["watch", "shorts", "live", "embed", "playlist"]);

/** Entende o que a pessoa colou: ID `UC…`, `@usuario` ou um link de canal do YouTube. */
export function parseChannelInput(raw: string): ChannelTarget {
  const value = raw.trim();
  if (isYouTubeChannelId(value)) return { id: value, kind: "id" };
  if (/^@/.test(value) && HANDLE.test(value.slice(1)))
    return { kind: "page", path: `/${value}` };

  let url: URL | null = null;
  try {
    if (/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}\//i.test(value))
      url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    url = null;
  }
  if (!url) {
    return HANDLE.test(value)
      ? { kind: "page", path: `/@${value}` }
      : {
          error: "Cole o link do canal, o @usuario ou o ID (UC…).",
          kind: "error",
        };
  }
  if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase()))
    return {
      error: "O link precisa ser de um canal do YouTube.",
      kind: "error",
    };

  const [first, second] = url.pathname.split("/").filter(Boolean);
  if (first === "channel" && second && isYouTubeChannelId(second))
    return { id: second, kind: "id" };
  if (first?.startsWith("@") && HANDLE.test(first.slice(1)))
    return { kind: "page", path: `/${first}` };
  if ((first === "c" || first === "user") && second && LEGACY_NAME.test(second))
    return { kind: "page", path: `/${first}/${second}` };
  if (first && VIDEO_PATHS.has(first))
    return {
      error:
        "Esse é o link de um vídeo. Cole o link do canal (youtube.com/@nome).",
      kind: "error",
    };
  return { error: "Não reconheci esse link de canal.", kind: "error" };
}

const decodeEntities = (s: string) =>
  s
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");

async function youtubeGet(url: string): Promise<Response> {
  const res = await fetch(url, {
    headers: {
      "accept-language": "pt-BR,pt;q=0.9",
      cookie: "SOCS=CAI",
      "user-agent": "Mozilla/5.0 (compatible; AtlasSiteBuilder/1.0)",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const host = new URL(res.url).hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) throw new Error("redirect fora do YouTube");
  return res;
}

const NOT_FOUND = "Não achei esse canal. Confira o link e tente de novo.";
const UNAVAILABLE =
  "Não consegui falar com o YouTube agora. Tente de novo ou cole o ID do canal (UC…).";

/** Confere o canal e devolve ID e nome. Lança `Error` com mensagem em português para mostrar na tela. */
export async function resolveYoutubeChannel(
  raw: string
): Promise<{ id: string; name: string }> {
  const target = parseChannelInput(raw);
  if (target.kind === "error") throw new Error(target.error);

  try {
    let id: string;
    if (target.kind === "id") {
      id = target.id;
    } else {
      const page = await youtubeGet(`https://www.youtube.com${target.path}`);
      if (!page.ok) throw new Error(NOT_FOUND);
      const html = await page.text();
      const found =
        /"externalId":"(UC[\w-]{22})"/.exec(html)?.[1] ??
        /itemprop="(?:channelId|identifier)"\s+content="(UC[\w-]{22})"/.exec(
          html
        )?.[1] ??
        /youtube\.com\/channel\/(UC[\w-]{22})/.exec(html)?.[1];
      if (!found) throw new Error(NOT_FOUND);
      id = found;
    }

    const feed = await youtubeGet(`${FEED}${id}`);
    if (feed.status === 404 || feed.status === 400) throw new Error(NOT_FOUND);
    if (!feed.ok) throw new Error(UNAVAILABLE);
    const title = /<title>([^<]*)<\/title>/.exec(await feed.text())?.[1];
    return { id, name: title ? decodeEntities(title).trim() : "" };
  } catch (error) {
    if (
      error instanceof Error &&
      [NOT_FOUND, UNAVAILABLE].includes(error.message)
    )
      throw error;
    console.error("Erro ao buscar canal do YouTube:", error);
    throw new Error(UNAVAILABLE);
  }
}

/**
 * Últimos Shorts do canal (feed público, sem chave): primeiro a lista só de Shorts; se vier vazia, os últimos vídeos
 * do canal. Lança `Error` com mensagem em português.
 */
export async function fetchYoutubeShorts(
  channelId: string,
  limit = 12
): Promise<ShortFeedItem[]> {
  if (!isYouTubeChannelId(channelId)) throw new Error(NOT_FOUND);
  let reached = false;
  for (const url of youtubeShortsFeeds(channelId)) {
    try {
      const res = await youtubeGet(url);
      if (!res.ok) continue;
      reached = true;
      const items = parseYoutubeFeed(await res.text(), limit);
      if (items.length) return items;
    } catch (error) {
      console.error("Erro ao buscar Shorts do YouTube:", error);
    }
  }
  if (reached) return [];
  throw new Error(UNAVAILABLE);
}

/** Capa em alta resolução (`maxresdefault`) quando o vídeo tem; senão fica a `hqdefault`. */
async function bestThumb(video: ChannelVideo): Promise<ChannelVideo> {
  const id = /\/vi\/([\w-]{11})\//.exec(video.image)?.[1];
  if (!id || video.vertical) return video;
  try {
    const res = await fetch(youtubeThumb(id, "maxresdefault"), {
      method: "HEAD",
      signal: AbortSignal.timeout(3000),
    });
    return res.ok ? { ...video, image: youtubeThumb(id, "maxresdefault") } : video;
  } catch {
    return video;
  }
}

/** Os 15 mais recentes pelo feed público (sem chave). Canal sem aquela lista devolve vazio. */
async function feedVideos(
  channelId: string,
  kind: ChannelVideoKind
): Promise<ChannelVideo[]> {
  let res: Response;
  try {
    res = await youtubeGet(channelVideoFeed(channelId, kind));
  } catch (error) {
    console.error("Erro ao buscar vídeos do YouTube:", error);
    throw new Error(UNAVAILABLE);
  }
  // A lista automática não existe quando o canal não tem aquele tipo de vídeo.
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(UNAVAILABLE);
  const items = parseChannelVideos(await res.text(), kind);
  return Promise.all(items.map(bestThumb));
}

/**
 * Uma página da lista do canal pela API oficial (`YOUTUBE_API_KEY`). `null` quando não dá para usar a API (sem chave,
 * cota esgotada, chave recusada): quem chama volta para o feed público.
 */
async function apiVideos(
  channelId: string,
  kind: ChannelVideoKind,
  page?: string
): Promise<ChannelVideoPage | null> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) return null;
  try {
    const res = await fetch(youtubeApiPlaylistUrl(channelId, kind, key, page), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Lista que não existe (canal sem lives, por exemplo): página vazia, não erro.
    if (res.status === 404) return { items: [], total: 0 };
    if (!res.ok) {
      console.error(
        "[vídeos] API do YouTube recusou:",
        res.status,
        (await res.text()).slice(0, 300)
      );
      return null;
    }
    return parseYoutubeApiPage(await res.json(), kind);
  } catch (error) {
    console.error("[vídeos] API do YouTube indisponível:", error);
    return null;
  }
}

/**
 * Vídeos, Shorts ou lives do canal, do mais novo para o mais antigo. Com `YOUTUBE_API_KEY`, todos, em páginas
 * (`page` = o `next` da página anterior); sem chave (ou com a API fora), os 15 mais recentes pelo feed público.
 * Lança `Error` com mensagem em português.
 */
export async function fetchChannelVideos(
  channelId: string,
  kind: ChannelVideoKind,
  page?: string
): Promise<ChannelVideoPage> {
  if (!isYouTubeChannelId(channelId)) throw new Error(NOT_FOUND);
  const api = await apiVideos(channelId, kind, page);
  if (api) return api;
  // Pedido da página 2 em diante sem API: não há mais o que trazer.
  if (page) return { items: [] };
  return { items: await feedVideos(channelId, kind) };
}

/** oEmbed público de cada plataforma que informa título e capa sem chave. */
const OEMBED: { endpoint: string; hosts: string[]; platform: string }[] = [
  {
    endpoint: "https://www.youtube.com/oembed?format=json&url=",
    hosts: ["www.youtube.com", "youtube.com"],
    platform: "YouTube",
  },
  {
    endpoint: "https://vimeo.com/api/oembed.json?url=",
    hosts: ["vimeo.com"],
    platform: "Vimeo",
  },
  {
    endpoint: "https://www.tiktok.com/oembed?url=",
    hosts: ["www.tiktok.com"],
    platform: "TikTok",
  },
];

export interface VideoInfo {
  description: string;
  image: string;
  title: string;
}

const EMPTY_INFO: VideoInfo = { description: "", image: "", title: "" };

/**
 * Título, capa e descrição de um link de vídeo colado no botão "Vídeos". YouTube, Vimeo e TikTok informam pelo oEmbed
 * público; Instagram e Facebook só com app aprovado (volta vazio e a pessoa preenche).
 */
export async function fetchVideoInfo(url: string): Promise<VideoInfo> {
  const value = url.trim();
  const platform = videoPlatform(value);
  if (!platform)
    throw new Error("Esse link não é de um vídeo que o site sabe tocar.");
  const source = OEMBED.find(o => o.platform === platform);
  if (!source) return EMPTY_INFO;
  try {
    const res = await fetch(`${source.endpoint}${encodeURIComponent(value)}`, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; AtlasSiteBuilder/1.0)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!source.hosts.includes(new URL(res.url).hostname.toLowerCase()) || !res.ok)
      return EMPTY_INFO;
    const data = (await res.json()) as {
      description?: unknown;
      thumbnail_url?: unknown;
      title?: unknown;
    };
    const text = (v: unknown, max: number) =>
      typeof v === "string" ? v.trim().slice(0, max) : "";
    const image = text(data.thumbnail_url, 1000);
    const info: VideoInfo = {
      description: text(data.description, 5000),
      image: /^https:\/\//i.test(image) ? image : "",
      title: text(data.title, 300),
    };
    if (platform !== "YouTube") return info;
    const better = await bestThumb({
      description: "",
      image: info.image,
      kind: "link",
      platform,
      publishedAt: "",
      title: "",
      url: value,
      vertical: /\/shorts\//.test(value),
    });
    return { ...info, image: better.image };
  } catch (error) {
    console.warn("[vídeos] sem dados do link:", error);
    return EMPTY_INFO;
  }
}
