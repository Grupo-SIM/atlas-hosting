import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { findBlock, insertBlock } from "../editor/tree.js";
import type { Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import { KIT_CSS } from "../renderer/kit.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { exportSiteToStatic } from "../static/exportStatic.js";
import { getTemplate } from "../templates/index.js";
import {
  kitBlocks,
  showcaseCategories,
  showcaseCover,
  whatsappLink,
} from "./kit.js";
import { createBlock, listBlockDefinitions } from "./registry.js";

const KIT_TYPES = kitBlocks.map(b => b.type);

const base = () => {
  const site = structuredClone(getTemplate("portal-noticias")?.site as Site);
  const home = site.pages.find(p => p.slug === "");
  if (!home) throw new Error("sem home");
  home.blocks = KIT_TYPES.map(type => createBlock(type));
  return site;
};

const html = async (site: Site) => {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  return new Response(prelude).text();
};

describe("catálogo de elementos prontos", () => {
  test("são 14, com grupos do catálogo e registrados", () => {
    expect(KIT_TYPES).toHaveLength(14);
    const all = new Set(listBlockDefinitions().map(d => d.type));
    for (const t of KIT_TYPES) expect(all.has(t)).toBe(true);
    expect(new Set(kitBlocks.map(b => b.group))).toEqual(
      new Set([
        "kitHeader",
        "kitHero",
        "kitFeatures",
        "kitSocial",
        "kitConversion",
        "kitInfo",
        "kitVideo",
      ])
    );
  });

  test("todo texto, link e imagem do bloco é campo do painel", () => {
    for (const def of kitBlocks) {
      // Campos de um modal ("Mais detalhes") também são do painel.
      const keys = new Set(
        def.fields.flatMap(f => [
          f.key,
          ...(f.kind === "modal" ? (f.itemFields ?? []).map(i => i.key) : []),
        ])
      );
      for (const key of Object.keys(def.defaults)) {
        // Os vídeos guardados do canal (vídeo automático) não são campo: o editor busca.
        if (def.autoVideo && key === "feed") continue;
        expect(keys.has(key)).toBe(true);
      }
    }
  });

  test("entram montados: o site renderiza os 12 com os textos padrão e continua válido", async () => {
    const site = base();
    expect(siteSchema.safeParse(site).success).toBe(true);
    const out = await html(site);
    for (const text of [
      "Começar agora",
      "Início",
      "A gestão do seu negócio, simples do começo ao fim.",
      "Sua marca merece um site que chama atenção.",
      "Recursos pensados para o seu dia a dia",
      "Tudo conectado, num só lugar",
      "Empresas que já confiam no nosso trabalho",
      "O que dizem sobre nós",
      "Planos que cabem no seu bolso",
      "Comece hoje mesmo",
      "Perguntas frequentes",
      "Todos os direitos reservados.",
    ])
      expect(out).toContain(text);
    // Faixa de logos e depoimentos correm sem fim: o conteúdo vai repetido (o repetido escondido do leitor de tela).
    expect(out.match(/class="kit-marquee-row"/g)?.length).toBe(4);
    expect(out).toContain('aria-hidden="true" class="kit-quote"');
  });

  test("cópias independentes: listas do padrão não são compartilhadas", () => {
    const a = createBlock("kitFaq");
    const b = createBlock("kitFaq");
    expect(a.props.items).toEqual(b.props.items);
    expect(a.props.items).not.toBe(b.props.items);
    (a.props.items as { question: string }[])[0]!.question = "Mudou";
    expect((b.props.items as { question: string }[])[0]!.question).not.toBe(
      "Mudou"
    );
  });

  test("âncora padrão (#precos) só no primeiro: a segunda cópia não repete o id", () => {
    const site = base();
    const home = site.pages.find(p => p.slug === "");
    if (!home) throw new Error("sem home");
    home.blocks = [];
    const one = insertBlock(site, `page:${home.id}`, "kitPricing");
    const two = insertBlock(one.site, `page:${home.id}`, "kitPricing");
    expect(findBlock(two.site, one.id)?.anchor).toBe("precos");
    expect(findBlock(two.site, two.id)?.anchor).toBeUndefined();
  });

  test("tema do site muda as cores: os blocos usam as variáveis do tema", async () => {
    const site = base();
    site.theme.accent = "#ff0055";
    const out = await html(site);
    expect(out).toContain("--sb-accent:#ff0055");
    expect(out).toContain("--k-primary:var(--sb-accent)");
  });

  test("site publicado leva o brilho do bento só nas páginas que têm um", async () => {
    const site = base();
    const files = await exportSiteToStatic(site);
    const home = files.find(f => f.path === "index.html")?.content ?? "";
    expect(home).toContain('closest("[data-kit-glow]")');
    const other = files.find(f => f.path === "404.html")?.content ?? "";
    expect(other).not.toContain('closest("[data-kit-glow]")');
  });
});

describe("Vídeo vertical + lista + WhatsApp", () => {
  test("link do WhatsApp só com os números e a mensagem pronta", () => {
    expect(whatsappLink("+55 (11) 99999-0000", "Olá, quero saber mais")).toBe(
      "https://wa.me/5511999990000?text=Ol%C3%A1%2C%20quero%20saber%20mais"
    );
    expect(whatsappLink("", "oi")).toBe("#");
  });

  test("desenha o quadro do vídeo, a lista e o botão", async () => {
    const site = base();
    const home = site.pages.find(p => p.slug === "");
    const block = createBlock("kitVideoList");
    block.props = {
      ...block.props,
      video: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      whatsapp: "5511999990000",
    };
    if (home) home.blocks = [block];
    const out = await html(site);
    expect(out).toContain("kit-vlist-media is-vertical fit-cover");
    expect(out).toContain("youtube");
    expect(out).toContain("Resposta no mesmo dia");
    expect(out).toContain("https://wa.me/5511999990000?text=");
  });
});

describe("Vitrine de vídeos (estilo streaming)", () => {
  const render = async (props: Record<string, unknown>) => {
    const site = base();
    const home = site.pages.find(p => p.slug === "");
    const block = createBlock("kitVideoShowcase");
    block.props = { ...block.props, ...props };
    if (home) home.blocks = [block];
    return html(site);
  };

  test("categorias na ordem, sem repetir nem diferença de maiúscula", () => {
    expect(
      showcaseCategories([
        { category: "Cortes" },
        { category: "" },
        { category: " cortes " },
        { category: "Podcast" },
      ])
    ).toEqual(["Cortes", "Podcast"]);
  });

  test("1º vídeo no destaque, os outros nos cartões com popup e filtro", async () => {
    const out = await render({
      items: [
        {
          category: "Entrevistas",
          description: "Texto do destaque",
          image: "",
          title: "Destaque",
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        },
        {
          category: "Cortes",
          description: "",
          image: "",
          title: "Reel",
          url: "https://www.instagram.com/reel/ABC123/",
        },
        {
          category: "Podcast",
          description: "",
          image: "https://exemplo.com/capa.jpg",
          title: "Episódio",
          url: "https://youtu.be/aqz-KE-bpKQ",
        },
      ],
    });
    expect(out).toContain('class="kit-vs-hero"');
    expect(out).toContain("Texto do destaque");
    // Capa vazia de link do YouTube vira a do YouTube, com zoom para tirar as faixas.
    expect(out).toContain("i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
    expect(out).toContain("kit-vs-hero-img is-yt");
    // Player do popup: YouTube sem cookies e o embed do Instagram.
    expect(out).toContain(
      'data-sb-video="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"'
    );
    expect(out).toContain(
      'data-sb-video="https://www.instagram.com/reel/ABC123/embed/"'
    );
    // Chips: todos + as categorias da fileira (a do destaque não entra).
    expect(out).toContain(">Destaques</label>");
    expect(out).toContain('data-cat="1"');
    expect(out).toContain('data-cat="2"');
    expect(out).not.toContain(">Entrevistas</label>");
    expect(out).toContain("Instagram não manda capa");
    expect(out).toContain('data-kit-scroll="1"');
  });

  test("sem destaque, todos na grade; site publicado esconde vídeo sem link e sem capa", async () => {
    const items = [
      { category: "", description: "", image: "", title: "Vazio", url: "" },
      {
        category: "",
        description: "",
        image: "",
        title: "Com link",
        url: "https://vimeo.com/76979871",
      },
    ];
    const out = await render({ hero: "no", items, layout: "grid" });
    expect(out).not.toContain('class="kit-vs-hero"');
    expect(out).not.toContain('class="kit-vs-chips"');
    expect(out).not.toContain('data-kit-scroll="');
    expect(out).not.toContain(">Vazio<");
    expect(out).toContain("player.vimeo.com/video/76979871");
  });

  test("capa: automática pega a do vídeo; escolhida usa a imagem", () => {
    const yt = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    const thumb = "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg";
    // A foto de exemplo do item não esconde a capa do vídeo colado.
    expect(
      showcaseCover({ cover: "auto", image: "foto.jpg", url: yt })
    ).toEqual({
      src: thumb,
      yt: true,
    });
    expect(
      showcaseCover({ cover: "custom", image: "minha.jpg", url: yt })
    ).toEqual({ src: "minha.jpg", yt: false });
    // Escolher sem enviar imagem: continua a do vídeo.
    expect(showcaseCover({ cover: "custom", image: "", url: yt }).src).toBe(
      thumb
    );
    // Vídeo sem capa automática (Instagram) e sem link: a imagem guardada.
    const ig = "https://www.instagram.com/reel/ABC123/";
    expect(
      showcaseCover({ cover: "auto", image: "capa.jpg", url: ig }).src
    ).toBe("capa.jpg");
    expect(showcaseCover({ cover: "auto", image: "", url: ig }).src).toBe("");
  });

  test("duas vitrines iguais na página têm filtros separados", async () => {
    const site = base();
    const home = site.pages.find(p => p.slug === "");
    const a = createBlock("kitVideoShowcase");
    const b = { ...createBlock("kitVideoShowcase"), props: a.props };
    if (home) home.blocks = [a, b];
    const out = await html(site);
    expect(out).toContain(`name="kit-vs-${a.id}"`);
    expect(out).toContain(`name="kit-vs-${b.id}"`);
    expect(a.id).not.toBe(b.id);
  });

  test("mais fileiras: cada uma abaixo da outra, com título e vídeos próprios", async () => {
    const v = (id: string, category = "") => ({
      category,
      cover: "auto",
      description: "",
      image: "",
      title: `Vídeo ${id}`,
      url: `https://www.youtube.com/watch?v=${id}`,
    });
    const out = await render({
      hero: "no",
      items: [v("aaaaaaaaaaa", "Cortes")],
      rows: [
        { items: [v("bbbbbbbbbbb", "Podcast")], title: "Mais assistidos" },
        { items: [], title: "Vazia" },
      ],
      rowTitle: "Novidades",
    });
    expect(out.match(/class="kit-vs-rowbox"/g)).toHaveLength(2);
    expect(out).toContain(">Novidades</h3>");
    expect(out).toContain(">Mais assistidos</h3>");
    // No site, fileira sem vídeo não aparece.
    expect(out).not.toContain(">Vazia</h3>");
    expect(out).toContain("youtube-nocookie.com/embed/bbbbbbbbbbb");
    // Os chips juntam as categorias de todas as fileiras.
    expect(out).toContain(">Cortes</label>");
    expect(out).toContain(">Podcast</label>");
    // O editor acha o campo pelo que foi clicado: a 1ª fileira abre os vídeos e "Mais fileiras", cada cartão o seu vídeo.
    expect(out).toContain('data-sb-field="items rows"');
    expect(out).toContain('data-sb-field="items.0"');
    expect(out).toContain('data-sb-field="rows.0"');
  });

  test("CSS tem uma regra de filtro por chip", () => {
    expect(KIT_CSS).toContain(
      'input[value="12"]:checked) .kit-vs-card:not([data-cat="12"])'
    );
  });
});
