import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { runAiTool } from "../ai/tools.js";
import { inlineTarget } from "../editor/inline-text.js";
import { applyDraft, applyPostForm, postToForm } from "../editor/post-draft.js";
import { diffSites } from "../model/diff.js";
import { POST_SUBTITLE_MAX, type Post, type Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import {
  getTemplate,
  listAdminTemplates,
  listTemplates,
} from "../templates/index.js";
import { postShareText } from "./post-share.js";
import { getBlockDefinition } from "./registry.js";

const SUB = "Moeda acumula alta de 0,74% na semana";
const TITLE = "Dólar fecha a R$ 5,75 com queda";
const COVER = "https://cdn.teste/capa-subtitulo.webp";

async function render(site: Site, path: string): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { mode: "view", path, site })
  );
  return new Response(prelude).text();
}

/** A página do post sem os links para ele mesmo (menus, cartões, "Leia também"). */
function postBody(html: string, path: string): string {
  const self = new RegExp(
    `<a\\b[^>]*href="${path.replace(/[/.]/g, "\\$&")}"[^>]*>[\\s\\S]*?</a>`,
    "g"
  );
  return html.replace(self, "");
}

/** Templates com página de post (categorias e modelo dos posts). */
const withPosts = [...listTemplates(), ...listAdminTemplates()]
  .map(t => ({ id: t.id, site: getTemplate(t.id)?.site as Site }))
  .filter(t => t.site?.categories.length && t.site.postLayout.length);

function newPost(site: Site, subtitle?: string) {
  const res = applyDraft(
    site,
    {
      image: COVER,
      layout: "full",
      subtitle,
      target: `cat:${site.categories[0]?.id}`,
      text: "O dólar comercial encerrou a sexta-feira cotado a R$ 5,75.",
      title: TITLE,
      video: "",
    },
    null
  );
  if (!res) throw new Error("não criou o post");
  const post = res.site.posts.find(p => `/${p.slug}/` === res.path) as Post;
  return { ...res, post };
}

describe("subtítulo do post (embaixo do título)", () => {
  test("há templates para testar", () => {
    expect(withPosts.length).toBeGreaterThan(5);
  });

  for (const { id, site } of withPosts) {
    test(`${id}: aparece uma vez, embaixo do título e antes da foto`, async () => {
      const { path, site: next } = newPost(site, `  ${SUB}  `);
      const html = postBody(await render(next, path), path);
      expect(html.split(SUB).length - 1).toBe(1);
      const sub = html.indexOf(SUB);
      // O título do post como título da página (h1/h2), quando o modelo o desenha.
      const title = html.search(
        new RegExp(`<h[12][^>]*>${TITLE.replace(/\$/g, "\\$")}</h[12]>`)
      );
      if (title >= 0) {
        expect(sub).toBeGreaterThan(title);
        const cover = html.indexOf(COVER, title);
        if (cover >= 0) expect(sub).toBeLessThan(cover);
      }
    });
  }

  test("post sem subtítulo não ganha nada na página (no Holofote, a linha embaixo do título segue o resumo)", async () => {
    for (const { site } of withPosts) {
      const { path, site: next } = newPost(site);
      const html = await render(next, path);
      expect(html).not.toContain('<p class="sb-post-sub">');
    }
    const holofote = getTemplate("holofote")?.site as Site;
    const without = newPost(holofote);
    expect(await render(without.site, without.path)).toContain(
      `<p class="hf-pline">${without.post.excerpt}</p>`
    );
    const withSub = newPost(holofote, SUB);
    expect(await render(withSub.site, withSub.path)).toContain(
      `<p class="hf-pline">${SUB}</p>`
    );
  });

  test("Novo post e editar post: grava limpo, numa linha; vazio não grava", () => {
    const site = getTemplate("portal-noticias")?.site as Site;
    expect(newPost(site, `  ${SUB}\n  continua  `).post.subtitle).toBe(
      `${SUB} continua`
    );
    const { post, site: next } = newPost(site, "   ");
    expect("subtitle" in post).toBe(false);
    expect(
      newPost(site, "x".repeat(POST_SUBTITLE_MAX + 50)).post.subtitle?.length
    ).toBe(POST_SUBTITLE_MAX);

    const form = postToForm(post);
    expect(form.subtitle).toBe("");
    const edited = applyPostForm(next, post.id, { ...form, subtitle: SUB });
    const saved = edited.posts.find(p => p.id === post.id);
    expect(saved?.subtitle).toBe(SUB);
    expect(postToForm(saved as Post).subtitle).toBe(SUB);
    const cleared = applyPostForm(edited, post.id, {
      ...postToForm(saved as Post),
      subtitle: "",
    });
    expect(cleared.posts.find(p => p.id === post.id)?.subtitle).toBeUndefined();
    expect(siteSchema.safeParse(edited).success).toBe(true);
    expect(siteSchema.safeParse(cleared).success).toBe(true);
  });

  test("o site não aceita subtítulo maior que o limite", () => {
    const site = getTemplate("portal-noticias")?.site as Site;
    const long = {
      ...site,
      posts: site.posts.map((p, i) =>
        i === 0 ? { ...p, subtitle: "x".repeat(POST_SUBTITLE_MAX + 1) } : p
      ),
    };
    expect(siteSchema.safeParse(long).success).toBe(false);
  });

  test("duplo clique no subtítulo do post aberto edita o subtítulo", () => {
    const { post, site } = newPost(
      getTemplate("portal-noticias")?.site as Site,
      SUB
    );
    const def = getBlockDefinition("postHeader");
    if (!def) throw new Error("sem cabeçalho do post");
    const target = inlineTarget({
      currentPost: post,
      defaults: def.defaults,
      fields: def.fields,
      hint: { n: 0, value: SUB },
      newText: "Moeda acumula alta de 1% na semana",
      oldText: SUB,
      props: {},
      site,
    });
    expect(target).toEqual({
      id: post.id,
      kind: "post",
      patch: { subtitle: "Moeda acumula alta de 1% na semana" },
      what: "Subtítulo",
    });
  });

  test('"Revisar e publicar" lista a mudança e o "Copiar matéria" leva o subtítulo', () => {
    const { post, site } = newPost(
      getTemplate("portal-noticias")?.site as Site
    );
    const after = applyPostForm(site, post.id, {
      ...postToForm(post),
      subtitle: SUB,
    });
    expect(diffSites(site, after).some(c => c.text.includes("subtítulo"))).toBe(
      true
    );
    const saved = after.posts.find(p => p.id === post.id) as Post;
    expect(postShareText(saved, "https://site.test/x/")).toBe(
      `*${TITLE}*\n\n${SUB}\n\nO dólar comercial encerrou a sexta-feira cotado a R$ 5,75.\n\nhttps://site.test/x/`
    );
    expect(postShareText(post, "https://site.test/x/")).not.toContain(SUB);
  });

  test("a Atlas IA põe e tira o subtítulo (editar_post → subtitulo)", () => {
    const { post, site } = newPost(
      getTemplate("portal-noticias")?.site as Site
    );
    const put = runAiTool(site, "editar_post", {
      id: post.id,
      subtitulo: ` ${SUB} `,
    });
    expect(put.site.posts.find(p => p.id === post.id)?.subtitle).toBe(SUB);
    const off = runAiTool(put.site, "editar_post", {
      id: post.id,
      subtitulo: "",
    });
    expect(
      off.site.posts.find(p => p.id === post.id)?.subtitle
    ).toBeUndefined();
  });
});
