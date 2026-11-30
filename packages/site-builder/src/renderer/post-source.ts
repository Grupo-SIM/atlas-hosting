import { visiblePosts } from "../blocks/helpers.js";
import type { RenderContext } from "../blocks/types.js";
import type { PostSource } from "../model/index.js";

/**
 * O que um bloco com `posts` (de onde vêm os posts) enxerga: só os posts da categoria escolhida e/ou sem os N mais
 * recentes. Assim qualquer bloco que liste posts respeita a escolha sem mudar o bloco. Categoria que não existe mais é
 * ignorada (o bloco volta a ver todos), para nunca sumir com o conteúdo.
 */
export function withPostSource(
  ctx: RenderContext,
  src: PostSource | undefined
): RenderContext {
  if (!src) return ctx;
  let posts = ctx.site.posts;
  const cat = src.category
    ? ctx.site.categories.find(c => c.slug === src.category)
    : undefined;
  if (cat) posts = posts.filter(p => p.categoryId === cat.id);
  const skip = Math.max(0, Math.floor(src.skip ?? 0));
  if (skip) {
    const drop = new Set(
      visiblePosts({ ...ctx.site, posts }, ctx.mode)
        .slice(0, skip)
        .map(p => p.id)
    );
    posts = posts.filter(p => !drop.has(p.id));
  }
  return posts === ctx.site.posts
    ? ctx
    : { ...ctx, site: { ...ctx.site, posts } };
}
