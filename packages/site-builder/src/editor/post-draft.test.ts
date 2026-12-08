import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import {
  applyContent,
  applyDraft,
  applyPostForm,
  bodyToText,
  postToForm,
  textToBody,
  contentError,
  contentFromBlock,
  EMPTY_CONTENT,
  draftError,
  draftFromBlock,
  draftFromPost,
  EMPTY_DRAFT,
  type PostDraft,
  postTargets,
  removeContent,
} from "./post-draft.js";
import { findBlock } from "./tree.js";

const portal = (): Site => {
  const site = getTemplate("portal-noticias")?.site;
  if (!site) throw new Error("sem template");
  return site;
};

const draft = (site: Site, over: Partial<PostDraft> = {}): PostDraft => ({
  ...EMPTY_DRAFT,
  target: `cat:${site.categories[0]?.id}`,
  ...over,
});

describe("post de categoria", () => {
  test("novo: post publicado com capa, texto no corpo, resumo e endereço do título", () => {
    const site = portal();
    const res = applyDraft(
      site,
      draft(site, {
        image: "https://exemplo.com/capa.jpg",
        text: "## Abertura\n\nTexto com **destaque** e [link](https://x.com).",
        title: "Meu post novo",
      }),
      null
    );
    const post = res?.site.posts[0];
    expect(post?.title).toBe("Meu post novo");
    expect(post?.slug).toBe("meu-post-novo");
    expect(post?.status).toBe("published");
    expect(post?.coverImage).toBe("https://exemplo.com/capa.jpg");
    expect(post?.categoryId).toBe(site.categories[0]?.id ?? null);
    expect(post?.excerpt).toBe("Abertura Texto com destaque e link.");
    expect(post?.blocks[0]?.type).toBe("postItem");
    expect(post?.blocks[0]?.props.description).toContain("**destaque**");
    expect(res?.path).toBe("/meu-post-novo/");
    expect(res?.listPath).toBe(`/category/${site.categories[0]?.slug}/`);
  });

  test("editar: muda título e categoria, mas o endereço continua o mesmo", () => {
    const site = portal();
    const created = applyDraft(site, draft(site, { text: "Oi", title: "Primeiro" }), null);
    if (!created) throw new Error("não criou");
    const post = created.site.posts.find(p => p.id === created.id);
    if (!post) throw new Error("sem post");
    const fields = draftFromPost(post);
    expect(fields.text).toBe("Oi");
    const other = `cat:${site.categories[1]?.id}`;
    const res = applyDraft(
      created.site,
      { ...fields, target: other, text: "Novo texto", title: "Renomeado" },
      { id: post.id, kind: "post" }
    );
    const after = res?.site.posts.find(p => p.id === post.id);
    expect(after?.title).toBe("Renomeado");
    expect(after?.slug).toBe(post.slug);
    expect(after?.categoryId).toBe(site.categories[1]?.id ?? null);
    expect(after?.blocks[0]?.props.description).toBe("Novo texto");
    expect(after?.blocks[0]?.id).toBe(post.blocks[0]?.id);
  });

  test("post com vários blocos: o modal não mexe no conteúdo nem no resumo", () => {
    const site = portal();
    const post = site.posts.find(p => p.blocks.length > 1);
    if (!post) return; // o template não tem post assim
    const res = applyDraft(
      site,
      { ...draftFromPost(post), title: "Outro título" },
      { id: post.id, kind: "post" }
    );
    const after = res?.site.posts.find(p => p.id === post.id);
    expect(after?.blocks).toEqual(post.blocks);
    expect(after?.excerpt).toBe(post.excerpt);
    expect(after?.title).toBe("Outro título");
  });
});

describe("post solto numa página", () => {
  test("novo: bloco Post no fim da página, com título, mídia e texto", () => {
    const site = portal();
    const home = site.pages.find(p => p.slug === "");
    const res = applyDraft(
      site,
      draft(site, {
        target: `page:${home?.id}`,
        text: "Corpo",
        title: "Aviso",
        video: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      }),
      null
    );
    const block = res?.selectId ? findBlock(res.site, res.selectId) : undefined;
    expect(block?.type).toBe("postItem");
    expect(block?.props.title).toBe("Aviso");
    expect(block?.props.description).toBe("Corpo");
    expect(String(block?.props.media)).toContain("youtube");
    const back = res && block ? draftFromBlock(res.site, block.id) : null;
    expect(back?.video).toContain("youtube");
    expect(back?.image).toBe("");
  });
});

describe("o que falta para salvar", () => {
  test("nada preenchido, post de categoria sem título, mídia dupla na página", () => {
    const site = portal();
    expect(draftError(draft(site), site)).toContain("Escreva ou envie");
    expect(draftError(draft(site, { text: "oi" }), site)).toContain("título");
    const home = site.pages.find(p => p.slug === "");
    expect(
      draftError(
        draft(site, {
          image: "https://x.com/a.jpg",
          target: `page:${home?.id}`,
          video: "https://x.com/v.mp4",
        }),
        site
      )
    ).toContain("uma mídia só");
    expect(draftError(draft(site, { title: "Ok" }), site)).toBeNull();
  });

  test("destinos: categorias quando o site tem posts, e as páginas (sem a 404)", () => {
    const site = portal();
    const { categories, pages } = postTargets(site);
    expect(categories.length).toBe(site.categories.length);
    expect(pages.some(p => p.label.includes("404"))).toBe(false);
  });
});

describe("conteúdo dentro do post", () => {
  const withPost = () => {
    const site = portal();
    const res = applyDraft(site, draft(site, { title: "Base" }), null);
    if (!res) throw new Error("não criou");
    return { postId: res.id, site: res.site };
  };

  test("novo conteúdo entra no fim do corpo, com título, mídia e texto", () => {
    const { postId, site } = withPost();
    const res = applyContent(
      site,
      { id: postId, kind: "post" },
      {
        media: "https://exemplo.com/v.mp4",
        mediaKind: "video",
        text: "Mais texto",
        title: "Parte 2",
      },
      null
    );
    const post = res?.site.posts.find(p => p.id === postId);
    const last = post?.blocks.at(-1);
    expect(last?.type).toBe("postItem");
    expect(last?.props.title).toBe("Parte 2");
    expect(last?.props.media).toBe("https://exemplo.com/v.mp4");
    expect(post?.excerpt).toBe("Mais texto");
  });

  test("alterar um bloco de texto ou de título guarda só o campo dele", () => {
    const { postId, site } = withPost();
    const post = site.posts.find(p => p.id === postId);
    if (!post) throw new Error("sem post");
    post.blocks = [
      { id: "t1", props: { text: "Antigo" }, type: "heading" },
      { id: "t2", props: { text: "Corpo antigo" }, type: "text" },
    ];
    const heading = contentFromBlock(post.blocks[0] as never);
    expect(heading?.title).toBe("Antigo");
    const host = { id: postId, kind: "post" as const };
    const a = applyContent(site, host, { ...EMPTY_CONTENT, title: "Novo título" }, "t1");
    const b = a && applyContent(a.site, host, { ...EMPTY_CONTENT, text: "Corpo novo" }, "t2");
    const blocks = b?.site.posts.find(p => p.id === postId)?.blocks;
    expect(blocks?.[0]?.props).toEqual({ text: "Novo título" });
    expect(blocks?.[1]?.props).toEqual({ text: "Corpo novo" });
  });

  test("remover tira só aquele conteúdo", () => {
    const { postId, site } = withPost();
    const host = { id: postId, kind: "post" as const };
    const added = applyContent(site, host, { ...EMPTY_CONTENT, text: "x" }, null);
    if (!added) throw new Error("não adicionou");
    const after = removeContent(added.site, host, added.id);
    expect(after.posts.find(p => p.id === postId)?.blocks.some(b => b.id === added.id)).toBe(false);
  });

  test("mídia escolhida sem arquivo pede o arquivo", () => {
    expect(contentError({ ...EMPTY_CONTENT, mediaKind: "image", title: "a" })).toContain("imagem");
    expect(contentError(EMPTY_CONTENT)).toContain("Escreva ou envie");
  });
});

describe("editar o próprio post (entrou nele pela prévia)", () => {
  test("o corpo do Portal (Texto e Título) vira um texto e volta igual", () => {
    const site = portal();
    const post = site.posts.find(p => p.blocks.some(b => b.type === "heading"));
    if (!post) throw new Error("sem post com título");
    const body = bodyToText(post.blocks);
    expect(body?.text).toContain("## ");
    const back = textToBody(body?.text ?? "", "");
    expect(back.map(b => b.type)).toEqual(post.blocks.map(b => b.type));
    expect(back.map(b => b.props.text)).toEqual(post.blocks.map(b => b.props.text));
  });

  test("corpo com imagem com link no meio: o texto não é editável aqui", () => {
    const site = portal();
    const post = site.posts[0];
    if (!post) throw new Error("sem post");
    post.blocks = [
      ...post.blocks,
      // Imagem com link próprio: o texto não guarda o link, então fica no editor.
      {
        id: "img",
        props: { src: "https://x.com/a.jpg", url: "https://anunciante.com" },
        type: "image",
      },
    ];
    expect(postToForm(post).textEditable).toBe(false);
    const res = applyPostForm(site, post.id, { ...postToForm(post), title: "Novo" });
    const after = res.posts.find(p => p.id === post.id);
    expect(after?.title).toBe("Novo");
    expect(after?.blocks).toEqual(post.blocks);
  });

  test("salvar: título, categoria, modelo, capa e texto do próprio post (endereço igual)", () => {
    const site = portal();
    const post = site.posts[0];
    if (!post) throw new Error("sem post");
    const form = {
      ...postToForm(post),
      category: `cat:${site.categories[2]?.id}`,
      layout: "small" as const,
      media: "https://x.com/capa.jpg",
      mediaKind: "image" as const,
      text: "Primeiro\n\n## Meio\n\nFim",
      title: "Título novo",
    };
    const after = applyPostForm(site, post.id, form).posts.find(p => p.id === post.id);
    expect(after?.slug).toBe(post.slug);
    expect(after?.title).toBe("Título novo");
    expect(after?.categoryId).toBe(site.categories[2]?.id ?? null);
    expect(after?.layout).toBe("small");
    expect(after?.coverImage).toBe("https://x.com/capa.jpg");
    expect(after?.blocks.map(b => b.type)).toEqual(["text", "heading", "text"]);
  });
});

describe("imagem e vídeo no meio do texto do post", () => {
  test("imagem do corpo vira mídia no texto e volta a ser bloco Imagem; vídeo fica no texto", () => {
    const blocks = textToBody(
      "Antes\n\n![Foto do evento](https://x.com/a.jpg)\n\nMeio\n\n![Reportagem](https://www.youtube.com/watch?v=dQw4w9WgXcQ)\n\nDepois",
      ""
    );
    expect(blocks.map(b => b.type)).toEqual(["text", "image", "text"]);
    expect(blocks[1]?.props.alt).toBe("Foto do evento");
    expect(String(blocks[2]?.props.text)).toContain("![Reportagem](https://www.youtube.com/watch?v=dQw4w9WgXcQ)");
    expect(bodyToText(blocks)?.text).toContain("![Foto do evento](https://x.com/a.jpg)");
  });
});

describe("legenda da capa", () => {
  test("post novo com capa grava a legenda limpa; sem capa, não grava", () => {
    const site = portal();
    const res = applyDraft(
      site,
      draft(site, {
        caption: "  Foto:   Maria Silva \n / Agência ",
        image: "https://exemplo.com/capa.jpg",
        title: "Com legenda",
      }),
      null
    );
    expect(res?.site.posts[0]?.coverCaption).toBe(
      "Foto: Maria Silva / Agência"
    );
    const semCapa = applyDraft(
      site,
      draft(site, { caption: "Sobrou", title: "Sem capa" }),
      null
    );
    expect(semCapa?.site.posts[0]?.coverCaption).toBeUndefined();
  });

  test("editar: o formulário traz a legenda, troca e apaga", () => {
    const site = portal();
    const created = applyDraft(
      site,
      draft(site, {
        caption: "Antiga",
        image: "https://exemplo.com/capa.jpg",
        title: "Editável",
      }),
      null
    );
    const s1 = created?.site as Site;
    const id = s1.posts[0]?.id ?? "";
    const form = postToForm(s1.posts[0] as Site["posts"][number]);
    expect(form.caption).toBe("Antiga");
    const s2 = applyPostForm(s1, id, { ...form, caption: "Nova" });
    expect(s2.posts.find(p => p.id === id)?.coverCaption).toBe("Nova");
    const s3 = applyPostForm(s2, id, { ...form, caption: " " });
    expect(s3.posts.find(p => p.id === id)?.coverCaption).toBeUndefined();
  });

  test("a página do post mostra a legenda logo depois da capa", () => {
    const site = portal();
    const res = applyDraft(
      site,
      draft(site, {
        caption: "Crédito da foto",
        image: "https://exemplo.com/capa.jpg",
        text: "Texto.",
        title: "Post legendado",
      }),
      null
    );
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, {
        mode: "view",
        path: "/post-legendado/",
        site: res?.site as Site,
      })
    );
    const at = html.indexOf("capa.jpg");
    const cap = html.indexOf('class="sb-cover-caption">Crédito da foto<');
    expect(at).toBeGreaterThan(-1);
    expect(cap).toBeGreaterThan(at);
  });
});
