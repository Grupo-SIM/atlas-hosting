import { describe, expect, test } from "bun:test";
import { createElement } from "react";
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

  test("texto curto recebe só os anúncios que cabem (nunca depois do último bloco)", async () => {
    const { inTextAdSlots } = await import("./definitions.js");
    // 4 parágrafos, um anúncio a cada 3: só 1 cabe, mesmo pedindo 5.
    expect(inTextAdSlots([text("a", 2), text("b", 1), text("c", 1)], 5, 3)).toEqual([1]);
    // Um bloco só: nada (o anúncio não vai no fim).
    expect(inTextAdSlots([text("a", 9)], 5, 3)).toEqual([]);
  });

  test("texto longo usa todos os que o dono definiu", async () => {
    const { inTextAdSlots } = await import("./definitions.js");
    const blocks = Array.from({ length: 12 }, (_, i) => text(`b${i}`, 1));
    expect(inTextAdSlots(blocks, 3, 2)).toEqual([1, 3, 5]);
    expect(inTextAdSlots(blocks, 0, 2)).toEqual([]);
  });
});

