import { describe, expect, test } from "bun:test";
import { fontStylesheet, themeFont, usesFont } from "./fonts.js";

describe("usesFont", () => {
  test("aceita a família com ou sem aspas", () => {
    expect(usesFont("'Raleway', sans-serif", "Raleway")).toBe(true);
    expect(usesFont("Raleway", "Raleway")).toBe(true);
    expect(usesFont("Open Sans", "Open Sans")).toBe(true);
    expect(usesFont("Raleway, sans-serif", "Raleway")).toBe(true);
  });

  test("não confunde famílias de nome parecido", () => {
    expect(usesFont("'Roboto Slab', serif", "Roboto")).toBe(false);
    expect(usesFont("Roboto Slab", "Roboto")).toBe(false);
    expect(usesFont("Flora", "Lora")).toBe(false);
    expect(usesFont(undefined, "Roboto")).toBe(false);
  });
});

describe("fontStylesheet", () => {
  test("site criado com fontes sem aspas ainda baixa as fontes", () => {
    const url = fontStylesheet({
      theme: { fontBody: "Roboto", fontHeading: "Raleway" },
    });
    expect(url).toContain("family=Roboto");
    expect(url).toContain("family=Raleway");
  });

  test("forma com aspas continua igual", () => {
    const url = fontStylesheet({
      theme: {
        fontBody: "'Open Sans', sans-serif",
        fontHeading: "'Montserrat', sans-serif",
      },
    });
    expect(url).toContain("family=Open+Sans");
    expect(url).toContain("family=Montserrat");
  });

  test("themeFont reconhece as duas formas", () => {
    expect(themeFont({ fontBody: "Raleway" })).toBe("Raleway");
    expect(themeFont({ fontBody: "'Raleway', sans-serif" })).toBe("Raleway");
  });
});

describe("fontStylesheet: uma vez por site", () => {
  test("o mesmo site devolve o mesmo resultado; outro objeto (site editado) calcula de novo", () => {
    const site = { theme: { fontBody: "Roboto", fontHeading: "Raleway" } };
    const url = fontStylesheet(site);
    expect(fontStylesheet(site)).toBe(url);
    const edited = { theme: { ...site.theme, fontHeading: "Lora" } };
    expect(fontStylesheet(edited)).toContain("family=Lora");
    expect(fontStylesheet(edited)).not.toContain("family=Raleway");
  });

  test("templates de origem diferentes não se misturam", () => {
    const site = { theme: { fontBody: "Roboto" } };
    const plain = fontStylesheet(site);
    expect(fontStylesheet(site, ["sorveteria"])).toContain("Luckiest");
    expect(fontStylesheet(site)).toBe(plain);
    expect(plain ?? "").not.toContain("Luckiest");
  });
});

describe("fontStylesheet: itálico por fonte", () => {
  test("a variante consultoria pede Noto Serif Display em itálico 300 e Titillium sem o peso 500", () => {
    const url = fontStylesheet({
      theme: { fontBody: "'Roboto', sans-serif", variant: "consultoria" },
    });
    expect(url).toContain("family=Noto+Serif+Display:ital,wght@1,300");
    expect(url).toContain("family=Titillium+Web:wght@200;300&");
    expect(url).toContain("family=Montserrat:wght@300;400;500;600;700;800;900");
  });

  test("tema sem itálico: a URL continua só com wght", () => {
    const url = fontStylesheet({
      theme: {
        fontBody: "'Roboto', sans-serif",
        fontHeading: "'Orbitron', sans-serif",
        variant: "gatilhos",
      },
    });
    expect(url).not.toContain("ital");
    expect(url).toContain("family=Roboto:wght@300;400;500;600;700;900");
    expect(url).toContain("family=Orbitron:wght@400;500;600;700;800;900");
  });
});
