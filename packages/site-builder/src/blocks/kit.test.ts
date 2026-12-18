import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { findBlock, insertBlock } from "../editor/tree.js";
import type { Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { exportSiteToStatic } from "../static/exportStatic.js";
import { getTemplate } from "../templates/index.js";
import { kitBlocks, whatsappLink } from "./kit.js";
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
  test("são 13, com grupos do catálogo e registrados", () => {
    expect(KIT_TYPES).toHaveLength(13);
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
