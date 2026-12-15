/**
 * Divulgação de um post: a capa, o primeiro parágrafo e o texto pronto para mandar no WhatsApp (barra "Divulgar"
 * na página do post no editor) — e a mesma capa e resumo na prévia do link (`og:image` / `og:description` do site
 * publicado).
 */
import type { Block, Post } from "../model/index.js";
import { excerptCut, MEDIA_LINE } from "./helpers.js";
import { parseYouTubeVideoId } from "./youtube.js";

/** Texto corrido do mini-markdown (para o resumo do post nos cartões). */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)\s]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/^#{2,3}\s+/gm, "")
    .replace(/^•\s+/gm, "")
    .replace(/\*\*\*|\*\*|\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Textos do corpo do post, na ordem (blocos "Post" e "Texto"; subtítulos e imagens ficam de fora). */
function bodyTexts(blocks: Block[], out: string[] = []): string[] {
  for (const b of blocks) {
    if (b.hidden) continue;
    const text =
      b.type === "postItem"
        ? b.props.description
        : b.type === "text"
          ? b.props.text
          : null;
    if (typeof text === "string" && text.trim()) out.push(text);
    if (b.children?.length) bodyTexts(b.children, out);
  }
  return out;
}

/** Primeiro parágrafo do texto do post, sem formatação; sem texto, o resumo do post. */
export function postLead(post: Pick<Post, "blocks" | "excerpt">): string {
  for (const text of bodyTexts(post.blocks ?? [])) {
    for (const line of text.split(/\n/)) {
      const raw = line.trim();
      if (!raw || /^#{2,3}\s/.test(raw) || MEDIA_LINE.test(raw)) continue;
      const plain = plainText(raw);
      if (plain) return plain;
    }
  }
  return plainText(post.excerpt ?? "");
}

/** Resumo para a prévia do link: o resumo do post ou, sem ele, o começo do primeiro parágrafo. */
export function postSummary(post: Pick<Post, "blocks" | "excerpt">): string {
  return excerptCut(plainText(post.excerpt ?? "") || postLead(post));
}

/**
 * Imagem que representa o post fora do site (prévia do link, "Copiar capa"): a capa, sem a marca do ponto do
 * recorte (`#sbf=`); sem capa, a miniatura do primeiro vídeo do YouTube do post. `null` = nenhuma.
 */
export function postShareImage(
  post: Pick<Post, "blocks" | "coverImage">
): string | null {
  const cover = post.coverImage?.trim().replace(/#.*$/, "");
  if (cover) return cover;
  const find = (blocks: Block[]): string | null => {
    for (const b of blocks) {
      if (b.hidden) continue;
      for (const key of ["media", "src", "url"]) {
        const value = b.props?.[key];
        const id =
          typeof value === "string" && /youtu/i.test(value)
            ? parseYouTubeVideoId(value)
            : null;
        if (id) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      }
      const inner = find(b.children ?? []);
      if (inner) return inner;
    }
    return null;
  };
  return find(post.blocks ?? []);
}

/**
 * Subtítulo de um post sem o campo "Subtítulo": a primeira linha do texto, se for um subtítulo (`### `, o botão
 * Subtítulo da barra — como nos posts de antes do campo). `""` sem ele.
 */
function bodySubtitle(post: Pick<Post, "blocks">): string {
  for (const text of bodyTexts(post.blocks ?? [])) {
    for (const line of text.split(/\n/)) {
      const raw = line.trim();
      if (!raw || MEDIA_LINE.test(raw)) continue;
      return /^###\s/.test(raw) ? plainText(raw) : "";
    }
  }
  return "";
}

/**
 * Matéria pronta para divulgar (WhatsApp): o título em negrito, o subtítulo (o do campo ou, sem ele, o do começo do
 * texto) e o link — o padrão das redações; o primeiro parágrafo não vai (todo mundo apagava). O `*` do negrito não
 * pode aparecer dentro do título (o WhatsApp fecharia o negrito ali).
 */
export function postShareText(
  post: Pick<Post, "blocks" | "subtitle" | "title">,
  url: string
): string {
  const title = post.title.replace(/\*/g, "").replace(/\s+/g, " ").trim();
  const subtitle =
    (post.subtitle ?? "").replace(/\s+/g, " ").trim() || bodySubtitle(post);
  return [title ? `*${title}*` : "", subtitle, url.trim()]
    .filter(Boolean)
    .join("\n\n");
}

/** Link que abre o WhatsApp (app ou web) com o texto já escrito, para escolher a conversa ou o canal. */
export const whatsappShareUrl = (text: string): string =>
  `https://wa.me/?text=${encodeURIComponent(text)}`;
