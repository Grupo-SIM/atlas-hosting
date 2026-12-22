import { visiblePosts } from "../blocks/helpers.js";
import type { RenderContext } from "../blocks/types.js";
import type { Block, PostSource } from "../model/index.js";

/** `Block.posts.category` especial: seguir a categoria da página aberta (layout das categorias). */
export const PAGE_CATEGORY = "@pagina";
/** `Block.posts.category` especial: não seguir categoria nenhuma — o bloco age como numa página comum (todos os posts). */
export const NO_CATEGORY = "@todas";

/**
 * A origem dos posts do bloco na página aberta: no Layout das categorias, a escolhida para esta categoria
 * (`postsByCategory`), senão a do bloco (`posts`), que vale para as categorias sem escolha própria.
 */
export function blockPostSource(
  block: Pick<Block, "posts" | "postsByCategory">,
  category: { slug: string } | undefined
): PostSource | undefined {
  const own = category ? block.postsByCategory?.[category.slug] : undefined;
  return own ?? block.posts;
}

/**
 * O que um bloco com `posts` (de onde vêm os posts) enxerga:
 * - uma categoria (`slug`): só os posts dela, e ela vira "a categoria da página" para o bloco (bloco feito para o
 *   layout das categorias passa a mostrar essa);
 * - `PAGE_CATEGORY`: só os da categoria da página aberta (fora de uma categoria, todos);
 * - `NO_CATEGORY`: o bloco não vê categoria da página nenhuma (elemento do layout das categorias usado como comum);
 * e/ou sem os N mais recentes. Assim qualquer bloco que liste posts respeita a escolha sem mudar o bloco. Categoria que
 * não existe mais é ignorada, para nunca sumir com o conteúdo.
 */
export function withPostSource(
  ctx: RenderContext,
  src: PostSource | undefined
): RenderContext {
  if (!src) return ctx;
  let posts = ctx.site.posts;
  let current = ctx.current;
  if (src.category === NO_CATEGORY) {
    if (current.category) current = { ...current, category: undefined };
  } else if (src.category === PAGE_CATEGORY) {
    const own = current.category;
    if (own) posts = posts.filter(p => p.categoryId === own.id);
  } else if (src.category) {
    const cat = ctx.site.categories.find(c => c.slug === src.category);
    if (cat) {
      posts = posts.filter(p => p.categoryId === cat.id);
      current = { ...current, category: cat };
    }
  }
  const skip = Math.max(0, Math.floor(src.skip ?? 0));
  if (skip) {
    const drop = new Set(
      visiblePosts({ ...ctx.site, posts }, ctx.mode)
        .slice(0, skip)
        .map(p => p.id)
    );
    posts = posts.filter(p => !drop.has(p.id));
  }
  if (posts === ctx.site.posts && current === ctx.current) return ctx;
  return {
    ...ctx,
    current,
    site: posts === ctx.site.posts ? ctx.site : { ...ctx.site, posts },
  };
}
