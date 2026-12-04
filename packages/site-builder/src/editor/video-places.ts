import {
  adManagerOf,
  postSlotId,
  serializeAdManager,
} from "../blocks/ad-manager.js";
import {
  AD_KEYS,
  AD_NAMES,
  type AdItem,
  type AdKey,
  globalAds,
  POST_AD_KEYS,
  POST_AD_NAMES,
  type PostAdKey,
  postAdMedia,
  withAdConfig,
} from "../blocks/ads.js";
import {
  type ChannelVideo,
  videoKey,
  youtubeThumb,
} from "../blocks/channel-videos.js";
import { isGifFile, parseYouTubeVideoId } from "../blocks/youtube.js";
import type { Block, Site } from "../model/index.js";
import {
  applyDraft,
  hasFront,
  type PostLayout,
  postTargets,
} from "./post-draft.js";
import { setTheme, updatePost } from "./site-ops.js";
import { allRoots, findBlock, updateBlockProps } from "./tree.js";

/**
 * Botão "Vídeos" do editor: um vídeo (do canal do YouTube ou um link colado) vai para um ou mais lugares do site de
 * uma vez — post (em destaque ou na lista), "Vídeos curtos" e anúncios. Funções puras: o modal e a Atlas IA usam.
 */
export type VideoPlace =
  | {
      kind: "post";
      /** Em destaque (foto completa na Manchete) ou na lista (foto pequena). */
      layout: PostLayout;
      status: "draft" | "published";
      /** `cat:<id>` (post de categoria) ou `page:<id>` (bloco Post numa página), como no "Novo post". */
      target: string;
      /** Leva a descrição do vídeo como texto do post. */
      withText: boolean;
    }
  | { blockId: string; kind: "short" }
  | { kind: "ad"; slot: AdKey | PostAdKey };

export interface ShortsOption {
  /** O bloco puxa sozinho do canal do YouTube: vídeo colocado à mão não aparece nele. */
  auto: boolean;
  /** "Título do bloco · Página" (para listas e para a IA). */
  label: string;
  /** Onde o bloco está ("Início", "Esporte", "Páginas de categoria"…). */
  place: string;
  /** Título do bloco ("Vídeos curtos", "Em vídeo"…). */
  title: string;
  value: string;
}

export interface VideoPlaceOptions {
  ads: { label: string; value: AdKey | PostAdKey }[];
  /** O site tem Manchete: aí "em destaque" e "na lista" fazem diferença. */
  front: boolean;
  /** Destinos de post (categorias e páginas), como no "Novo post". */
  posts: { label: string; value: string }[];
  shorts: ShortsOption[];
}

function rootLabel(site: Site, root: string): string {
  if (root === "header") return "Cabeçalho";
  if (root === "footer") return "Rodapé";
  if (root === "postLayout") return "Layout dos posts";
  if (root === "categoryLayout") return "Páginas de categoria";
  if (root.startsWith("page:")) {
    const page = site.pages.find(p => `page:${p.id}` === root);
    return page ? page.title || page.slug || "Início" : "Página";
  }
  const post = site.posts.find(p => `post:${p.id}` === root);
  return post ? `Post "${post.title}"` : "Post";
}

const walk = (blocks: Block[]): Block[] =>
  blocks.flatMap(b => [b, ...walk(b.children ?? [])]);

/** Os blocos "Vídeos curtos" do site, com o lugar de cada um. */
function shortsBlocks(
  site: Site
): { block: Block; label: string; place: string; title: string }[] {
  const out: { block: Block; label: string; place: string; title: string }[] =
    [];
  for (const [root, blocks] of allRoots(site))
    for (const block of walk(blocks))
      if (block.type === "shortVideos") {
        const title = String(block.props.title ?? "") || "Vídeos curtos";
        const place = rootLabel(site, root);
        out.push({ block, label: `${title} · ${place}`, place, title });
      }
  return out;
}

const shortsAuto = (block: Block) => block.props.source === "youtube";

export function videoPlaceOptions(site: Site): VideoPlaceOptions {
  const targets = postTargets(site);
  const withPosts = site.posts.length > 0 || site.postLayout.length > 0;
  return {
    ads: [
      ...AD_KEYS.map(value => ({ label: AD_NAMES[value], value })),
      ...(withPosts
        ? POST_AD_KEYS.map(value => ({ label: POST_AD_NAMES[value], value }))
        : []),
    ],
    front: hasFront(site),
    // Site com categorias: o post vai para uma delas (como no "Novo post"); sem categorias, para uma página.
    posts: targets.categories.length ? targets.categories : targets.pages,
    shorts: shortsBlocks(site).map(({ block, label, place, title }) => ({
      auto: shortsAuto(block),
      label,
      place,
      title,
      value: block.id,
    })),
  };
}

const adItemsOf = (site: Site, slot: AdKey | PostAdKey): AdItem[] =>
  (slot === "postInline" || slot === "postSide"
    ? postAdMedia(site.theme)[slot]
    : globalAds(site.theme)[slot as AdKey]
  ).items;

const adLabel = (slot: AdKey | PostAdKey) =>
  slot === "postInline" || slot === "postSide"
    ? POST_AD_NAMES[slot]
    : AD_NAMES[slot as AdKey];

/** Onde o vídeo já está no site (para o modal avisar e não duplicar sem querer). */
export function videoUsage(site: Site, url: string): string[] {
  const key = videoKey(url);
  if (!key) return [];
  const has = (value: unknown) => JSON.stringify(value ?? "").includes(key);
  const out: string[] = [];
  for (const post of site.posts)
    if (has(post.blocks)) out.push(`Post "${post.title}"`);
  for (const page of site.pages)
    for (const block of walk(page.blocks))
      if (block.type === "postItem" && has(block.props.media))
        out.push(`Post na página ${page.title || "Início"}`);
  for (const { block, label } of shortsBlocks(site))
    if (has(block.props.items)) out.push(label);
  for (const slot of [...AD_KEYS, ...POST_AD_KEYS])
    if (adItemsOf(site, slot).some(i => has(i.src)))
      out.push(`Anúncio: ${adLabel(slot)}`);
  return out;
}

/** Descrição do vídeo como texto do post: parágrafos limpos e no máximo ~4 mil caracteres. */
export function descriptionText(description: string): string {
  const clean = description
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(l => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (clean.length <= 4000) return clean;
  const cut = clean.slice(0, 4000);
  const end = cut.lastIndexOf("\n\n");
  return `${(end > 1000 ? cut.slice(0, end) : cut).trim()}…`;
}

/** Capa do vídeo no "Vídeos curtos": a vertical no YouTube (Shorts), senão a que o vídeo tem. */
const shortImage = (video: ChannelVideo) => {
  const id = parseYouTubeVideoId(video.url);
  return id && video.vertical ? youtubeThumb(id, "oardefault") : video.image;
};

export interface PlacedVideo {
  /** O que foi feito, uma frase por lugar (para o aviso e o histórico). */
  done: string[];
  /** Post criado: id (o robô marca a origem nele) e endereço (para abrir no editor). */
  postId?: string;
  postPath?: string;
  /** Lugares que não deu para usar, com o motivo. */
  skipped: string[];
  site: Site;
}

/** Coloca o vídeo em cada lugar escolhido. Lugar que não existe mais é pulado (e dito em `skipped`). */
export function placeVideo(
  site: Site,
  video: ChannelVideo,
  places: VideoPlace[]
): PlacedVideo {
  let next = site;
  const done: string[] = [];
  const skipped: string[] = [];
  let postPath: string | undefined;
  let postId: string | undefined;
  const title = video.title.trim() || "Vídeo";
  // GIF não é vídeo para tocar: no post vira a imagem de capa; nos Vídeos curtos, a imagem do cartão.
  const gif = isGifFile(video.url);

  for (const place of places) {
    if (place.kind === "post") {
      const applied = applyDraft(
        next,
        {
          image: gif ? video.image || video.url : video.image,
          layout: place.layout,
          target: place.target,
          text: place.withText ? descriptionText(video.description) : "",
          title,
          video: gif ? "" : video.url,
        },
        null
      );
      if (!applied) {
        skipped.push("Post: a categoria ou página escolhida não existe mais.");
        continue;
      }
      next = applied.site;
      if (place.status === "draft" && place.target.startsWith("cat:"))
        next = updatePost(next, applied.id, { status: "draft" });
      postPath ??= applied.path;
      postId ??= applied.id;
      done.push(
        place.status === "draft"
          ? `Post em rascunho "${title}"`
          : `Post "${title}"${place.layout === "small" ? " (na lista)" : ""}`
      );
      continue;
    }

    if (place.kind === "short") {
      const block = findBlock(next, place.blockId);
      if (block?.type !== "shortVideos") {
        skipped.push("Vídeos curtos: o bloco não existe mais.");
        continue;
      }
      const items = Array.isArray(block.props.items)
        ? (block.props.items as Record<string, unknown>[])
        : [];
      next = updateBlockProps(next, block.id, {
        items: [
          {
            duration: "",
            image: gif ? video.image || video.url : shortImage(video),
            title,
            url: video.url,
            video: gif ? "" : video.url,
          },
          ...items,
        ],
      });
      done.push(
        shortsAuto(block)
          ? "Vídeos curtos (guardado: o bloco mostra os do canal enquanto puxar do YouTube)"
          : "Vídeos curtos"
      );
      continue;
    }

    // Site no gerenciador de anúncios: o vídeo vira um anúncio do tipo daquela posição (o que tem o espaço de
    // dentro do post, ou o primeiro tipo do formato).
    const manager = adManagerOf(next.theme);
    if (manager) {
      const slot = place.slot;
      const format =
        slot === "postInline"
          ? "texto"
          : slot === "postSide"
            ? "quadrado"
            : slot === "banner"
              ? "faixa"
              : "lateral";
      const t =
        (slot === "postInline" || slot === "postSide"
          ? manager.types.find(x => x.slots.includes(postSlotId(slot)))
          : undefined) ?? manager.types.find(x => x.format === format);
      if (!t) {
        skipped.push(
          `Anúncio: ${adLabel(slot)} (não há tipo de espaço desse formato; crie um em Anúncios → Organizar tipos de espaço)`
        );
        continue;
      }
      next = setTheme(next, {
        adManager: serializeAdManager({
          ...manager,
          ads: [
            ...manager.ads,
            {
              active: true,
              format: t.format,
              id: `a${Date.now().toString(36)}${manager.ads.length}`,
              link: "",
              mode: "grupo",
              name: title.slice(0, 80),
              pages: [],
              pagesMode: "all",
              slotId: null,
              src: video.url,
              typeId: t.id,
            },
          ],
        }),
      });
      done.push(`Anúncio: ${t.name}`);
      continue;
    }
    const items = adItemsOf(next, place.slot);
    next = setTheme(next, {
      adsConfig: withAdConfig(next.theme, place.slot, {
        items: [...items, { link: "", pages: [], src: video.url }],
      }),
    });
    done.push(`Anúncio: ${adLabel(place.slot)}`);
  }

  return { done, postId, postPath, site: next, skipped };
}
