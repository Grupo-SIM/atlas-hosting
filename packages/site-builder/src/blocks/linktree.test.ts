import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ELEMENT_GROUPS } from "../editor/element-groups.js";
import { addBlockPage } from "../editor/site-ops.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate, listTemplates } from "../templates/index.js";
import {
  GENERAL_ICONS,
  iconMatches,
  LINK_ICONS,
  linkIconFor,
  NO_ICON,
} from "./link-icons.js";
import { LINKTREE_MODELS, linktreeModelProps } from "./linktree.js";
import { createBlock, getBlockDefinition } from "./registry.js";
import type { RenderContext } from "./types.js";

const ctx = {
  basePath: "",
  current: {},
  mode: "view",
  query: {},
} as never as RenderContext;
const def = getBlockDefinition("kitLinktree");
const draw = (props: Record<string, unknown>, c = ctx) => {
  if (!def) throw new Error("kitLinktree");
  return renderToStaticMarkup(
    def.render({ ...def.defaults, ...props }, c, []) as never
  );
};

describe("Página de links (Linktree)", () => {
  test("está no painel Elementos, na categoria Linktree, e vira página própria", () => {
    expect(def?.group).toBe("kitLinktree");
    expect(ELEMENT_GROUPS.some(g => g.id === "kitLinktree")).toBe(true);
    expect(def?.page).toEqual({ slug: "links", title: "Links" });
  });

  test("cinco modelos, cada um desenha os links, as redes e o visual dele", () => {
    expect(LINKTREE_MODELS.map(m => m.id)).toEqual([
      "elegante",
      "escuro",
      "foto",
      "gradiente",
      "banners",
    ]);
    for (const m of LINKTREE_MODELS) {
      const props = linktreeModelProps(m.id);
      const html = draw(props);
      const links = props.links as unknown[];
      expect(html.match(/class="lt-link[ "]/g)?.length).toBe(links.length);
      expect(html).toContain(`lt-btn-${props.btnStyle}`);
      expect(html).toContain(`lt-hv-${props.hoverFx}`);
      expect(html).toContain('data-sb-field="links.0"');
      if (props.socialsAt !== "none")
        expect(html).toContain('data-sb-field="socials.0"');
      expect(props.look).toBe(m.id);
    }
    expect(draw({ frame: "card" })).toContain("lt-card");
    expect(draw(linktreeModelProps("foto"))).toContain("lt-bgmedia");
    expect(draw(linktreeModelProps("elegante"))).toContain("lt-cover");
  });

  test("banners: imagem enchendo o link, texto por cima opcional, destaque com borda; sem imagem continua botão", () => {
    const props = linktreeModelProps("banners");
    const html = draw(props);
    expect(html.match(/class="lt-link lt-banner/g)?.length).toBe(3);
    expect(html).toContain('class="lt-link lt-banner lt-hl"');
    expect(html).toContain("lt-banner-txt");
    expect(html).toContain("lt-pat-grid");
    expect(html).toContain("lt-glow");
    // Título com **destaque** e a fonte de impacto (o nome entre aspas faz o renderer baixar a fonte).
    expect(html).toContain("<strong>NOSSO CONTEÚDO</strong>");
    expect(html).toContain("lt-display");
    expect(html).toContain("&#x27;Anton&#x27;");
    const plain = draw({ ...props, bannerText: "no" });
    expect(plain).not.toContain("lt-banner-txt");
    expect(plain).toContain('aria-label="MÉTODO"');
    const mixed = draw({
      ...props,
      links: [{ image: "", label: "Sem imagem", url: "#" }],
    });
    expect(mixed).not.toContain("lt-banner");
    expect(mixed).toContain("Sem imagem");
  });

  test("voltar de Banners para outro modelo zera o que só ele tinha", () => {
    const extra = def?.derive?.(
      "look",
      { ...linktreeModelProps("banners"), look: "elegante" },
      {} as never
    );
    expect(extra?.linkLayout).toBe("button");
    expect(extra?.bgPattern).toBe("none");
    expect(extra?.glow).toBe("");
    expect(extra?.nameFont).toBe("");
  });

  test("fonte fora da lista vira a do site", () => {
    expect(draw({ font: "x;color:red" })).not.toContain("x;color:red");
  });

  test("trocar o Modelo muda só o visual: os links e textos continuam", () => {
    const props = {
      ...def?.defaults,
      links: [{ label: "Meu link", url: "https://x.com/eu" }],
      look: "gradiente",
      name: "Fulana",
    };
    const extra = def?.derive?.("look", props, {} as never) ?? {};
    expect(extra.btnStyle).toBe("shadow");
    expect(extra.hoverFx).toBe("push");
    expect(extra).not.toHaveProperty("links");
    expect(extra).not.toHaveProperty("name");
    expect(def?.derive?.("name", props, {} as never)).toBeUndefined();
  });

  test("Foto de fundo sem foto traz a do modelo; com foto, mantém a sua", () => {
    const base = { ...def?.defaults, bgImage: "", look: "foto" };
    const sem = def?.derive?.("look", base, {} as never) ?? {};
    expect(sem.bgType).toBe("image");
    expect(String(sem.bgImage)).toContain("unsplash");
    const minha = "https://exemplo.com/minha.jpg";
    const com =
      def?.derive?.("look", { ...base, bgImage: minha }, {} as never) ?? {};
    expect(com).not.toHaveProperty("bgImage");
  });

  test("modelo e fundo (cor, degradê ou foto) ficam na aba Estilo, e não em Conteúdo", () => {
    const pinned = (def?.fields ?? [])
      .filter(f => f.pin === "style")
      .map(f => f.key);
    expect(pinned).toEqual([
      "look",
      "bgType",
      "bg",
      "bg2",
      "bgAngle",
      "bgImage",
      "bgOverlay",
      "glow",
    ]);
    expect(def?.fields.some(f => f.pin === true)).toBe(false);
    const html = draw({
      bgImage: "https://exemplo.com/fundo.jpg",
      bgType: "image",
    });
    expect(html).toContain("lt-bgmedia");
    expect(
      draw({ bg: "#111111", bg2: "#ff0000", bgType: "gradient" })
    ).toContain("linear-gradient(180deg, #111111, #ff0000)");
  });

  test("foto de fundo e cor do gradiente no topo valem juntas; a cor aparece em qualquer fundo", () => {
    const glow = def?.fields.find(f => f.key === "glow");
    expect(glow?.showWhen).toBeUndefined();
    const props = {
      ...linktreeModelProps("banners"),
      bgImage: "https://exemplo.com/fundo.jpg",
      bgType: "image",
      glow: "#00aaff",
    };
    const html = draw(props);
    expect(html).toContain("lt-bgmedia");
    expect(html).toContain("https://exemplo.com/fundo.jpg");
    expect(html).toContain("lt-glow");
    expect(html).toContain("--lt-glow:#00aaff");
    expect(draw({ ...props, glow: "" })).not.toContain("lt-glow");
  });

  test("botão: ícone da galeria, automático pelo link ou nenhum; destaque, subtítulo e nova aba", () => {
    const html = draw({
      arrow: "chevron",
      iconStyle: "plain",
      links: [
        {
          icon: "agenda",
          label: "Agendar",
          sub: "Escolha o horário",
          url: "/agenda",
        },
        { icon: "", label: "Insta", url: "https://instagram.com/eu" },
        { icon: NO_ICON, label: "Sem", url: "#" },
        { highlight: "yes", label: "Loja", url: "https://loja.com" },
      ],
    });
    expect(html.match(/class="lt-ico"/g)?.length).toBe(2);
    expect(html).toContain('class="lt-link lt-hl"');
    expect(html).toContain("<small>Escolha o horário</small>");
    expect(html).toContain('href="/agenda"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("lt-arrow-chevron");
    // "Sem ícones" esconde todos.
    expect(draw({ iconStyle: "none" })).not.toContain('class="lt-ico"');
  });

  test("cores inválidas viram vazio (não entram no style)", () => {
    const html = draw({ btnBg: "red;background:url(x)", textColor: "#12345g" });
    expect(html).not.toContain("url(x)");
    expect(html).not.toContain("--lt-btn:");
    expect(html).not.toContain("#12345g");
    expect(draw({ btnBg: "rgba(0,0,0,.5)" })).toContain(
      "--lt-btn:rgba(0,0,0,.5)"
    );
  });

  test("hover: só as cores preenchidas ligam a troca; a entrada animada só no site publicado", () => {
    const html = draw({ hoverBg: "#ffffff", hoverBorder: "", hoverText: "" });
    expect(html).toContain("lt-hv-bg");
    expect(html).not.toContain("lt-hv-text");
    expect(html).not.toContain("lt-hv-border");
    expect(draw({ animate: "yes" })).toContain("lt-anim");
    expect(draw({ animate: "yes" }, { ...ctx, mode: "edit" })).not.toContain(
      "lt-anim"
    );
  });
});

describe("Galeria de ícones", () => {
  test("ids únicos; redes e ícones gerais", () => {
    const ids = LINK_ICONS.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("instagram");
    expect(ids).toContain("tiktok");
    expect(GENERAL_ICONS.length).toBeGreaterThan(20);
  });

  test("automático pelo link, escolhido, ou nenhum", () => {
    expect(linkIconFor("", "https://youtube.com/@canal")?.id).toBe("youtube");
    expect(linkIconFor("", "https://exemplo.com")).toBeUndefined();
    expect(linkIconFor("loja", "https://youtube.com")?.id).toBe("loja");
    expect(linkIconFor(NO_ICON, "https://youtube.com")).toBeUndefined();
  });

  test("busca pelo nome e pelos apelidos, sem acento", () => {
    const find = (q: string) =>
      LINK_ICONS.filter(i => iconMatches(i, q)).map(i => i.id);
    expect(find("agendamento")).toContain("agenda");
    expect(find("musica")).toContain("musica");
    expect(find("zap")).toContain("whatsapp");
  });
});

describe("Página nova com o elemento", () => {
  test("cria a página sem cabeçalho e rodapé, publicada, em /links/ (ou /links-2/)", () => {
    const template = listTemplates()[0];
    const site = template ? getTemplate(template.id)?.site : undefined;
    if (!site) throw new Error("sem template");
    const block = createBlock("kitLinktree");
    const first = addBlockPage(site, block, { slug: "links", title: "Links" });
    expect(first.page.bare).toBe(true);
    expect(first.page.status).toBe("published");
    expect(first.page.blocks[0]?.id).toBe(first.blockId);
    expect(first.blockId).not.toBe(block.id);
    const second = addBlockPage(first.site, block, {
      slug: "links",
      title: "Links",
    });
    expect(second.page.slug).not.toBe(first.page.slug);
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, {
        mode: "view",
        path: `/${first.page.slug}/`,
        site: first.site,
      })
    );
    expect(html).toContain("lt-link");
  });
});
