/**
 * De onde vêm os vídeos do bloco "Vídeos curtos". Cada opção diz o que a pessoa precisa fazer para funcionar,
 * conforme a regra de cada plataforma (validado nas documentações oficiais em nov/2026):
 *
 * - YouTube: o feed público do canal traz os Shorts e as capas, sem chave nem login.
 * - Instagram / TikTok / Facebook: os últimos vídeos só pela API oficial, com a pessoa conectando a conta e o app do
 *   Atlas aprovado por cada plataforma. Sem isso, o bloco usa os vídeos colados à mão.
 * - CapCut: não tem integração nem player para sites; o vídeo exportado é enviado como arquivo.
 *
 * Kwai, Snapchat e X ficaram de fora: sem API pública de leitura (ou cobrada por vídeo lido).
 */
export type ShortSource =
  | "capcut"
  | "facebook"
  | "instagram"
  | "manual"
  | "tiktok"
  | "youtube";

export const SHORT_SOURCES: ShortSource[] = [
  "manual",
  "youtube",
  "instagram",
  "tiktok",
  "facebook",
  "capcut",
];

/** Plataformas em que os últimos vídeos vêm sozinhos só depois de a pessoa conectar a conta. */
export const CONNECT_SOURCES: ShortSource[] = [
  "instagram",
  "tiktok",
  "facebook",
];

export const SHORT_SOURCE_LABELS: Record<ShortSource, string> = {
  capcut: "CapCut · enviar o vídeo exportado",
  facebook: "Facebook · Reels de uma Página (precisa conectar)",
  instagram: "Instagram · últimos Reels (precisa conectar)",
  manual: "Escolher vídeo por vídeo (links ou arquivos)",
  tiktok: "TikTok · últimos vídeos (precisa conectar)",
  youtube: "YouTube · últimos Shorts do canal (automático)",
};

const MANUAL_LINKS =
  "Em cada vídeo, cole o link (YouTube Shorts, TikTok, Instagram Reels, Facebook Reels ou Vimeo) ou envie o arquivo MP4/WebM.";

/** "Como funciona" de cada opção, mostrado no painel. Uma frase por linha. */
export const SHORT_SOURCE_HELP: Record<ShortSource, string> = {
  capcut: [
    "O CapCut não tem integração nem player para sites: não dá para puxar os vídeos de lá.",
    "No CapCut, exporte o vídeo (MP4) e envie o arquivo em cada item abaixo. Ele toca direto no cartão, em loop e sem som, e abre em tela cheia ao clicar.",
    "Se o vídeo já está publicado no TikTok, também dá para colar o link do TikTok.",
  ].join("\n"),
  facebook: [
    "Funciona só com Página do Facebook: perfil pessoal não é liberado pelo Facebook.",
    "1) A pessoa conecta a conta do Facebook e escolhe a Página.",
    "2) O app do Atlas precisa estar aprovado pela Meta (revisão do app e verificação da empresa).",
    "Enquanto a conexão não estiver liberada, o bloco mostra os vídeos colados abaixo (link de cada Reel). O Facebook não manda a capa: envie a imagem em cada vídeo.",
  ].join("\n"),
  instagram: [
    "Funciona só com conta profissional (Empresa ou Criador de conteúdo). Conta pessoal não é liberada pelo Instagram: no app, vá em Configurações → Tipo de conta → Mudar para conta profissional (é grátis).",
    "1) A pessoa conecta a conta pelo login do Instagram.",
    "2) O app do Atlas precisa estar aprovado pela Meta (revisão do app e verificação da empresa).",
    "Depois disso os últimos Reels aparecem sozinhos, com capa. Enquanto a conexão não estiver liberada, o bloco mostra os vídeos colados abaixo (link de cada Reel). O Instagram não manda mais a capa pelo link: envie a imagem em cada vídeo.",
  ].join("\n"),
  manual: [
    MANUAL_LINKS,
    "Capa: no YouTube ela vem sozinha. No TikTok, Instagram e Facebook envie a imagem (essas plataformas não fornecem mais a capa pelo link); sem capa, aparece o player da própria plataforma.",
  ].join("\n"),
  tiktok: [
    "Funciona com qualquer conta do TikTok.",
    "1) A pessoa conecta a conta pelo login do TikTok.",
    "2) O app do Atlas precisa estar aprovado pelo TikTok (Login Kit e Display API).",
    "Depois disso os últimos vídeos aparecem sozinhos, com capa (o servidor renova as capas, que o TikTok troca a cada poucas horas). Enquanto a conexão não estiver liberada, o bloco mostra os vídeos colados abaixo; o TikTok não manda a capa pelo link, então envie a imagem.",
  ].join("\n"),
  youtube: [
    "Funciona direto, sem conta nem configuração: cole o link ou o @ do canal.",
    "Os últimos Shorts aparecem sozinhos, com capa e título, e se atualizam ao abrir o editor e a cada publicação do site.",
    "Se o canal não tiver Shorts, entram os últimos vídeos. Os vídeos colados abaixo só aparecem se o canal não tiver nenhum vídeo.",
  ].join("\n"),
};

/** Um vídeo do feed automático (guardado no bloco para o site publicado não depender da plataforma). */
export interface ShortFeedItem {
  image: string;
  title: string;
  video: string;
}

export interface ShortFeed {
  /** Quando foi buscado (ISO). */
  at: string;
  /** Canal de onde veio (para saber se é preciso buscar de novo ao trocar). */
  channel: string;
  items: ShortFeedItem[];
}

/** Feed só dos Shorts do canal (playlist `UUSH…`) e, se vier vazio, o feed do canal inteiro. */
export const youtubeShortsFeeds = (channelId: string): string[] => [
  `https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH${channelId.slice(2)}`,
  `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
];

const ENTITIES: Record<string, string> = {
  "&#39;": "'",
  "&amp;": "&",
  "&apos;": "'",
  "&gt;": ">",
  "&lt;": "<",
  "&quot;": '"',
};
const decode = (s: string) =>
  s
    .replace(/&(?:amp|lt|gt|quot|apos|#39);/g, m => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

/** Entidades XML do feed do YouTube (`&amp;`, `&#39;`…) de volta para texto. */
export const decodeXmlEntities = decode;

/** Vídeos do feed RSS do YouTube, do mais novo para o mais antigo, com a capa vertical dos Shorts. */
export function parseYoutubeFeed(xml: string, limit = 12): ShortFeedItem[] {
  const out: ShortFeedItem[] = [];
  for (const entry of xml.split("<entry>").slice(1)) {
    const id = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(entry)?.[1];
    if (!id) continue;
    const title = decode(
      /<title>([^<]*)<\/title>/.exec(entry)?.[1] ?? ""
    ).trim();
    out.push({
      image: `https://i.ytimg.com/vi/${id}/oardefault.jpg`,
      title,
      video: `https://www.youtube.com/shorts/${id}`,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Seis horas: depois disso o editor busca de novo ao abrir. */
export const SHORT_FEED_TTL_MS = 6 * 60 * 60 * 1000;

/** Precisa buscar (de novo) o feed deste canal? */
export function shortFeedStale(
  feed: Partial<ShortFeed> | undefined,
  channelId: string,
  now = Date.now()
): boolean {
  if (!channelId) return false;
  if (!feed || feed.channel !== channelId) return true;
  const at = Date.parse(feed.at ?? "");
  return Number.isNaN(at) || now - at > SHORT_FEED_TTL_MS;
}
