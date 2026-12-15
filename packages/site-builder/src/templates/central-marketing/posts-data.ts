/**
 * Posts do centraldomarketing.com (API do WordPress, levantamento de 2026-12-14): título, resumo, data, categoria,
 * capa e corpo no formato compacto. "t" = texto (aceita **negrito**, *itálico*, [texto](link); linhas com "• " viram
 * lista; "### " = subtítulo), "h2"/"h3" = título, "i" = imagem (texto alternativo, arquivo em `frontend/public/central-marketing/`, ver `images.ts`).
 * Gerado a partir da API — para atualizar, rode o levantamento de novo em vez de editar à mão.
 */
export type RawItem = ["t" | "h2" | "h3", string] | ["i", string, string];

export interface RawPost {
  body: RawItem[];
  /** Slug da categoria (posts.ts). */
  category: string;
  /** Arquivo da capa (ver `images.ts`). */
  cover: string;
  coverAlt: string;
  /** AAAA-MM-DD. */
  date: string;
  excerpt: string;
  slug: string;
  title: string;
}

import { RAW_POSTS_A } from "./posts-data-a.js";
import { RAW_POSTS_B } from "./posts-data-b.js";

/** Mais recente primeiro. */
export const RAW_POSTS: RawPost[] = [...RAW_POSTS_A, ...RAW_POSTS_B];
