import type { Site } from "./index.js";

/**
 * Subconta "só posts" (criada pela conta principal no Criador de Sites): cria, edita, exclui e publica posts, e mais
 * nada. O editor usa `onlyPostsChanged` para recusar o resto na tela; o servidor usa `mergePostsOnly` para gravar só
 * os posts por cima do que está salvo — o navegador nunca é a barreira.
 */

const SITE_KEYS_EXCEPT_POSTS = [
  "categories",
  "categoryLayout",
  "footer",
  "header",
  "menu",
  "name",
  "pages",
  "postLayout",
  "theme",
] as const satisfies readonly (keyof Site)[];

const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/** A mudança de `prev` para `next` mexe só nos posts? */
export function onlyPostsChanged(prev: Site, next: Site): boolean {
  return SITE_KEYS_EXCEPT_POSTS.every(k => same(prev[k], next[k]));
}

/**
 * O site salvo com os posts que vieram da subconta: tudo o mais continua o que está gravado. Post com categoria que
 * não existe no site salvo fica sem categoria (a subconta não cria nem renomeia categorias).
 */
export function mergePostsOnly(stored: Site, incoming: Site): Site {
  const categories = new Set(stored.categories.map(c => c.id));
  return {
    ...stored,
    posts: incoming.posts.map(p =>
      p.categoryId && !categories.has(p.categoryId)
        ? { ...p, categoryId: null }
        : p
    ),
  };
}
