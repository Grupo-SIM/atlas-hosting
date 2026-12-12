import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { inlineTarget } from "../editor/inline-text.js";
import { applyDraft } from "../editor/post-draft.js";
import type { Block, Post, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { postLead, withPostLead } from "./post-lead.js";
import { getBlockDefinition } from "./registry.js";

const LEAD = "### *Moeda acumula alta de 0,74% na semana.*";
const TEXT = `${LEAD}\n\nO dólar fechou a R$ 5,75.\n\nO Ibovespa recuou 0,24%.`;
const COVER = "https://cdn.teste/capa-dolar.webp";

const block = (type: string, props: Record<string, unknown>): Block => ({
  id: `b-${type}`,
  props,
  type,
});

async function render(site: Site, path: string): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { mode: "view", path, site })
  );
  return new Response(prelude).text();
}

/** O bloco "Conteúdo do post" do modelo dos posts com a ordem dada. */
function withOrder(site: Site, order: "cover" | "lead"): Site {
  const set = (blocks: Block[]): Block[] =>
    blocks.map(b =>
      b.type === "postContent"
        ? { ...b, props: { ...b.props, order } }
        : b.children
          ? { ...b, children: set(b.children) }
          : b
    );
  return { ...site, postLayout: set(site.postLayout) };
}

/** Post novo no Portal de Notícias, com capa e o texto começando por um subtítulo. */
function portalPost(text = TEXT) {
  const site = getTemplate("portal-noticias")?.site as Site;
  const res = applyDraft(
    site,
    {
      image: COVER,
      layout: "full",
      target: `cat:${site.categories[0]?.id}`,
      text,
      title: "Dólar fecha a R$ 5,75",
      video: "",
    },
    null
  );
  if (!res) throw new Error("não criou o post");
  return res;
}

/** Posição de cada trecho no HTML (na ordem dada); -1 = não achou. */
const positions = (html: string, parts: string[]) =>
  parts.map(p => html.indexOf(p));

describe("subtítulo do post (### no começo do texto)", () => {
  test("acha o subtítulo no começo do texto do Post e do bloco de texto", () => {
    const item = postLead({
      blocks: [block("postItem", { description: TEXT, media: "", title: "" })],
    });
    expect(item).toEqual({ breaks: true, lead: LEAD });
    expect(postLead({ blocks: [block("text", { text: TEXT })] })).toEqual({
      breaks: false,
      lead: LEAD,
    });
    expect(postLead({ blocks: [block("text", { text: LEAD })] })?.lead).toBe(
      LEAD
    );
  });

  test("sem subtítulo no começo, nada muda", () => {
    const cases: Block[][] = [
      [block("text", { text: "Primeiro parágrafo.\n\n### Subtítulo depois" })],
      [block("text", { text: "## Título, não subtítulo\n\nTexto." })],
      [block("text", { text: "###    \n\nTexto." })],
      [block("text", { text: ` ${TEXT}` })],
      [block("postItem", { description: TEXT, title: "Post com título" })],
      [block("postItem", { description: TEXT, media: "https://x.test/v.mp4" })],
      [block("image", { src: COVER }), block("text", { text: TEXT })],
      [],
    ];
    for (const blocks of cases) expect(postLead({ blocks })).toBeNull();
  });

  test("trocar o subtítulo mexe só nele; vazio tira o subtítulo", () => {
    const post = {
      blocks: [
        block("postItem", { description: TEXT, media: "", title: "" }),
        block("text", { text: "Outro bloco." }),
      ],
    };
    const next = withPostLead(post, "### *Nova linha fina.*");
    expect(next?.[0]?.props.description).toBe(
      TEXT.replace(LEAD, "### *Nova linha fina.*")
    );
    expect(next?.[1]).toBe(post.blocks[1]);
    expect(withPostLead(post, "")?.[0]?.props.description).toBe(
      "O dólar fechou a R$ 5,75.\n\nO Ibovespa recuou 0,24%."
    );
  });

  test("padrão: Título → Foto → Subtítulo → Texto (como sempre foi)", async () => {
    const { path, site } = portalPost();
    const html = await render(site, path);
    const [title, cover, lead, body] = positions(html, [
      "<h1>Dólar fecha a R$ 5,75</h1>",
      `src="${COVER}`,
      "<em>Moeda acumula alta de 0,74% na semana.</em>",
      "O dólar fechou a R$ 5,75.",
    ]);
    expect(title).toBeGreaterThan(-1);
    expect(title).toBeLessThan(cover as number);
    expect(cover).toBeLessThan(lead as number);
    expect(lead).toBeLessThan(body as number);
    expect(html).not.toContain('class="sb-container sb-text sb-post-lead"');
    expect(html).not.toContain("sb-text-sub sb-lead-moved");
  });

  test('"Subtítulo, depois a foto": o subtítulo vai para o quadro da foto (o CSS o desenha em cima) e some do texto', async () => {
    const res = portalPost();
    const html = await render(withOrder(res.site, "lead"), res.path);
    const meta = html.slice(
      html.indexOf('<div class="sb-post-meta sb-lead-up">'),
      html.indexOf("O dólar fechou a R$ 5,75.")
    );
    expect(meta.startsWith('<div class="sb-post-meta sb-lead-up">')).toBe(true);
    expect(meta).toContain(`src="${COVER}`);
    expect(meta).toContain(
      '<div class="sb-container sb-text sb-post-lead"><h4 class="sb-text-sub"><em>Moeda acumula alta de 0,74% na semana.</em></h4></div></div>'
    );
    // No texto, o parágrafo fica no lugar, escondido.
    expect(html).toContain(
      '<h4 class="sb-text-sub sb-lead-moved"><em>Moeda acumula alta de 0,74% na semana.</em></h4><p>O dólar fechou a R$ 5,75.</p>'
    );
  });

  test("nenhum item do bloco muda de posição: sem o subtítulo em cima e as duas classes, o HTML é o mesmo do padrão", async () => {
    const res = portalPost();
    const lead = await render(withOrder(res.site, "lead"), res.path);
    const plain = lead
      .replace(
        /<div class="sb-container sb-text sb-post-lead">[\s\S]*?<\/h4><\/div>/,
        ""
      )
      .replace(' sb-lead-up"', '"')
      .replace(" sb-lead-moved", "");
    expect(plain).toBe(await render(withOrder(res.site, "cover"), res.path));
  });

  test("post sem foto no topo fica como está (o subtítulo já é o começo do texto)", async () => {
    const res = portalPost();
    const site: Site = {
      ...res.site,
      posts: res.site.posts.map(p =>
        `/${p.slug}/` === res.path ? { ...p, coverImage: null } : p
      ),
    };
    expect(await render(withOrder(site, "lead"), res.path)).toBe(
      await render(withOrder(site, "cover"), res.path)
    );
  });

  test('"Subtítulo, depois a foto" num post sem subtítulo fica igual ao padrão', async () => {
    const res = portalPost("O dólar fechou a R$ 5,75.\n\nO Ibovespa recuou.");
    expect(await render(withOrder(res.site, "lead"), res.path)).toBe(
      await render(withOrder(res.site, "cover"), res.path)
    );
  });

  test("anúncios no meio do texto ficam depois dos mesmos parágrafos", async () => {
    const paras = Array.from({ length: 8 }, (_, i) => `Parágrafo ${i + 1}.`);
    const res = portalPost([LEAD, ...paras].join("\n\n"));
    // O texto num bloco de texto (o que recebe anúncio no meio) e uma regra própria do post.
    const site: Site = {
      ...res.site,
      posts: res.site.posts.map(
        (p): Post =>
          p.slug === res.path.replaceAll("/", "")
            ? {
                ...p,
                ads: { count: 3, every: 3, side: false },
                blocks: [
                  block("text", { text: [LEAD, ...paras].join("\n\n") }),
                ],
              }
            : p
      ),
      theme: { ...res.site.theme, ads: "on" },
    };
    /** O parágrafo logo antes de cada anúncio do meio do texto. */
    const before = async (order: "cover" | "lead") => {
      const { prelude } = await prerender(
        createElement(SiteRenderer, {
          mode: "edit",
          path: res.path,
          site: withOrder(site, order),
        })
      );
      const html = await new Response(prelude).text();
      return [
        ...html.matchAll(
          /(Parágrafo \d+\.)<\/p><\/div><div class="sb-post-adinline"|(Parágrafo \d+\.)<\/p><div class="sb-post-adinline"/g
        ),
      ].map(m => m[1] ?? m[2]);
    };
    const cover = await before("cover");
    expect(cover.length).toBeGreaterThan(0);
    expect(await before("lead")).toEqual(cover);
  });

  test("duplo clique no subtítulo que subiu edita o parágrafo dele no texto do post", () => {
    const { site, path } = portalPost();
    const post = site.posts.find(p => `/${p.slug}/` === path) as Post;
    const def = getBlockDefinition("postContent");
    if (!def) throw new Error("sem Conteúdo do post");
    const target = inlineTarget({
      currentPost: post,
      defaults: def.defaults,
      fields: def.fields,
      hint: { n: 0 },
      newText: "Moeda acumula alta de 1% na semana.",
      oldText: "Moeda acumula alta de 0,74% na semana.",
      props: {},
      site,
    });
    expect(target?.kind).toBe("post");
    if (target?.kind !== "post") return;
    expect(target.what).toBe("Subtítulo");
    expect(target.patch.blocks?.[0]?.props.description).toBe(
      TEXT.replace("0,74%", "1%")
    );
  });
});
