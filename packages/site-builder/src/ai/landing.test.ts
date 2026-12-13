import { expect, test } from "bun:test";
import { listBlockDefinitions } from "../blocks/registry.js";
import { insertBlockAt } from "../editor/tree.js";
import { siteSchema } from "../model/schema.js";
import {
  isLandingBlock,
  LANDING_TOOLS,
  landingSite,
  runLandingTool,
} from "./landing.js";

const site = landingSite("Studio Aurora");
const home = { end: true, root: "page:page-home" } as const;

test("o ponto de partida é uma página vazia e a 404, sem nada de template", () => {
  expect(site.pages.map(p => p.slug)).toEqual(["", "404"]);
  expect(siteSchema.safeParse(site).success).toBe(true);
  expect(site.name).toBe("Studio Aurora");
  expect(site.pages[0].blocks).toEqual([]);
  expect(site.theme.variant).toBeUndefined();
  expect(JSON.stringify(site).toLowerCase()).not.toContain("atlas");
});

test("a IA não recebe nem executa ferramentas de página, post ou categoria", () => {
  const names = LANDING_TOOLS.map(t => t.name);
  for (const name of [
    "criar_pagina",
    "duplicar_pagina",
    "criar_post",
    "criar_categoria",
    "colocar_video",
  ]) {
    expect(names).not.toContain(name);
    expect(() => runLandingTool(site, name, { titulo: "x" })).toThrow(
      "landing page"
    );
  }
});

test("blocos que recebem dados ou listam posts ficam fora do catálogo", () => {
  const { result } = runLandingTool(site, "tipos_de_bloco");
  const types = (result as { tipo: string }[]).map(t => t.tipo);
  for (const type of [
    "mrCapture",
    "zyNewsletter",
    "hfNewsletter",
    "hfContactForm",
    "ddContactForm",
    "ddSubscribe",
    "svContact",
    "postList",
    "siteEmbed",
  ])
    expect(types).not.toContain(type);
  for (const type of ["hero", "button", "whatsappFloat", "testimonials"])
    expect(types).toContain(type);
});

test("nenhum bloco liberado envia formulário por POST", async () => {
  const { createBlock } = await import("../blocks/registry.js");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { SiteRenderer } = await import("../index.js");
  const { createElement } = await import("react");
  for (const def of listBlockDefinitions().filter(d =>
    isLandingBlock(d.type)
  )) {
    const page = { ...site.pages[0], blocks: [createBlock(def.type)] };
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, {
        path: "/",
        site: { ...site, pages: [page] },
      })
    );
    expect(`${def.type}: ${/<form[^>]*method="post"/i.test(html)}`).toBe(
      `${def.type}: false`
    );
  }
});

test("bloco proibido não entra, não é editado nem duplicado, mas pode ser removido", () => {
  expect(() =>
    runLandingTool(site, "adicionar_bloco", {
      raiz: "page:page-home",
      tipo: "mrCapture",
    })
  ).toThrow("landing page");
  const old = insertBlockAt(site, "mrCapture", home);
  for (const name of ["editar_bloco", "duplicar_bloco"])
    expect(() =>
      runLandingTool(old.site, name, { id: old.id, props: {} })
    ).toThrow("landing page");
  expect(
    runLandingTool(old.site, "remover_bloco", { id: old.id }).change
  ).toBeTruthy();
});

test("bloco comum de landing page entra normalmente", () => {
  const out = runLandingTool(site, "adicionar_bloco", {
    raiz: "page:page-home",
    tipo: "hero",
  });
  expect(out.change).toContain("Hero");
});

test("a 404 do projeto em branco mostra o próprio texto, não o de exemplo do bloco", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { SiteRenderer } = await import("../index.js");
  const { createElement } = await import("react");
  const html = renderToStaticMarkup(
    createElement(SiteRenderer, { path: "/nao-existe", site })
  );
  expect(html).toContain("Página não encontrada");
  expect(html).toContain("Voltar para o início");
  expect(html).not.toContain("Ver exemplos");
});
