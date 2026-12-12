/**
 * Subtítulo do post: o primeiro parágrafo do texto, quando é um subtítulo ("### …", o botão Subtítulo da barra do
 * texto). Com "Subtítulo, depois a foto" no bloco "Conteúdo do post", ele aparece antes da foto de capa (Título →
 * Subtítulo → Foto → Texto, como nos portais de notícia). O texto gravado não muda, só a ordem na página.
 *
 * Os estilos de item do editor (`elStyles`) acham cada elemento pela posição dele no bloco; para nenhuma posição
 * mudar, o subtítulo entra no fim do quadro da capa (`.sb-post-meta`, que o CSS desenha com ele em cima) e, no texto,
 * o parágrafo continua no lugar, escondido (`sb-lead-moved`).
 */
import type { Block, Post } from "../model/index.js";

/** Campo que guarda o texto do 1º bloco do post (texto ou "Post"); `null` = bloco que não começa com texto. */
function textField(block: Block | undefined): "description" | "text" | null {
  if (!block || block.hidden || block.children?.length) return null;
  if (block.type === "text") return "text";
  // "Post" com título ou mídia própria: o texto não é o começo do post.
  if (
    block.type === "postItem" &&
    !String(block.props.title ?? "").trim() &&
    !String(block.props.media ?? "").trim()
  )
    return "description";
  return null;
}

export interface PostLead {
  /** O texto é de um bloco "Post" (quebra de linha simples vira `<br>`). */
  breaks: boolean;
  /** O parágrafo do subtítulo, com o "### ". */
  lead: string;
}

/** O subtítulo do começo do post; `null` se o texto do post não começa com um subtítulo. */
export function postLead(
  post: Pick<Post, "blocks"> | undefined
): PostLead | null {
  const field = textField(post?.blocks[0]);
  const value = field ? post?.blocks[0]?.props[field] : undefined;
  if (typeof value !== "string") return null;
  // O 1º parágrafo como o texto o desenha (linha em branco separa; "### " no começo = subtítulo).
  const lead = value.split(/\n{2,}/)[0] ?? "";
  if (!(lead.startsWith("### ") && lead.slice(4).trim())) return null;
  return { breaks: field === "description", lead };
}

/**
 * Os blocos do post com outro subtítulo no começo (edição no canvas); `lead` vazio tira o subtítulo. O resto do texto
 * fica como estava gravado. `null` se o post não começa com um subtítulo.
 */
export function withPostLead(
  post: Pick<Post, "blocks">,
  lead: string
): Block[] | null {
  const first = post.blocks[0];
  const field = textField(first);
  const found = postLead(post);
  if (!(first && field && found)) return null;
  const after = String(first.props[field]).slice(found.lead.length);
  const text = lead.trim() ? lead + after : after.replace(/^\n+/, "");
  return [
    { ...first, props: { ...first.props, [field]: text } },
    ...post.blocks.slice(1),
  ];
}
