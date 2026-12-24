import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { getBlockDefinition } from "../../blocks/registry.js";
import type { Block, Site } from "../../model/index.js";
import { siteSchema } from "../../model/schema.js";
import { MAGMA_ASSETS, magmaCss } from "../../renderer/magma.js";
import { MAGMA_RUNTIME_FILE } from "../../renderer/magma-runtime.js";
import { SiteRenderer } from "../../renderer/SiteRenderer.js";
import { exportSiteToStatic } from "../../static/exportStatic.js";
import { getTemplate, listTemplates } from "../index.js";
import { PROJECTS } from "./projects.js";

const template = getTemplate("magma");
if (!template) throw new Error("template magma não registrado");
const { site } = template;

const allBlocks = (blocks: Block[]): Block[] =>
  blocks.flatMap(b => [b, ...allBlocks(b.children ?? [])]);

const everyBlock = (s: Site) => [
  ...s.pages.flatMap(p => allBlocks(p.blocks)),
  ...allBlocks(s.header),
  ...allBlocks(s.footer),
];

async function html(s: Site, path: string, mode: "edit" | "view" = "view") {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { mode, path, site: s, skipFxRuntime: true })
  );
  return new Response(prelude).text();
}

const dados = (out: string) => {
  const json =
    /<script class="mm-dados" type="application\/json">([\s\S]*?)<\/script>/.exec(
      out
    )?.[1];
  if (!json) throw new Error("sem mm-dados");
  return JSON.parse(json) as {
    projetos: { nome: string; card: string; prints: string[] }[];
  };
};

const withProps = (props: Record<string, unknown>): Site => ({
  ...site,
  pages: site.pages.map((p, i) =>
    i === 0
      ? {
          ...p,
          blocks: p.blocks.map(b =>
            b.type === "mmPortfolio"
              ? { ...b, props: { ...b.props, ...props } }
              : b
          ),
        }
      : p
  ),
});

describe("template magma", () => {
  test("aparece na tela de escolha com tags e contagem de páginas", () => {
    const meta = listTemplates().find(t => t.id === "magma");
    expect(meta?.name).toBe("Magma");
    expect(meta?.tags).toEqual(["Portfólio", "3D", "Landing"]);
    expect(meta?.pageCount).toBe(site.pages.length);
  });

  test("o modo Dev abre em conversa, também na cópia do WordPress", () => {
    expect(template.editor).toBe("chat");
    expect(getTemplate("wp-magma")?.editor).toBe("chat");
    expect(getTemplate("margem")?.editor).toBeUndefined();
  });

  test("passa no siteSchema", () => {
    const parsed = siteSchema.safeParse(site);
    if (!parsed.success) console.error(parsed.error.issues.slice(0, 5));
    expect(parsed.success).toBe(true);
  });

  test("toda prop de bloco é válida para o schema do bloco (nada cai nos defaults)", () => {
    for (const b of everyBlock(site)) {
      const def = getBlockDefinition(b.type);
      expect(def, b.type).toBeDefined();
      const parsed = def?.schema.safeParse(b.props);
      if (!parsed?.success) console.error(b.type, parsed?.error.issues);
      expect(parsed?.success).toBe(true);
    }
  });

  test("os 30 projetos do poço (10 colunas × 3 fileiras), todos com as 5 imagens no public", () => {
    expect(PROJECTS).toHaveLength(30);
    expect(new Set(PROJECTS.map(p => p.id)).size).toBe(30);
    const pub = new URL(
      "../../../../../frontend/public/magma/",
      import.meta.url
    );
    for (const p of PROJECTS)
      for (const f of ["capa", "card", "card-p", "1", "2"])
        expect(
          existsSync(new URL(`projetos/${p.id}/${f}.webp`, pub)),
          `${p.id}/${f}`
        ).toBe(true);
    for (const f of [
      "poster.webp",
      "poster-celular.webp",
      "modelo/caio.glb",
      "modelo/caio-celular.glb",
      MAGMA_RUNTIME_FILE,
    ])
      expect(existsSync(new URL(f, pub)), f).toBe(true);
  });

  test("site publicado: a cena inteira com os dados que o runtime lê", async () => {
    const out = await html(site, "/");
    expect(out).toContain('data-mm="portfolio"');
    expect(out).toContain('class="palco"');
    expect(out).toContain("sb-mm");
    for (const c of [
      "hero",
      "etiqueta",
      "case",
      "obras painel",
      "menu painel",
      "contato painel",
    ])
      expect(out).toContain(`class="${c}`);
    const d = dados(out);
    expect(d.projetos).toHaveLength(30);
    expect(d.projetos[0]?.card).toBe(`${MAGMA_ASSETS}projetos/sopro/card.webp`);
    expect(d.projetos[0]?.prints).toHaveLength(2);
    expect(out).not.toContain("data-sb-field");
  });

  test("um texto com </script> não fecha o JSON dos dados", async () => {
    const out = await html(
      withProps({
        projects: [
          {
            ...PROJECTS[0],
            card: "",
            cardSmall: "",
            cover: "",
            name: "</script><script>alert(1)</script>",
            print1: "",
            print2: "",
            text: "a",
          },
        ],
      }),
      "/"
    );
    expect(out).not.toContain("<script>alert(1)");
    expect(dados(out).projetos[0]?.nome).toBe(
      "</script><script>alert(1)</script>"
    );
  });

  test("no editor: versão estática, sem script nem canvas, com os campos clicáveis", async () => {
    const out = await html(site, "/", "edit");
    expect(out).not.toContain('class="palco"');
    expect(out).not.toContain("mm-dados");
    expect(out).toContain("mm-e-tela");
    expect(out).toContain('data-sb-field="titleLine1"');
  });

  test("o CSS fica preso à raiz do template (não vaza para o editor)", () => {
    expect(magmaCss).not.toMatch(/(^|[},])\s*(:root|body|html)\s*[{,]/m);
    expect(magmaCss).not.toContain("backdrop-filter");
  });

  test("exporta as rotas com o runtime do Magma só na home", async () => {
    const files = await exportSiteToStatic(site);
    expect(
      files
        .map(f => f.path)
        .filter(p => p.endsWith(".html"))
        .sort()
    ).toEqual(["404.html", "404/index.html", "index.html"]);
    const tag = `<script src="${MAGMA_ASSETS}${MAGMA_RUNTIME_FILE}" defer></script>`;
    expect(files.find(f => f.path === "index.html")?.content).toContain(tag);
    expect(files.find(f => f.path === "404.html")?.content).not.toContain(
      MAGMA_RUNTIME_FILE
    );
  }, 60_000);

  test("outros templates não levam o runtime do Magma", async () => {
    const other = getTemplate("blog-viagens");
    if (!other) throw new Error("blog-viagens sumiu");
    const files = await exportSiteToStatic(other.site);
    expect(files.some(f => f.content.includes("magma/runtime-"))).toBe(false);
  }, 60_000);
});
