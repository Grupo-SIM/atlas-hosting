import { z } from "zod";
import { AD_KEYS, AD_NAMES, AdBox, adsEnabled } from "./ads.js";
import { defineBlock } from "./define.js";
import {
  categoryPath,
  formatDate,
  href,
  Img,
  postPath,
  visiblePosts,
} from "./helpers.js";
import type { RenderContext } from "./types.js";

const str = (value = "") => z.string().default(value);

/** Anúncio de cada lateral: um dos anúncios laterais do site (modal Anúncios) ou nenhum. */
const SIDE_AD = z.enum(["none", "2", "3", "4"]);
const SIDE_AD_OPTIONS = [
  { label: AD_NAMES.side, value: "2" },
  { label: AD_NAMES.side2, value: "3" },
  { label: AD_NAMES.side3, value: "4" },
  { label: "Sem anúncio", value: "none" },
];

/**
 * Artigos do colunista: os posts da categoria escolhida (pelo endereço) ou, vazio, da categoria da página. Só os da
 * categoria — sem completar com outros. Sem categoria nenhuma, todos os posts.
 */
function columnPosts(ctx: RenderContext, slug: string) {
  const all = visiblePosts(ctx.site, ctx.mode);
  const cat = slug
    ? ctx.site.categories.find(c => c.slug === slug.trim())
    : ctx.current.category;
  return { cat, list: cat ? all.filter(p => p.categoryId === cat.id) : all };
}

/**
 * Página de colunista (Portal): foto redonda, nome e descrição em cima; embaixo, os artigos dele em lista, entre dois
 * anúncios em coluna alta. Lateral sem anúncio (desligada, sem mídia nesta página, ou "Sem anúncio") some e a lista
 * ocupa o espaço.
 */
const columnist = defineBlock(
  z.object({
    adLabel: str("Publicidade"),
    bio: str(
      "Jornalista há 15 anos, escreve sobre economia, política e o dia a dia da cidade."
    ),
    categorySlug: str(),
    count: z.coerce.number().min(1).max(50).default(10).catch(10),
    leftAd: SIDE_AD.default("2").catch("2"),
    more: str("Ver todos os artigos ›"),
    name: str("Nome do colunista"),
    photo: str(),
    rightAd: SIDE_AD.default("3").catch("3"),
    showDate: z.enum(["yes", "no"]).default("yes").catch("yes"),
  }),
  {
    fields: [
      { key: "photo", kind: "image", label: "Foto" },
      { key: "name", kind: "text", label: "Nome" },
      { key: "bio", kind: "textarea", label: "Descrição" },
      {
        key: "categorySlug",
        kind: "text",
        label: "Categoria dos artigos (endereço; vazio = a da página)",
      },
      { key: "count", kind: "number", label: "Quantos artigos na lista" },
      {
        key: "showDate",
        kind: "switch",
        label: "Mostrar a data de cada artigo",
      },
      {
        key: "more",
        kind: "text",
        label: "Link para a categoria (vazio = sem link)",
      },
      {
        key: "leftAd",
        kind: "select",
        label: "Anúncio da esquerda",
        options: SIDE_AD_OPTIONS,
      },
      {
        key: "rightAd",
        kind: "select",
        label: "Anúncio da direita",
        options: SIDE_AD_OPTIONS,
      },
      {
        key: "adLabel",
        kind: "text",
        label: "Rótulo dos anúncios (vazio = sem rótulo)",
      },
    ],
    group: "kitNews",
    label: "Colunista",
    render: (p, ctx) => {
      const { cat, list } = columnPosts(ctx, p.categorySlug);
      const posts = list.slice(0, p.count);
      // No site publicado com os anúncios desligados, as laterais nem entram (no editor o espaço explica o porquê).
      const ads = adsEnabled(ctx) || ctx.mode === "edit";
      const side = (choice: z.infer<typeof SIDE_AD>, spot: string) =>
        ads && choice !== "none" ? (
          <aside className="sb-colpage-ad">
            <AdBox
              ctx={ctx}
              items={[]}
              label={p.adLabel}
              link=""
              seconds={6}
              size="side"
              slot={AD_KEYS[Number(choice) - 1]}
              spot={spot}
            />
          </aside>
        ) : null;

      return (
        <section className="sb-container sb-colpage">
          <header className="sb-colpage-head">
            <Img
              alt={p.name}
              className="sb-colpage-photo"
              px={112}
              src={p.photo}
            />
            <div className="sb-colpage-who">
              <h2 className="sb-colpage-name">{p.name}</h2>
              {p.bio ? <p className="sb-colpage-bio">{p.bio}</p> : null}
            </div>
          </header>
          <div className="sb-colpage-body">
            {side(p.leftAd, "left")}
            <div className="sb-colpage-main">
              {posts.length ? (
                <ol className="sb-colpage-list">
                  {posts.map(post => (
                    <li key={post.id}>
                      <a href={href(ctx, postPath(post))}>
                        <strong>{post.title}</strong>
                        {p.showDate === "yes" && post.publishedAt ? (
                          <small>{formatDate(post.publishedAt)}</small>
                        ) : null}
                      </a>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="sb-colpage-empty">
                  {ctx.mode === "edit"
                    ? "Nenhum artigo nesta categoria ainda. Escolha a categoria do colunista no painel."
                    : "Nenhum artigo publicado ainda."}
                </p>
              )}
              {cat && p.more && list.length > posts.length ? (
                <a
                  className="sb-colpage-more"
                  href={href(ctx, categoryPath(cat))}
                >
                  {p.more}
                </a>
              ) : null}
            </div>
            {side(p.rightAd, "right")}
          </div>
        </section>
      );
    },
    type: "columnist",
  }
);

export const columnistBlocks = [columnist];
