import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

const render = async (props: Record<string, string>) => {
  const site: Site = structuredClone(getTemplate("blog-viagens")?.site as Site);
  const home = site.pages.find(p => p.slug === "");
  home?.blocks.push({ id: "post-x", props, type: "postItem" });
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  const html = (await new Response(prelude).text()).replace(
    /<style[\s\S]*?<\/style>/g,
    ""
  );
  return html.slice(html.indexOf('data-block-id="post-x"') - 10);
};

describe("bloco Post", () => {
  test("título, imagem e descrição", async () => {
    const out = await render({
      description: "Primeiro parágrafo.\n\nSegundo.",
      media: "https://exemplo.com/foto.jpg",
      title: "Meu post",
    });
    expect(out).toContain("<h2>Meu post</h2>");
    expect(out).toContain('src="https://exemplo.com/foto.jpg"');
    expect(out).toContain("<p>Primeiro parágrafo.</p>");
    expect(out).toContain("<p>Segundo.</p>");
  });

  test("vídeo de arquivo toca e link do YouTube vira player", async () => {
    expect(await render({ media: "https://exemplo.com/v.mp4" })).toMatch(
      /<video[^>]*src="https:\/\/exemplo\.com\/v\.mp4"/
    );
    expect(
      await render({ media: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" })
    ).toContain("youtube");
  });

  test("somente a mídia: sem título nem descrição", async () => {
    const out = await render({ media: "https://exemplo.com/foto.jpg" });
    expect(out).not.toContain("<h2>");
    expect(out).not.toContain("sb-text");
  });

  test("mídia menor e cortada: largura em %, proporção da moldura e parte que aparece", async () => {
    const out = await render({
      media: "https://exemplo.com/foto.jpg",
      mediaRatio: "1.7778",
      mediaWidth: "60",
      mediaX: "20",
      mediaY: "80",
    });
    expect(out).toContain("sb-post-media is-cropped");
    expect(out).toContain("width:60%");
    expect(out).toMatch(/aspect-ratio:1\.7778/);
    expect(out).toContain("--pm-pos:20% 80%");
  });

  test("descrição formatada: título, subtítulo, sublinhado, link e quebra de linha", async () => {
    const out = await render({
      description:
        "## Grande\n\n### Menor\n\nTexto **__forte__** e [site](https://exemplo.com)\nsegunda linha",
    });
    expect(out).toContain('<h3 class="sb-text-title">Grande</h3>');
    expect(out).toContain('<h4 class="sb-text-sub">Menor</h4>');
    expect(out).toContain("<strong><u>forte</u></strong>");
    expect(out).toContain('href="https://exemplo.com"');
    expect(out).toMatch(/<br\/?>segunda linha/);
  });

  test("sem ajuste: a mídia fica inteira e na largura toda", async () => {
    const out = await render({ media: "https://exemplo.com/foto.jpg" });
    expect(out).not.toContain("is-cropped");
    expect(out).not.toContain("width:");
  });
});

describe("anúncios no meio do texto do post", () => {
  const text = (id: string, paras: number): import("../model/index.js").Block => ({
    id,
    props: { text: Array.from({ length: paras }, (_, i) => `P${i}`).join("\n\n") },
    type: "text",
  });

  test("texto curto recebe só os anúncios que cabem (nunca depois do último parágrafo)", async () => {
    const { inTextAdSlots } = await import("./definitions.js");
    // 4 parágrafos, um anúncio a cada 3: só 1 cabe, mesmo pedindo 5.
    expect(
      inTextAdSlots([text("a", 2), text("b", 1), text("c", 1)], 5, 3)
    ).toEqual([{ block: 1 }]);
    // 3 parágrafos a cada 3: o 3º é o último do post, então nenhum.
    expect(inTextAdSlots([text("a", 3)], 5, 3)).toEqual([]);
  });

  test("texto todo num bloco só: os anúncios entram entre os parágrafos dele", async () => {
    const { inTextAdSlots } = await import("./definitions.js");
    expect(inTextAdSlots([text("a", 9)], 5, 3)).toEqual([
      { block: 0, para: 2 },
      { block: 0, para: 5 },
    ]);
    expect(inTextAdSlots([text("a", 10)], 2, 3)).toEqual([
      { block: 0, para: 2 },
      { block: 0, para: 5 },
    ]);
  });

  test("não logo depois de um título nem no meio de uma lista: vai no parágrafo seguinte", async () => {
    const { inTextAdSlots } = await import("./definitions.js");
    const block = (t: string): import("../model/index.js").Block => ({
      id: "t",
      props: { text: t },
      type: "text",
    });
    expect(inTextAdSlots([block("P0\n\n## Título\n\nP2\n\nP3")], 5, 2)).toEqual(
      [{ block: 0, para: 2 }]
    );
    expect(
      inTextAdSlots([block("P0\n\n• a\n\n• b\n\nP3\n\nP4")], 5, 2)
    ).toEqual([{ block: 0, para: 2 }]);
  });

  test("texto longo usa todos os que o dono definiu", async () => {
    const { inTextAdSlots } = await import("./definitions.js");
    const blocks = Array.from({ length: 12 }, (_, i) => text(`b${i}`, 1));
    expect(inTextAdSlots(blocks, 3, 2)).toEqual([
      { block: 1 },
      { block: 3 },
      { block: 5 },
    ]);
    expect(inTextAdSlots(blocks, 0, 2)).toEqual([]);
  });
});

describe("regra dos anúncios dentro do post (modal Anúncios → Dentro dos posts)", () => {
  const postPage = async (site: Site, slug: string) => {
    const { prelude } = await prerender(
      createElement(SiteRenderer, { path: `/${slug}/`, site, skipFxRuntime: true })
    );
    return (await new Response(prelude).text()).replace(
      /<style[\s\S]*?<\/style>/g,
      ""
    );
  };
  const count = (html: string, cls: string) => html.split(cls).length - 1;

  test("a regra do post vale sobre a de todos, que vale sobre o padrão do template", async () => {
    const site: Site = structuredClone(getTemplate("portal-noticias")?.site as Site);
    site.theme.ads = "on";
    // Propagandas de dentro dos posts (separadas das das páginas).
    site.theme.adsConfig = JSON.stringify({
      postInline: { items: [{ src: "https://x.com/meio.jpg" }], link: "", seconds: 6 },
      postSide: { items: [{ src: "https://x.com/lado.jpg" }], link: "", seconds: 6 },
    });
    const [a, b] = site.posts.filter(p => p.status === "published" && p.blocks.length >= 4);
    if (!(a && b)) return;
    // Todos os posts: nenhum anúncio no meio, nenhum ao lado.
    site.theme.postAds = JSON.stringify({ count: 0, every: 3, side: false });
    // Um post escolhido: 1 no meio (a cada 1 parágrafo) e o do lado.
    a.ads = { count: 1, every: 1, side: true };
    const htmlA = await postPage(site, a.slug);
    expect(count(htmlA, "sb-post-adinline")).toBe(1);
    expect(htmlA).toContain("sb-post-adside");
    const htmlB = await postPage(site, b.slug);
    expect(count(htmlB, "sb-post-adinline")).toBe(0);
    expect(htmlB).not.toContain("sb-post-adside");
  });

  test("post com o texto num bloco só: a quantidade escolhida aparece entre os parágrafos (site e prévia)", async () => {
    const site: Site = structuredClone(
      getTemplate("portal-noticias")?.site as Site
    );
    site.theme.ads = "on";
    site.theme.adsConfig = JSON.stringify({
      postInline: {
        items: [{ src: "https://x.com/meio.jpg" }],
        link: "",
        seconds: 6,
      },
    });
    const post = site.posts.find(p => p.status === "published");
    if (!post) throw new Error("sem post");
    post.blocks = [
      {
        id: "corpo",
        props: {
          text: Array.from({ length: 10 }, (_, i) => `Parágrafo ${i + 1}`).join(
            "\n\n"
          ),
        },
        type: "text",
      },
    ];
    for (const [count, want] of [
      [1, 1],
      [2, 2],
      [5, 3],
    ] as const) {
      site.theme.postAds = JSON.stringify({ count, every: 3, side: false });
      const html = await postPage(site, post.slug);
      expect(html.split('class="sb-post-adinline"').length - 1).toBe(want);
    }
    // Ordem: 3 parágrafos, o anúncio, mais 3… e o texto continua um bloco só (editar no canvas edita ele todo).
    const html = await postPage(site, post.slug);
    const body = html.slice(html.indexOf('data-block-id="corpo"'));
    expect(body.indexOf("Parágrafo 3")).toBeLessThan(
      body.indexOf("sb-post-adinline")
    );
    expect(body.indexOf("sb-post-adinline")).toBeLessThan(
      body.indexOf("Parágrafo 4")
    );
    expect(html.split('data-block-id="corpo"').length - 1).toBe(1);
    // Na prévia do modal (modo editor), sem anúncio ainda: os espaços aparecem do mesmo jeito.
    site.theme.adsConfig = "{}";
    site.theme.postAds = JSON.stringify({ count: 2, every: 3, side: false });
    const edit = renderToStaticMarkup(
      createElement(SiteRenderer, {
        mode: "edit",
        path: `/${post.slug}/`,
        site,
      })
    );
    expect(edit.split('class="sb-post-adinline"').length - 1).toBe(2);
  });

  test("as propagandas de dentro do post são as delas, não as das páginas; sem mídia, nada aparece", async () => {
    const site: Site = structuredClone(getTemplate("portal-noticias")?.site as Site);
    site.theme.ads = "on";
    site.theme.adsConfig = JSON.stringify({
      banner: { items: [{ src: "https://x.com/topo.jpg" }], link: "", seconds: 6 },
      postInline: { items: [{ src: "https://x.com/meio.jpg" }], link: "", seconds: 6 },
    });
    site.theme.postAds = JSON.stringify({ count: 1, every: 1, side: true });
    const post = site.posts.find(p => p.status === "published" && p.blocks.length >= 3);
    if (!post) return;
    const html = await postPage(site, post.slug);
    const inline = html.slice(html.indexOf("sb-post-adinline"));
    expect(inline).toContain("meio.jpg");
    expect(inline.slice(0, inline.indexOf("</div></div>"))).not.toContain("topo.jpg");
    // Sem mídia no "ao lado do 1º parágrafo": o espaço não aparece no site.
    expect(html).not.toContain("sb-post-adside");
  });
});

