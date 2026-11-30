import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import { menuPlaces, ownLinks } from "./menu-places.js";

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
