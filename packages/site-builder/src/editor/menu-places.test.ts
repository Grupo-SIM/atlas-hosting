import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import {
  isExternalLink,
  linkTargets,
  menuOnlyItems,
  menuPlaces,
  ownLinks,
  removeMenuAt,
  renameMenuAt,
  targetForLabel,
  targetOf,
} from "./menu-places.js";

const header = (props: Record<string, unknown> = {}): Block => ({
  id: "h",
  props,
  type: "header",
});
const footer = (props: Record<string, unknown> = {}): Block => ({
  id: "f",
  props,
  type: "footer",
});
const site = (h: Block[], f: Block[]) =>
  ({ footer: f, header: h, menu: [] }) as unknown as Site;

describe("menuPlaces", () => {
  test("cabeçalho e rodapé no menu do site: uma lista só", () => {
    const places = menuPlaces(site([header()], [footer({ menuLinks: [] })]));
    expect(places.map(p => p.kind)).toEqual(["menu"]);
    expect(places[0]?.title).toBe("Cabeçalho e rodapé");
  });

  test("rodapé personalizado: Cabeçalho e Rodapé separados", () => {
    const places = menuPlaces(
      site([header()], [footer({ menuLinks: [{ label: "A", url: "/a/" }] })])
    );
    expect(places.map(p => [p.kind, p.title])).toEqual([
      ["menu", "Cabeçalho"],
      ["footerLinks", "Rodapé"],
    ]);
  });

  test("faixa do topo com lista própria ganha o seu grupo", () => {
    const places = menuPlaces(site([header({ topBar: "own" })], [footer()]));
    expect(places.map(p => p.kind)).toEqual(["menu", "topLinks"]);
    // A faixa no automático ou no menu do site não é lista própria.
    expect(menuPlaces(site([header({ topBar: "auto" })], [])).length).toBe(1);
  });

  test("site sem cabeçalho ou rodapé genéricos: só o menu", () => {
    expect(menuPlaces(site([], [])).map(p => p.kind)).toEqual(["menu"]);
  });
});

describe("ownLinks", () => {
  test("lê a lista e ignora o que não tem forma de link", () => {
    const b = footer({ menuLinks: [{ label: "A", url: "/a/" }, null, 3] });
    expect(ownLinks(b, "menuLinks")).toEqual([{ label: "A", url: "/a/" }]);
    expect(ownLinks(undefined, "menuLinks")).toEqual([]);
  });
});

describe("itens do menu na lista de Páginas", () => {
  const withMenu = {
    menu: [
      { href: "/", label: "Início" },
      { href: "/category/politica/", label: "Política" },
      {
        children: [{ href: "/category/saude", label: "Saúde" }],
        href: "/sobre/",
        label: "Sobre",
      },
      { href: "https://outro.site/", label: "Fora" },
      { href: "#contato", label: "Contato" },
      { href: "/category/politica/?x=1", label: "Política de novo" },
    ],
    pages: [
      { slug: "", title: "Início" },
      { slug: "sobre", title: "Sobre" },
    ],
  } as unknown as Site;

  test("só o que leva a algo do site e não é página, sem repetir", () => {
    expect(menuOnlyItems(withMenu)).toEqual([
      { at: [1, null], href: "/category/politica/", label: "Política" },
      { at: [2, 0], href: "/category/saude/", label: "Saúde" },
    ]);
  });

  test("renomear muda o texto do item ou do subitem no menu", () => {
    const a = renameMenuAt(withMenu.menu, [1, null], "Poder");
    expect(a[1]?.label).toBe("Poder");
    const b = renameMenuAt(withMenu.menu, [2, 0], "Bem-estar");
    expect(b[2]?.children?.[0]?.label).toBe("Bem-estar");
    expect(b[2]?.label).toBe("Sobre");
  });
});

describe("remover do menu (lista de Páginas)", () => {
  const menu = [
    { href: "/", label: "Início" },
    {
      children: [
        { href: "/a/", label: "A" },
        { href: "/b/", label: "B" },
      ],
      href: "/x/",
      label: "X",
    },
  ];
  test("item tira ele e os subitens; subitem tira só ele", () => {
    expect(removeMenuAt(menu, [1, null]).map(m => m.label)).toEqual(["Início"]);
    expect(removeMenuAt(menu, [1, 0])[1]?.children).toEqual([
      { href: "/b/", label: "B" },
    ]);
  });
});

describe("link dos itens do menu", () => {
  const s = {
    categories: [{ id: "c1", name: "Política", slug: "politica" }],
    pages: [
      { slug: "", title: "Início" },
      { slug: "sobre", title: "Sobre nós" },
      { slug: "404", title: "Não encontrada" },
    ],
  } as unknown as Site;

  test("destinos: páginas (sem a 404) e categorias, com o endereço montado", () => {
    expect(linkTargets(s).map(t => t.href)).toEqual([
      "/",
      "/sobre/",
      "/category/politica/",
    ]);
  });

  test("externo: outro domínio, e-mail, telefone; caminho do site não", () => {
    expect(isExternalLink("https://diario.gov.br")).toBe(true);
    expect(isExternalLink("//cdn.site.com/x")).toBe(true);
    expect(isExternalLink("mailto:a@b.com")).toBe(true);
    expect(isExternalLink("/sobre/")).toBe(false);
    expect(isExternalLink("#contato")).toBe(false);
  });

  test("acha o destino pelo endereço e pelo nome (sem acento e maiúscula)", () => {
    expect(targetOf(s, "/sobre")?.label).toBe("Sobre nós");
    expect(targetOf(s, "/nada/")).toBeUndefined();
    expect(targetForLabel(s, "politica")).toBe("/category/politica/");
    expect(targetForLabel(s, "Qualquer")).toBe("/");
  });
});
