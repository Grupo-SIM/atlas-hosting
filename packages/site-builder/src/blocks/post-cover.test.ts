import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { applyDraft } from "../editor/post-draft.js";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate, listTemplates } from "../templates/index.js";
import {
  coverFocusCss,
  coverFocusOf,
  postPageShowsCover,
  withCoverFocus,
} from "./post-cover.js";

async function postPage(site: Site, path: string): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { mode: "view", path, site })
  );
  return new Response(prelude).text();
}

/**
 * A página do post sem os cartões que levam ao próprio post (menus, "Leia também", listas): o que sobra da capa é a
 * capa dentro do post. Vale para qualquer template (cada um tem seus blocos de post).
 */
function postBody(html: string, path: string): string {
  const self = new RegExp(
    `<a\\b[^>]*href="${path.replace(/[/.]/g, "\\$&")}"[^>]*>[\\s\\S]*?</a>`,
    "g"
  );
  return html.replace(self, "");
}

const count = (html: string, s: string) => html.split(s).length - 1;

/** Templates com categorias (o post novo entra numa aba). */
const withCategories = listTemplates()
  .map(t => ({ id: t.id, site: getTemplate(t.id)?.site as Site }))
  .filter(t => t.site?.categories.length && t.site.postLayout.length);

describe("o que se põe no post aparece no topo dele (e na prévia do Novo post)", () => {
  test("há templates para testar", () => {
    expect(withCategories.length).toBeGreaterThan(3);
  });

  for (const { id, site } of withCategories) {
    test(`${id}: capa de imagem, GIF e vídeo aparecem uma vez; post de vídeo não repete a miniatura; sem capa, sem quadro vazio`, async () => {
      const target = `cat:${site.categories[0]?.id}`;
      const problems: string[] = [];
      for (const cover of [
        "https://cdn.teste/capa-unica.webp",
        "https://cdn.teste/anim-unica.gif",
        "https://cdn.teste/clipe-unico.mp4",
      ]) {
        const res = applyDraft(
          site,
          {
            image: cover,
            layout: "full",
            target,
            text: "Texto do post.",
            title: "Post da capa",
            video: "",
          },
          null
        );
        if (!res) throw new Error("não criou o post");
        const n = count(
          postBody(await postPage(res.site, res.path), res.path),
          cover
        );
        // Template com a capa desligada no "Conteúdo do post" (o Novo post avisa): a capa fica só nos cartões.
        const want = postPageShowsCover(site) ? 1 : 0;
        if (n !== want)
          problems.push(`${cover.split("/").pop()} aparece ${n}x`);
      }

      // Post de vídeo (botão Vídeos): capa = miniatura do YouTube, corpo começa com o vídeo.
      const thumb = "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg";
      const video = applyDraft(
        site,
        {
          image: thumb,
          layout: "full",
          target,
          text: "",
          title: "Post de vídeo",
          video: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        },
        null
      );
      if (!video) throw new Error("não criou o post de vídeo");
      const vhtml = postBody(
        await postPage(video.site, video.path),
        video.path
      );
      const repeated = count(vhtml, thumb);
      if (repeated)
        problems.push(`post de vídeo repete a miniatura ${repeated}x`);
      if (!vhtml.includes("dQw4w9WgXcQ"))
        problems.push("post de vídeo sem o vídeo");

      // Sem capa: a área da capa do post (Conteúdo do post) não ganha quadro cinza vazio.
      const bare = applyDraft(
        site,
        {
          image: "",
          layout: "full",
          target,
          text: "Só texto.",
          title: "Post sem capa",
          video: "",
        },
        null
      );
      if (!bare) throw new Error("não criou o post sem capa");
      const meta = (await postPage(bare.site, bare.path)).match(
        /class="sb-post-meta"[\s\S]*?<\/div>/g
      );
      if (meta?.some(m => m.includes("sb-img-empty")))
        problems.push("post sem capa com quadro vazio");

      expect(`${id}: ${problems.join("; ") || "ok"}`).toBe(`${id}: ok`);
    });
  }
});

describe("ponto da capa nos cartões de outra proporção", () => {
  const url = "https://link.storjshare.io/s/abc/foto.jpg";

  test("marca no fim do endereço, lida de volta; centro não marca", () => {
    const marked = withCoverFocus(url, { x: 30, y: 62.4 });
    expect(marked).toBe(`${url}#sbf=030,062`);
    expect(coverFocusOf(marked)).toEqual({ x: 30, y: 62 });
    expect(withCoverFocus(url, { x: 50, y: 50 })).toBe(url);
    expect(withCoverFocus(marked, null)).toBe(url);
    expect(withCoverFocus(marked, { x: 0, y: 100 })).toBe(`${url}#sbf=000,100`);
    expect(coverFocusOf(url)).toBeNull();
  });

  test("o site usa o ponto (img e fundo) em qualquer template", async () => {
    const t = withCategories[0];
    if (!t) throw new Error("sem template com categorias");
    const cat = t.site.categories[0];
    const res = applyDraft(
      t.site,
      {
        image: withCoverFocus(url, { x: 20, y: 70 }),
        target: `cat:${cat?.id ?? ""}`,
        text: "",
        title: "Post com ponto",
        video: "",
      },
      null
    );
    if (!res) throw new Error("post não entrou");
    const css = coverFocusCss(res.site);
    expect(css).toContain('img[src$="#sbf=020,070"]{object-position:20% 70%');
    expect(css).toContain(
      '[style*="#sbf=020,070"]{background-position:20% 70%'
    );
    const html = await postPage(res.site, "/");
    expect(html).toContain("#sbf=020,070");
    expect(html).toContain("object-position:20% 70%");
  });
});
