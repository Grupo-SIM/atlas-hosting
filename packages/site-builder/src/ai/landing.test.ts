import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { listBlockDefinitions } from "../blocks/registry.js";
import { insertBlockAt } from "../editor/tree.js";
import { SiteRenderer } from "../index.js";
import type { Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import {
  buildLandingPrompt,
  isLandingBlock,
  LANDING_TOOLS,
  landingSite,
  runLandingTool,
} from "./landing.js";

const site = landingSite("Studio Aurora");
const home = { end: true, root: "page:page-home" } as const;
const page = (s: Site, path = "/") =>
  renderToStaticMarkup(createElement(SiteRenderer, { path, site: s }));

const HERO = {
  ancora: "topo",
  css: ".hero{padding:96px 24px}.hero h1{font-size:64px}",
  html: '<section class="hero"><h1>Tudo em um <em>só</em> lugar</h1>\n<p>Texto de apoio &amp; mais</p><a class="btn" href="#planos">Começar</a></section>',
  nome: "Destaque",
};
const withHero = () => {
  const out = runLandingTool(site, "criar_secao", HERO);
  return { ...out, id: (out.result as { id: string }).id };
};

test("o ponto de partida é uma página vazia e a 404, sem nada de template", () => {
  expect(site.pages.map(p => p.slug)).toEqual(["", "404"]);
  expect(siteSchema.safeParse(site).success).toBe(true);
  expect(site.pages[0].blocks).toEqual([]);
  expect(site.theme.variant).toBeUndefined();
  expect(page(site, "/nao-existe")).toContain("Página não encontrada");
});

test("a IA não recebe nem usa os blocos prontos: só escreve seções", () => {
  const names = LANDING_TOOLS.map(t => t.name);
  for (const name of [
    "adicionar_bloco",
    "tipos_de_bloco",
    "editar_bloco",
    "criar_pagina",
    "criar_post",
  ]) {
    expect(names).not.toContain(name);
    expect(() =>
      runLandingTool(site, name, { raiz: "page:page-home", tipo: "hero" })
    ).toThrow("landing page");
  }
  expect(
    listBlockDefinitions()
      .map(d => d.type)
      .filter(isLandingBlock)
  ).toEqual(["aiSection"]);
});

test("o prompt é curto e não leva o manual do editor nem os templates", () => {
  const prompt = buildLandingPrompt(withHero().site);
  expect(prompt.length).toBeLessThan(12_000);
  expect(prompt).not.toMatch(/kit[A-Z]|Ctrl\+|painel da direita/);
  expect(prompt).toContain("Destaque | #topo");
  expect(prompt.startsWith("Idioma: português do Brasil")).toBe(true);
});

test("a seção sai na página com o HTML e o CSS dela", () => {
  const { change, id, result, site: next } = withHero();
  expect(change).toBe("Criou a seção Destaque");
  expect(result).toMatchObject({ links_sem_secao: ["#planos"] });
  expect(siteSchema.safeParse(next).success).toBe(true);
  const html = page(next);
  expect(html).toContain("<h1>Tudo em um <em>só</em> lugar</h1>");
  expect(html).toContain("Texto de apoio &amp; mais");
  expect(html).toMatch(/id="topo"/);
  expect(html).toMatch(/\.sb \.ais-\w+ \.x-hero\{padding:96px 24px\}/);
  expect(next.pages[0].blocks[0].id).toBe(id);
});

test("formulário, script e imagem inventada saem, e o resto da seção fica", () => {
  const create = (html: string, user = "") =>
    runLandingTool(site, "criar_secao", { html, nome: "X" }, user);
  const img = '<p>a</p><img src="https://x.test/a.png" alt="A">';
  for (const [html, aviso] of [
    ["<p>a</p><form><input></form>", "form"],
    ["<p>a</p><script>1</script>", "script"],
    [img, "não foi enviada"],
  ]) {
    const out = create(html);
    expect(JSON.stringify(out.result)).toContain(aviso);
    expect(out.site.pages[0].blocks[0].props).toMatchObject({
      html: "<p>{{t:0}}</p>",
      images: [],
    });
  }
  expect(() => create("<form><input></form>")).toThrow("conteúdo visível");
  expect(page(create(img, "use https://x.test/a.png").site)).toContain(
    'src="https://x.test/a.png"'
  );
});

test("seções criadas juntas se encontram pelo nome, e a âncora não se repete", () => {
  const { id, site: first } = withHero();
  const add = (s: Site, nome: string, depois_de: string, ancora = "") =>
    runLandingTool(s, "criar_secao", {
      ancora,
      depois_de,
      html: "<p>a</p>",
      nome,
    });
  const second = add(first, "Preços", "destaque", "topo").site;
  expect(second.pages[0].blocks.map(b => b.anchor)).toEqual([
    undefined,
    "topo",
  ]);
  const third = add(second, "Fim", "seção que não há");
  expect(third.site.pages[0].blocks.at(-1)?.props.name).toBe("Fim");
  expect(JSON.stringify(third.result)).toContain("entrou no fim");
  const edited = runLandingTool(third.site, "editar_secao", {
    id: "Destaque",
    nome: "Início",
  }).site;
  expect(edited.pages[0].blocks[0]).toMatchObject({
    id,
    props: { name: "Início" },
  });
});

test("main e button viram outra tag sem perder o estilo", () => {
  const out = runLandingTool(site, "criar_secao", {
    css: 'main{padding:9px}main h2,.a > button:hover{color:red}[data-x="main"] .main{top:0}',
    html: '<div class="a"><aside>x</aside><main class="b"><div>y</div><h2>t</h2></main><button class="btn">ok</button></div>',
    nome: "App",
  }).site;
  const html = page(out);
  expect(html).toContain(
    '<div class="x-tag-main x-b"><div>y</div><h2>t</h2></div><span class="x-tag-button x-btn">ok</span></div>'
  );
  expect(html).toContain(".x-tag-main{padding:9px}");
  expect(html).toMatch(
    /\.x-tag-main h2,\.sb \.ais-\w+ \.x-a > \.x-tag-button:hover\{color:red\}/
  );
  expect(html).toContain('[data-x="main"] .x-main{top:0}');
});

test("trocar_trecho muda texto e CSS e guarda o que a pessoa editou", () => {
  const { id, site: first } = withHero();
  const edited = structuredClone(first);
  (edited.pages[0].blocks[0].props.texts as { value: string }[])[0].value =
    "Editado à mão";
  const swap = (s: Site, de: string, para: string) =>
    runLandingTool(s, "trocar_trecho", { de, id, para }).site;
  let next = swap(edited, "Começar", "Criar conta");
  next = swap(next, "font-size:64px", "font-size:48px");
  const html = page(next);
  expect(html).toContain("Editado à mão");
  expect(html).toContain("Criar conta");
  expect(html).toContain("font-size:48px");
  expect(() => swap(next, "não existe", "x")).toThrow("Código atual");
});

test("depois_de coloca a seção no lugar certo", () => {
  const { id, site: first } = withHero();
  const add = (s: Site, nome: string, depois_de?: string) =>
    runLandingTool(s, "criar_secao", { depois_de, html: "<p>a</p>", nome })
      .site;
  const next = add(add(add(first, "Fim"), "Meio", id), "Menu", "inicio");
  expect(next.pages[0].blocks.map(b => b.props.name)).toEqual([
    "Menu",
    "Destaque",
    "Meio",
    "Fim",
  ]);
});

test("bloco antigo não é editado nem duplicado, mas pode ser removido", () => {
  const old = insertBlockAt(site, "hero", home);
  for (const name of ["editar_secao", "duplicar_bloco"])
    expect(() =>
      runLandingTool(old.site, name, { id: old.id, nome: "x" })
    ).toThrow("landing page");
  expect(
    runLandingTool(old.site, "remover_bloco", { id: old.id }).change
  ).toBeTruthy();
});
