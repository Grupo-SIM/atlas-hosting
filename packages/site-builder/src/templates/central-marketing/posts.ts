import type { Block, Category, Post } from "../../model/index.js";
import { media } from "./images.js";
import { RAW_POSTS } from "./posts-data.js";

/**
 * As 16 categorias do original (slug, nome), em ordem alfabética como no seletor do WordPress. "Sem categoria" fica
 * de fora: o único post nela também está em Monetização & Vendas.
 */
export const categorySeeds = [
  ["afiliados", "Afiliados"],
  ["branding", "Branding"],
  ["copy", "Copy"],
  ["crm", "CRM"],
  ["design", "Design"],
  ["edicao-de-videos", "Edição de Vídeos"],
  ["email-marketing", "Email-Marketing"],
  ["funil-de-vendas", "Funil de Vendas"],
  ["gestao-de-trafego", "Gestão de Tráfego"],
  ["inbound-marketing", "Inbound Marketing"],
  ["monetizacao-vendas", "Monetização & Vendas"],
  ["neuromarketing", "Neuromarketing"],
  ["produtividade", "Produtividade"],
  ["redes-sociais", "Redes Sociais"],
  ["seo", "SEO"],
  ["sites", "Sites"],
] as const;

export const categories: Category[] = categorySeeds.map(([slug, name]) => ({
  id: `cat-${slug}`,
  name,
  slug,
}));

let seq = 0;
const block = (type: string, props: Record<string, unknown>): Block => ({
  id: `seed-post-${seq++}`,
  props,
  type,
});

/** Posts do original (mais recente primeiro), com o corpo em blocos de texto, título e imagem. */
export const posts: Post[] = RAW_POSTS.map((raw, i) => ({
  blocks: raw.body.map(item => {
    if (item[0] === "i")
      return block("image", { alt: item[1], src: media(item[2]), url: "" });
    if (item[0] === "t") return block("text", { text: item[1] });
    return block("heading", {
      align: "left",
      level: item[0],
      subtitle: "",
      text: item[1],
    });
  }),
  categoryId: `cat-${raw.category}`,
  coverImage: raw.cover ? media(raw.cover) : null,
  excerpt: raw.excerpt,
  id: `post-${i + 1}`,
  publishedAt: raw.date,
  slug: raw.slug,
  status: "published",
  title: raw.title,
}));
