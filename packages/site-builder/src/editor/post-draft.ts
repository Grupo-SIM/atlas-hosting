import { excerptCut, MEDIA_LINE } from "../blocks/helpers.js";
import { plainText } from "../blocks/post-share.js";
import { createBlock, newBlockId } from "../blocks/registry.js";
import {
  type Block,
  POST_CAPTION_MAX,
  POST_SUBTITLE_MAX,
  type Post,
  type Site,
} from "../model/index.js";
import { mediaLine } from "./rich-text.js";
import { addPostToPage, uniqueSlug, updatePost } from "./site-ops.js";
import {
  findBlock,
  insertBlock,
  removeBlock,
  updateBlockProps,
} from "./tree.js";

/**
 * Modal "Novo post": o post é livre (título, imagem, vídeo e texto, cada um opcional) e vai para uma **categoria**
 * (post de verdade, com página própria, nos cartões e listas do site) ou para uma **página** (bloco "Post" solto no
 * fim dela). O mesmo modal edita um post que a pessoa clicou na prévia.
 */
export interface PostDraft {
  /** Alinhamento do texto do post; vazio = justificado. */
  align?: TextAlign;
  /** Legenda da capa (embaixo dela, na página do post). */
  caption?: string;
  image: string;
  /** Modelo nas páginas com Manchete: foto completa (destaque, o padrão) ou foto pequena (card da lista). */
  layout?: PostLayout;
  /** Subtítulo (opcional): embaixo do título, antes da foto, na página do post. */
  subtitle?: string;
  /** `cat:<id da categoria>` (`cat:` = post sem categoria) ou `page:<id da página>`. */
  target: string;
  /** Texto no mini-markdown do site (`## título`, `**negrito**`…). */
  text: string;
  title: string;
  video: string;
}

export type PostLayout = "full" | "small";

/** Alinhamento do texto de um post (barra do texto do modal). Justificado é o padrão e não é guardado. */
export type TextAlign = "center" | "justify" | "left" | "right";

export const postTextAlign = (post: Pick<Post, "textAlign">): TextAlign =>
  post.textAlign ?? "justify";

/** O que vai para `Post.textAlign` (justificado = campo vazio). */
/** O que vai para `Post.coverCaption`: o texto limpo, e só com capa (sem capa, a legenda não tem onde ficar). */
export const storedCaption = (
  caption: string | undefined,
  cover: string | null
): string | undefined => {
  const text = (caption ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, POST_CAPTION_MAX);
  return cover && text ? text : undefined;
};

/** O que vai para `Post.subtitle`: o texto limpo, numa linha; vazio = sem subtítulo. */
export const storedSubtitle = (
  subtitle: string | undefined
): string | undefined =>
  (subtitle ?? "").replace(/\s+/g, " ").trim().slice(0, POST_SUBTITLE_MAX) ||
  undefined;

const storedAlign = (align: TextAlign | undefined): Post["textAlign"] =>
  align === "center" || align === "left" || align === "right"
    ? align
    : undefined;

/** O site tem Manchete (destaque + fotos) em alguma página? Só aí o modelo do post faz diferença. */
export function hasFront(site: Site): boolean {
  const find = (blocks: Block[]): boolean =>
    blocks.some(b => b.type === "newsFront" || find(b.children ?? []));
  return site.pages.some(p => find(p.blocks));
}

/** Endereço da página com a Manchete (onde o post entra em destaque ou na lista); `null` = o site não tem. */
export function frontPath(site: Site): string | null {
  const find = (blocks: Block[]): boolean =>
    blocks.some(b => b.type === "newsFront" || find(b.children ?? []));
  const page = site.pages.find(p => find(p.blocks));
  return page ? (page.slug ? `/${page.slug}/` : "/") : null;
}

/** O que o modal está editando: um post do site, um bloco "Post" de uma página, ou nada (post novo). */
export type PostEditing =
  | { id: string; kind: "block" }
  | { id: string; kind: "post" }
  | null;

export const EMPTY_DRAFT: PostDraft = {
  image: "",
  target: "",
  text: "",
  title: "",
  video: "",
};

export const isCategoryTarget = (target: string) => target.startsWith("cat:");

/** Destinos do post: as categorias (se o site tem posts) e as páginas (menos a 404). */
export function postTargets(site: Site): {
  categories: { label: string; value: string }[];
  pages: { label: string; value: string }[];
} {
  const blog = site.postLayout.length > 0;
  return {
    categories: blog
      ? site.categories.length
        ? site.categories.map(c => ({ label: c.name, value: `cat:${c.id}` }))
        : [{ label: "Posts do site", value: "cat:" }]
      : [],
    pages: site.pages
      .filter(p => p.slug !== "404")
      .map(p => ({ label: p.title || p.slug, value: `page:${p.id}` })),
  };
}

export { plainText };

/** O que falta para salvar, ou `null`. Post de categoria precisa de título (é o nome dele nos cartões e no endereço). */
export function draftError(draft: PostDraft, site: Site): string | null {
  const { categories, pages } = postTargets(site);
  if (![...categories, ...pages].some(o => o.value === draft.target))
    return "Escolha onde o post aparece.";
  const has = [draft.title, draft.image, draft.video, draft.text].some(v =>
    v.trim()
  );
  if (!has)
    return "Escreva ou envie alguma coisa: título, imagem, vídeo ou texto.";
  if (isCategoryTarget(draft.target) && !draft.title.trim())
    return "Dê um título ao post: é o nome dele nos cartões e no endereço.";
  if (
    !isCategoryTarget(draft.target) &&
    draft.image.trim() &&
    draft.video.trim()
  )
    return "No post solto numa página cabe uma mídia só: escolha a imagem ou o vídeo.";
  return null;
}

/** Corpo de um post criado pelo modal: um bloco "Post" com o vídeo e o texto (a imagem é a capa do post). */
function bodyOf(draft: PostDraft, keepId?: string): Block[] {
  if (!(draft.text.trim() || draft.video.trim())) return [];
  const block = createBlock("postItem");
  if (keepId) block.id = keepId;
  block.props = {
    ...block.props,
    description: draft.text.trim(),
    media: draft.video.trim(),
    title: "",
  };
  return [block];
}

/** O corpo do post é simples (vazio ou um bloco de texto/Post), então o modal pode editá-lo sem perder nada? */
export function simpleBody(post: Post): boolean {
  return (
    post.blocks.length === 0 ||
    (post.blocks.length === 1 &&
      (post.blocks[0]?.type === "postItem" ||
        post.blocks[0]?.type === "text") &&
      !post.blocks[0]?.children?.length)
  );
}

/** Os campos do modal a partir de um post do site. */
export function draftFromPost(post: Post): PostDraft {
  const first = post.blocks[0];
  const text =
    first?.type === "postItem"
      ? String(first.props.description ?? "")
      : first?.type === "text"
        ? String(first.props.text ?? "")
        : "";
  return {
    image: post.coverImage ?? "",
    subtitle: post.subtitle ?? "",
    target: `cat:${post.categoryId ?? ""}`,
    text: simpleBody(post) ? text : "",
    title: post.title,
    video:
      simpleBody(post) && first?.type === "postItem"
        ? String(first.props.media ?? "")
        : "",
  };
}

/** Os campos do modal a partir de um bloco "Post" de uma página. */
export function draftFromBlock(site: Site, id: string): PostDraft | null {
  const block = findBlock(site, id);
  const page = site.pages.find(p => p.blocks.some(b => b.id === id));
  if (!(block && page) || block.type !== "postItem") return null;
  const media = String(block.props.media ?? "");
  const video =
    /youtu|vimeo|instagram|tiktok|\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(media);
  return {
    image: video ? "" : media,
    target: `page:${page.id}`,
    text: String(block.props.description ?? ""),
    title: String(block.props.title ?? ""),
    video: video ? media : "",
  };
}

export interface AppliedDraft {
  /** Para onde o editor vai depois de salvar (a página do post ou a página com o bloco). */
  path: string;
  /** A lista em que o post aparece (a categoria ou a página), para a prévia "onde aparece". */
  listPath: string;
  /** Bloco a selecionar no canvas (post solto numa página). */
  selectId?: string;
  site: Site;
  /** Id do post (categoria) ou do bloco (página) salvo. */
  id: string;
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Aplica o rascunho ao site: cria ou atualiza o post (categoria) ou o bloco "Post" (página). `newId` fixa o id do
 * que for criado (a prévia usa um id estável, que não muda a cada tecla). Sem destino válido, devolve `null`.
 */
export function applyDraft(
  site: Site,
  draft: PostDraft,
  editing: PostEditing,
  newId?: string
): AppliedDraft | null {
  if (isCategoryTarget(draft.target)) {
    const categoryId = draft.target.slice(4) || null;
    const category = site.categories.find(c => c.id === categoryId);
    const listPath = category ? `/category/${category.slug}/` : "/";
    const title = draft.title.trim();
    const coverImage = draft.image.trim() || null;
    const excerpt = excerptCut(plainText(draft.text));
    if (editing?.kind === "post") {
      const post = site.posts.find(p => p.id === editing.id);
      if (!post) return null;
      // O endereço do post não muda ao editar (links e buscadores já apontam para ele).
      const patch: Partial<Post> = {
        categoryId,
        coverCaption: storedCaption(draft.caption, coverImage),
        coverImage,
        title,
      };
      if (draft.subtitle !== undefined)
        patch.subtitle = storedSubtitle(draft.subtitle);
      if (simpleBody(post)) {
        patch.blocks = bodyOf(draft, post.blocks[0]?.id);
        patch.excerpt = excerpt;
      }
      return {
        id: post.id,
        listPath,
        path: `/${post.slug}/`,
        site: updatePost(site, post.id, patch),
      };
    }
    const next = structuredClone(site);
    const post: Post = {
      blocks: bodyOf(draft),
      categoryId,
      ...(storedCaption(draft.caption, coverImage)
        ? { coverCaption: storedCaption(draft.caption, coverImage) }
        : {}),
      coverImage,
      excerpt,
      id: newId ?? `post-${newBlockId()}`,
      ...(draft.layout === "small" ? { layout: "small" as const } : {}),
      ...(storedAlign(draft.align)
        ? { textAlign: storedAlign(draft.align) }
        : {}),
      publishedAt: today(),
      slug: uniqueSlug(next, title || "post"),
      status: "published",
      ...(storedSubtitle(draft.subtitle)
        ? { subtitle: storedSubtitle(draft.subtitle) }
        : {}),
      title,
    };
    next.posts.unshift(post);
    return { id: post.id, listPath, path: `/${post.slug}/`, site: next };
  }

  const pageId = draft.target.slice(5);
  const page = site.pages.find(p => p.id === pageId);
  if (!page) return null;
  const path = page.slug ? `/${page.slug}/` : "/";
  const media = draft.video.trim() || draft.image.trim();
  const props = {
    description: draft.text.trim(),
    media,
    title: draft.title.trim(),
  };
  if (editing?.kind === "block") {
    const onPage = page.blocks.some(b => b.id === editing.id);
    // Mudou de página: sai da antiga e entra no fim da nova.
    if (!onPage) {
      const old = findBlock(site, editing.id);
      if (!old) return null;
      const moved = insertBlock(
        removeBlock(site, editing.id),
        `page:${pageId}`,
        "postItem"
      );
      const withProps = updateBlockProps(moved.site, moved.id, {
        ...old.props,
        ...props,
      });
      return {
        id: moved.id,
        listPath: path,
        path,
        selectId: moved.id,
        site: withProps,
      };
    }
    return {
      id: editing.id,
      listPath: path,
      path,
      selectId: editing.id,
      site: updateBlockProps(site, editing.id, props),
    };
  }
  const format = media
    ? draft.video.trim()
      ? props.description
        ? "text-video"
        : "video"
      : props.description
        ? "text-image"
        : "image"
    : "text";
  const res = addPostToPage(site, {
    description: props.description,
    format,
    media,
    pageId,
    title: props.title,
  });
  if (res.site === site) return null;
  let out = res.site;
  let id = res.id;
  if (newId) {
    const block = findBlock(out, res.id);
    if (block) block.id = newId;
    id = newId;
  }
  // Post só com título: o formato "text" guardaria a descrição vazia, e o título já vai junto.
  out = updateBlockProps(out, id, props);
  return { id, listPath: path, path, selectId: id, site: out };
}

// ——— Conteúdo dentro de um post (ou de uma página sem categorias) ———

export type MediaKind = "image" | "none" | "video";

/** Um conteúdo do post: título, uma mídia (imagem ou vídeo, opcional) e texto. */
export interface ContentDraft {
  /** Alinhamento do texto (só no post novo de categoria); vazio = justificado. */
  align?: TextAlign;
  /** Legenda da imagem de capa. */
  caption?: string;
  media: string;
  mediaKind: MediaKind;
  /** Subtítulo do post novo de categoria (embaixo do título). */
  subtitle?: string;
  text: string;
  title: string;
}

export const EMPTY_CONTENT: ContentDraft = {
  media: "",
  mediaKind: "none",
  text: "",
  title: "",
};

/** Onde o conteúdo mora: no corpo de um post ou na lista de blocos de uma página. */
export type ContentHost =
  | { id: string; kind: "page" }
  | { id: string; kind: "post" };

const VIDEO_LIKE =
  /youtu|vimeo|instagram|tiktok|\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;

export const mediaKindOf = (src: string): MediaKind =>
  src.trim() ? (VIDEO_LIKE.test(src) ? "video" : "image") : "none";

/** Tipos de bloco que o modal edita, e quais campos cada um tem. */
export const CONTENT_FIELDS: Record<
  string,
  { media: boolean; text: boolean; title: boolean }
> = {
  heading: { media: false, text: false, title: true },
  image: { media: true, text: false, title: false },
  postItem: { media: true, text: true, title: true },
  text: { media: false, text: true, title: false },
};

/** Os campos do modal a partir de um bloco do conteúdo (`null` = tipo que o modal não edita). */
export function contentFromBlock(block: Block): ContentDraft | null {
  const p = block.props;
  const media =
    block.type === "postItem"
      ? String(p.media ?? "")
      : block.type === "image"
        ? String(p.src ?? "")
        : "";
  if (!CONTENT_FIELDS[block.type]) return null;
  return {
    media,
    mediaKind: mediaKindOf(media),
    text:
      block.type === "postItem"
        ? String(p.description ?? "")
        : block.type === "text"
          ? String(p.text ?? "")
          : "",
    title:
      block.type === "postItem"
        ? String(p.title ?? "")
        : block.type === "heading"
          ? String(p.text ?? "")
          : "",
  };
}

/** O que falta para salvar o conteúdo, ou `null`. */
export function contentError(c: ContentDraft): string | null {
  const media = c.mediaKind === "none" ? "" : c.media.trim();
  if (!(c.title.trim() || c.text.trim() || media))
    return "Escreva ou envie alguma coisa: título, imagem, vídeo ou texto.";
  if (c.mediaKind !== "none" && !media)
    return c.mediaKind === "video"
      ? "Envie o vídeo ou cole o link dele (ou escolha Nenhuma mídia)."
      : "Envie a imagem (ou escolha Nenhuma mídia).";
  return null;
}

const blocksOf = (site: Site, host: ContentHost): Block[] | undefined =>
  host.kind === "post"
    ? site.posts.find(p => p.id === host.id)?.blocks
    : site.pages.find(p => p.id === host.id)?.blocks;

/**
 * Cria (no fim) ou atualiza (`blockId`) um conteúdo do post ou da página. Conteúdo novo é um bloco "Post" (título,
 * mídia e texto); um bloco que já existe guarda só os campos que o tipo dele tem. `newId` fixa o id do bloco novo
 * (prévia). Devolve o site novo e o id do bloco, ou `null`.
 */
export function applyContent(
  site: Site,
  host: ContentHost,
  content: ContentDraft,
  blockId: string | null,
  newId?: string
): { id: string; site: Site } | null {
  const media = content.mediaKind === "none" ? "" : content.media.trim();
  const next = structuredClone(site);
  const list = blocksOf(next, host);
  if (!list) return null;
  if (blockId) {
    const block = list.find(b => b.id === blockId);
    const fields = block ? CONTENT_FIELDS[block.type] : undefined;
    if (!(block && fields)) return null;
    if (block.type === "postItem")
      block.props = {
        ...block.props,
        description: content.text.trim(),
        media,
        title: content.title.trim(),
      };
    else if (block.type === "text")
      block.props = { ...block.props, text: content.text.trim() };
    else if (block.type === "heading")
      block.props = { ...block.props, text: content.title.trim() };
    else if (block.type === "image")
      block.props = { ...block.props, src: media };
    return { id: block.id, site: next };
  }
  const block = createBlock("postItem");
  if (newId) block.id = newId;
  block.props = {
    ...block.props,
    description: content.text.trim(),
    media,
    title: content.title.trim(),
  };
  list.push(block);
  // Post sem resumo ganha o do primeiro texto (aparece nos cartões).
  if (host.kind === "post") {
    const post = next.posts.find(p => p.id === host.id);
    if (post && !post.excerpt.trim() && content.text.trim())
      post.excerpt = excerptCut(plainText(content.text));
  }
  return { id: block.id, site: next };
}

/** Tira um conteúdo do post ou da página. */
export function removeContent(
  site: Site,
  host: ContentHost,
  blockId: string
): Site {
  const next = structuredClone(site);
  const list = blocksOf(next, host);
  const at = list?.findIndex(b => b.id === blockId) ?? -1;
  if (!list || at < 0) return site;
  list.splice(at, 1);
  return next;
}

// ——— Editar o próprio post (modal: entrou num post da prévia) ———

/**
 * O corpo do post como um texto só, para o editor de texto do modal: blocos "Texto" viram parágrafos, "Título" vira
 * `## ` (ou `### ` nos níveis menores) e um bloco "Post" com vídeo vira o vídeo do post. `null` quando o corpo tem
 * algo que o texto não representa (imagem no meio, galeria, bloco com filhos…): aí o texto se edita no editor.
 */
export function bodyToText(
  blocks: Block[]
): { text: string; video: string } | null {
  const parts: string[] = [];
  let video = "";
  for (const b of blocks) {
    if (b.children?.length) return null;
    const p = b.props;
    if (b.type === "text") {
      const t = String(p.text ?? "").trim();
      if (t) parts.push(t);
    } else if (b.type === "heading") {
      const t = String(p.text ?? "").trim();
      if (t)
        parts.push(
          `${p.level === "h1" || p.level === "h2" || !p.level ? "##" : "###"} ${t}`
        );
      const sub = String(p.subtitle ?? "").trim();
      if (sub) parts.push(sub);
    } else if (b.type === "image") {
      // Imagem do corpo vira mídia no meio do texto; com link próprio, fica no editor (o texto não guarda o link).
      const src = String(p.src ?? "").trim();
      if (String(p.url ?? "").trim()) return null;
      if (src) parts.push(mediaLine(src, String(p.alt ?? "")));
    } else if (b.type === "postItem") {
      const media = String(p.media ?? "").trim();
      if (media) {
        if (video || mediaKindOf(media) !== "video") return null;
        video = media;
      }
      const title = String(p.title ?? "").trim();
      if (title) parts.push(`## ${title}`);
      const d = String(p.description ?? "").trim();
      if (d) parts.push(d);
    } else return null;
  }
  return { text: parts.join("\n\n"), video };
}

/** O texto do modal de volta para blocos do corpo: o vídeo (se houver) no começo, "Título" e "Texto" na ordem. */
export function textToBody(text: string, video: string): Block[] {
  const blocks: Block[] = [];
  if (video.trim()) {
    const b = createBlock("postItem");
    b.props = { ...b.props, description: "", media: video.trim(), title: "" };
    blocks.push(b);
  }
  let buffer: string[] = [];
  const flush = () => {
    if (!buffer.length) return;
    const b = createBlock("text");
    b.props = { ...b.props, text: buffer.join("\n\n") };
    blocks.push(b);
    buffer = [];
  };
  for (const part of text
    .split(/\n{2,}/)
    .map(t => t.trim())
    .filter(Boolean)) {
    // Imagem sozinha no parágrafo volta a ser bloco "Imagem"; vídeo fica no texto (desenhado com controles).
    const media = MEDIA_LINE.exec(part);
    if (media && !media[3] && mediaKindOf(media[2] ?? "") === "image") {
      flush();
      const b = createBlock("image");
      b.props = {
        ...b.props,
        alt: media[1] ?? "",
        src: media[2] ?? "",
        url: "",
      };
      blocks.push(b);
      continue;
    }
    const h = /^(#{2,3})\s+([^\n]+)$/.exec(part);
    if (!h) {
      buffer.push(part);
      continue;
    }
    flush();
    const b = createBlock("heading");
    b.props = {
      ...b.props,
      align: "left",
      level: h[1] === "##" ? "h2" : "h3",
      subtitle: "",
      text: (h[2] ?? "").trim(),
    };
    blocks.push(b);
  }
  flush();
  return blocks;
}

/** Os campos do modal ao editar um post: dados, mídia (capa ou vídeo) e o texto inteiro do corpo. */
export interface PostForm {
  align: TextAlign;
  /** Legenda da capa. */
  caption: string;
  category: string;
  layout: PostLayout;
  media: string;
  mediaKind: MediaKind;
  /** Subtítulo (embaixo do título); vazio = sem. */
  subtitle: string;
  text: string;
  /** O corpo virou texto (dá para editar aqui); falso = o texto se edita no editor. */
  textEditable: boolean;
  title: string;
}

export function postToForm(post: Post): PostForm {
  const body = bodyToText(post.blocks);
  const cover = post.coverImage ?? "";
  // A capa é só a foto dos cartões; vídeo (e fotos) do conteúdo ficam no texto, como mídia no lugar deles.
  const video = body?.video ? mediaLine(body.video, "") : "";
  return {
    align: postTextAlign(post),
    caption: post.coverCaption ?? "",
    category: `cat:${post.categoryId ?? ""}`,
    layout: post.layout === "small" ? "small" : "full",
    media: cover,
    mediaKind: cover ? "image" : "none",
    subtitle: post.subtitle ?? "",
    text: [video, body?.text ?? ""].filter(Boolean).join("\n\n"),
    textEditable: body !== null,
    title: post.title,
  };
}

/** O que falta para salvar o post, ou `null`. */
export function postFormError(form: PostForm): string | null {
  if (!form.title.trim()) return "Dê um título ao post.";
  if (form.mediaKind !== "none" && !form.media.trim())
    return form.mediaKind === "video"
      ? "Envie o vídeo ou cole o link dele (ou escolha Nenhuma mídia)."
      : "Envie a imagem (ou escolha Nenhuma mídia).";
  return null;
}

/**
 * Grava o formulário no post: título, categoria, modelo e capa; com o texto editável, o corpo é refeito a partir do
 * texto (e do vídeo). Vídeo escolhido mantém a capa que o post já tinha (ela aparece nos cartões). O endereço não muda.
 */
export function applyPostForm(
  site: Site,
  postId: string,
  form: PostForm
): Site {
  const post = site.posts.find(p => p.id === postId);
  if (!post) return site;
  const media = form.media.trim();
  const coverImage =
    form.mediaKind === "image"
      ? media || null
      : form.mediaKind === "none"
        ? null
        : post.coverImage;
  const patch: Partial<Post> = {
    categoryId: form.category.slice(4) || null,
    coverCaption: storedCaption(form.caption, coverImage),
    coverImage,
    layout: form.layout === "small" ? "small" : undefined,
    subtitle: storedSubtitle(form.subtitle),
    textAlign: storedAlign(form.align),
    title: form.title.trim(),
  };
  if (form.textEditable) {
    patch.blocks = textToBody(
      form.text,
      form.mediaKind === "video" ? media : ""
    );
    if (!post.excerpt.trim()) patch.excerpt = excerptCut(plainText(form.text));
  }
  return updatePost(site, postId, patch);
}
