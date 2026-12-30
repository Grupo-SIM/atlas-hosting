import { describe, expect, test } from "bun:test";
import { FONT_CATALOG } from "../renderer/font-catalog.js";
import {
  ALL_FONTS,
  fontStylesheet,
  fontWeights,
  quotedFonts,
  SITE_FONTS,
} from "../renderer/fonts.js";
import { parseFaces, sampleUrl } from "./font-preview.js";
import {
  documentFonts,
  FONT_STYLES,
  fontName,
  fontsOfStyle,
  POPULAR_FONTS,
  recommendedFonts,
  searchFonts,
  withRecent,
} from "./font-styles.js";
import { DOCUMENT_STYLES, stylePatch, TEXT_EFFECTS } from "./text-presets.js";

describe("catálogo de fontes", () => {
  test("sem repetição, com peso 400, e as de base dos templates na frente", () => {
    expect(new Set(ALL_FONTS).size).toBe(ALL_FONTS.length);
    expect(ALL_FONTS.slice(0, SITE_FONTS.length)).toEqual([...SITE_FONTS]);
    expect(ALL_FONTS.length).toBeGreaterThan(250);
    for (const f of FONT_CATALOG) {
      expect(f.name).toMatch(/^[A-Z][A-Za-z0-9 ]+$/);
      expect(f.weights).toContain(400);
      // O site carrega pelo menos um peso dela (sem nenhum, o Google recusa o CSS inteiro).
      expect(fontWeights(f.name).length).toBeGreaterThan(0);
    }
  });

  test("uma fonte do catálogo usada num item entra no CSS do site", () => {
    const site = {
      pages: [{ style: { fontFamily: "'Great Vibes', sans-serif" } }],
      theme: { fontBody: "'Inter', sans-serif" },
    };
    expect(fontStylesheet(site)).toContain("family=Great+Vibes:wght@");
    expect(fontStylesheet({ theme: { fontBody: "'Urbanist'" } })).toContain(
      "family=Urbanist"
    );
  });

  test("fontes citadas: apóstrofo no texto não atrapalha e nome solto não conta", () => {
    const json = `D'Água 'Lora' it's 'Anton', sans-serif 'Fonte Falsa' Roboto`;
    expect([...quotedFonts(json)]).toEqual(["Lora", "Anton"]);
  });
});

describe("painel de fontes", () => {
  test("todo estilo tem fontes, a do botão existe e nada fora do catálogo", () => {
    const known = new Set(ALL_FONTS);
    for (const g of FONT_STYLES) {
      const list = fontsOfStyle(g.id);
      expect(list.length).toBeGreaterThan(5);
      expect(list.every(f => known.has(f))).toBe(true);
      expect(known.has(g.sample)).toBe(true);
    }
    expect(new Set(POPULAR_FONTS).size).toBe(ALL_FONTS.length);
  });

  test("busca por nome (o que começa vem antes) e por estilo, sem ligar para acento", () => {
    expect(searchFonts("playfair")[0]).toBe("Playfair Display");
    expect(searchFonts("open sa")[0]).toBe("Open Sans");
    expect(searchFonts("Caligrafia")).toContain("Great Vibes");
    expect(searchFonts("mão")).toContain("Caveat");
    expect(searchFonts("retrô")).toContain("Righteous");
    expect(searchFonts("zzzz")).toEqual([]);
    expect(searchFonts("  ")).toEqual([]);
    expect(searchFonts("marca", [{ name: "Marca Sul", url: "/a" }])[0]).toBe(
      "Marca Sul"
    );
  });

  test("documento: tema primeiro, depois as usadas e as enviadas; recomendadas não repetem", () => {
    const site = {
      pages: [{ fontFamily: "'Lobster', sans-serif" }],
      theme: { fontBody: "'Inter'" },
    };
    const list = documentFonts(
      site,
      { body: "'Inter', sans-serif", heading: "Montserrat, sans-serif" },
      [{ name: "Minha", url: "/m.woff2" }]
    );
    expect(list).toEqual(["Montserrat", "Inter", "Lobster", "Minha"]);
    const rec = recommendedFonts(list);
    expect(rec).toHaveLength(6);
    expect(rec.some(f => list.includes(f))).toBe(false);
  });

  test("recentes: a última na frente, sem repetir, no máximo 6", () => {
    expect(withRecent(["A", "B"], "B")).toEqual(["B", "A"]);
    expect(withRecent(["1", "2", "3", "4", "5", "6"], "7")).toHaveLength(6);
  });

  test("nome da família no valor do CSS", () => {
    expect(fontName("'Lora', sans-serif")).toBe("Lora");
    expect(fontName('"Open Sans", serif')).toBe("Open Sans");
    expect(fontName("var(--sb-font-body)")).toBeUndefined();
    expect(fontName("")).toBeUndefined();
  });

  test("amostra: endereço só com as letras e arquivo de cada família", () => {
    expect(sampleUrl(["Open Sans", "Lora"], 400, "aab")).toBe(
      "https://fonts.googleapis.com/css2?family=Open+Sans&family=Lora&text=ab"
    );
    expect(sampleUrl(["Lora"], 700, "a")).toContain("family=Lora:wght@700&");
    const css =
      "@font-face {\n  font-family: 'Lora';\n  font-weight: 400;\n  src: url(https://fonts.gstatic.com/l/font?kit=x) format('woff2');\n}";
    expect(parseFaces(css).get("Lora")).toBe(
      "https://fonts.gstatic.com/l/font?kit=x"
    );
  });
});

describe("estilos de texto no item selecionado", () => {
  const neon = TEXT_EFFECTS.find(p => p.id === "fx-neon")?.saved.block
    .style as Record<string, string | number>;
  const title = DOCUMENT_STYLES[0]?.saved.block.style as Record<
    string,
    string | number
  >;

  test("não mexe no alinhamento e tira o que um efeito deixou", () => {
    const patch = stylePatch(title, neon);
    expect("textAlign" in patch).toBe(false);
    expect("textShadow" in patch).toBe(true);
    expect(patch.textShadow).toBeUndefined();
    expect("color" in patch).toBe(true);
  });

  test("cor escolhida à mão continua", () => {
    expect("color" in stylePatch(title, { color: "#123456" })).toBe(false);
  });
});
