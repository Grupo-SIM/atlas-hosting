import {
  type ChannelVideo,
  type ChannelVideoKind,
  isChannelVideoKind,
  videoKey,
} from "../blocks/channel-videos.js";
import type { Site } from "../model/index.js";
import { setTheme, updatePost } from "./site-ops.js";
import { placeVideo } from "./video-places.js";

/**
 * Robô de vídeos: regras que o cliente cria no botão "Vídeos" → "Automático" ("todo vídeo novo do canal vira notícia
 * em destaque na aba X, publicada ou em rascunho"). Uma rota agendada do Atlas busca os vídeos do canal e chama
 * `runVideoBot`; esta parte é pura (sem rede), para testar e para o editor mostrar as regras.
 *
 * Cada notícia do robô sai marcada com `origem` (`video:<id do vídeo>`): é assim que o salvar do editor a mantém mesmo
 * com o editor aberto (como os posts da Produção de Conteúdo) e que o mesmo vídeo nunca entra duas vezes.
 */
export interface VideoBotRule {
  id: string;
  /** De qual lista do canal: vídeos, Shorts ou lives. */
  kind: ChannelVideoKind;
  /** Notícia em destaque (`full`) ou na lista (`small`). */
  layout: "full" | "small";
  on: boolean;
  /** Só vídeos publicados depois disto (ISO): ligar a regra não importa o canal inteiro de uma vez. */
  since: string;
  status: "draft" | "published";
  /** `cat:<id>` ou `page:<id>`, como no "Novo post". */
  target: string;
  withText: boolean;
}

export interface VideoBotRun {
  /** Títulos das notícias criadas na última vez que o robô achou vídeo novo. */
  added: string[];
  at: string;
  error?: string;
}

export interface VideoBot {
  /** Última passada com novidade (ou erro), para o editor mostrar. */
  last?: VideoBotRun;
  rules: VideoBotRule[];
  /** Vídeos que o robô já tratou (mesmo que a notícia tenha sido apagada depois): não voltam. */
  seen: string[];
}

const SEEN_MAX = 500;

/** Canal do YouTube do site (botão "Vídeos"), guardado no tema (`theme.videoChannel`, JSON). */
export function readVideoChannel(theme: Record<string, string>): {
  id: string;
  input: string;
  name: string;
} {
  try {
    const raw = JSON.parse(theme.videoChannel || "{}") as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" ? v : "");
    return { id: text(raw.id), input: text(raw.input), name: text(raw.name) };
  } catch {
    return { id: "", input: "", name: "" };
  }
}

/** Prefixo da `origem` das notícias criadas pelo robô. */
export const VIDEO_ORIGIN_PREFIX = "video:";

export const isVideoBotPost = (post: { origem?: { pdc: string } }) =>
  Boolean(post.origem?.pdc.startsWith(VIDEO_ORIGIN_PREFIX));

/** Regras do robô guardadas no tema (`theme.videoBot`, JSON). Valores estranhos viram o padrão. */
export function readVideoBot(theme: Record<string, string>): VideoBot {
  let raw: Partial<VideoBot> = {};
  try {
    raw = JSON.parse(theme.videoBot || "{}") as Partial<VideoBot>;
  } catch {
    raw = {};
  }
  const rules = (Array.isArray(raw.rules) ? raw.rules : [])
    .filter(r => r && typeof r === "object" && isChannelVideoKind(String(r.kind)))
    .map(r => ({
      id: String(r.id || ""),
      kind: r.kind,
      layout: r.layout === "small" ? ("small" as const) : ("full" as const),
      on: r.on !== false,
      since: String(r.since || ""),
      status: r.status === "published" ? ("published" as const) : ("draft" as const),
      target: String(r.target || ""),
      withText: r.withText !== false,
    }))
    .filter(r => r.id && r.target);
  const seen = Array.isArray(raw.seen) ? raw.seen.map(String).slice(-SEEN_MAX) : [];
  const last =
    raw.last && typeof raw.last === "object"
      ? {
          added: Array.isArray(raw.last.added) ? raw.last.added.map(String).slice(0, 20) : [],
          at: String(raw.last.at ?? ""),
          ...(raw.last.error ? { error: String(raw.last.error).slice(0, 300) } : {}),
        }
      : undefined;
  return { ...(last ? { last } : {}), rules, seen };
}

/** `theme.videoBot` novo. */
export const writeVideoBot = (site: Site, bot: VideoBot): Site =>
  setTheme(site, {
    videoBot: JSON.stringify({ ...bot, seen: bot.seen.slice(-SEEN_MAX) }),
  });

/** As listas do canal que alguma regra ligada usa (o robô só busca essas). */
export function botKinds(bot: VideoBot): ChannelVideoKind[] {
  return [...new Set(bot.rules.filter(r => r.on).map(r => r.kind))];
}

export interface VideoBotResult {
  /** Notícias criadas, com o status (publicada ou rascunho). */
  added: { postId: string; status: "draft" | "published"; title: string }[];
  site: Site;
}

/**
 * Uma passada do robô: para cada regra ligada, cada vídeo da lista dela que saiu depois de a regra ser criada e que
 * ainda não entrou vira uma notícia. Vídeos do mais antigo para o mais novo (o mais novo fica no topo do site).
 */
export function runVideoBot(
  site: Site,
  videos: Partial<Record<ChannelVideoKind, ChannelVideo[]>>,
  now = new Date()
): VideoBotResult {
  const bot = readVideoBot(site.theme);
  const already = new Set(bot.seen);
  for (const post of site.posts)
    if (isVideoBotPost(post)) already.add(post.origem?.pdc.slice(VIDEO_ORIGIN_PREFIX.length) ?? "");

  let next = site;
  const added: VideoBotResult["added"] = [];
  const seen = [...bot.seen];
  for (const rule of bot.rules) {
    // Só notícias de categoria: elas sobrevivem ao salvar de um editor aberto (o bloco solto numa página, não).
    if (!(rule.on && rule.target.startsWith("cat:"))) continue;
    const since = Date.parse(rule.since);
    const fresh = (videos[rule.kind] ?? [])
      .filter(v => {
        const at = Date.parse(v.publishedAt);
        return !Number.isNaN(at) && !Number.isNaN(since) && at > since;
      })
      .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
    for (const video of fresh) {
      const key = videoKey(video.url);
      if (!key || already.has(key)) continue;
      already.add(key);
      seen.push(key);
      const res = placeVideo(next, video, [
        {
          kind: "post",
          layout: rule.layout,
          status: rule.status,
          target: rule.target,
          withText: rule.withText,
        },
      ]);
      if (!res.postId) continue;
      next = res.site;
      next = updatePost(next, res.postId, {
        origem: { em: now.toISOString(), pdc: `${VIDEO_ORIGIN_PREFIX}${key}` },
      });
      added.push({
        postId: res.postId,
        status: rule.status,
        title: video.title.trim() || "Vídeo",
      });
    }
  }
  if (!added.length) return { added, site };
  return {
    added,
    site: writeVideoBot(next, {
      last: { added: added.map(a => a.title), at: now.toISOString() },
      rules: bot.rules,
      seen,
    }),
  };
}
