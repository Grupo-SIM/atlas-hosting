/**
 * Capa do post (imagem, GIF ou vídeo) dentro da página do próprio post. Regra: o que foi posto no post aparece nele
 * (e, por isso, na prévia do "Novo post"). Exceções, para não repetir: o cabeçalho do post já mostra a capa, ou o
 * post começa com um vídeo (post de vídeo: a capa é a miniatura dele). O campo "Imagem de capa dentro do post" do
 * bloco "Conteúdo do post" ainda força (`yes`) ou esconde (`no`).
 */
import type { Block, Post, Site } from "../model/index.js";
import { isVideoFile, parseMediaSource } from "./youtube.js";

const find = (
  blocks: Block[],
  test: (b: Block) => boolean
): Block | undefined => {
  for (const b of blocks) {
    if (b.hidden) continue;
    if (test(b)) return b;
    const inner = find(b.children ?? [], test);
    if (inner) return inner;
  }
  return undefined;
};

/**
 * Blocos de página de post que já desenham a capa no topo (o cabeçalho padrão e os dos templates), e quando.
 * Com um deles no modelo dos posts, o "Conteúdo do post" não repete a capa.
 */
const COVER_BLOCKS: Record<
  string,
  (props: Record<string, unknown>) => boolean
> = {
  ddPostHead: p => p.showImage !== "no",
  hfPostHead: p => p.showImage !== "no",
  postHeader: p => p.showCover !== "no",
  sgPost: () => true,
  svPostBody: () => true,
  zyPostHead: p => p.showImage !== "no",
};

/** Algum bloco do modelo dos posts (fora o "Conteúdo do post") já mostra a capa? */
export const headerShowsCover = (site: Pick<Site, "postLayout">): boolean =>
  Boolean(
    find(site.postLayout ?? [], b => Boolean(COVER_BLOCKS[b.type]?.(b.props)))
  );

const isVideo = (src: unknown): boolean => {
  if (typeof src !== "string" || !src.trim()) return false;
  return isVideoFile(src) || parseMediaSource(src)?.kind === "embed";
};

/** O post começa com um vídeo (post feito pelo botão "Vídeos" ou pelo robô): a capa é a miniatura desse vídeo. */
export const postLeadsWithVideo = (post: Pick<Post, "blocks">): boolean => {
  const first = post.blocks?.[0];
  return Boolean(
    first && (isVideo(first.props?.media) || isVideo(first.props?.src))
  );
};

/**
 * A capa deste post pode aparecer no topo da página dele? Precisa existir e o post não pode começar com um vídeo
 * (aí a capa é a miniatura do vídeo, que já está logo abaixo). Usado pelos blocos de cabeçalho de post.
 */
export const showPostCover = (
  post: Pick<Post, "blocks" | "coverImage"> | undefined
): boolean =>
  Boolean(post?.coverImage?.trim()) && !postLeadsWithVideo(post as Post);

/** O bloco "Conteúdo do post" mostra a capa deste post no topo? */
export function contentShowsCover(
  site: Pick<Site, "postLayout">,
  post: Pick<Post, "blocks" | "coverImage"> | undefined,
  metaCover: string
): boolean {
  if (!post?.coverImage?.trim()) return false;
  if (metaCover === "no") return false;
  if (headerShowsCover(site)) return false;
  if (metaCover === "yes") return true;
  return !postLeadsWithVideo(post);
}

/**
 * A página do post mostra a capa (para o aviso do "Novo post")? Sim quando o cabeçalho mostra, ou quando há o
 * bloco "Conteúdo do post" sem a capa desligada.
 */
export function postPageShowsCover(site: Pick<Site, "postLayout">): boolean {
  if (headerShowsCover(site)) return true;
  const content = find(site.postLayout ?? [], b => b.type === "postContent");
  return Boolean(content && content.props.metaCover !== "no");
}
