import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getBlockDefinition } from "../blocks/registry.js";
import { TEXT_BOX } from "../blocks/text-box.js";
import type { Site } from "../model/index.js";
import { cleanPlace } from "../model/place.js";
import { isValidStyle } from "../model/style.js";
import { SITE_FONTS } from "../renderer/fonts.js";
import { withFont } from "./font-upload.js";
import {
  matchesText,
  matchFonts,
  TEXT_PAIRS,
  TEXT_PRESETS,
  textInFont,
  textWidth,
} from "./text-presets.js";
import { findBlock, updateBlockStyle } from "./tree.js";

const all = [...TEXT_PRESETS, textInFont("Lora", "'Lora', sans-serif")];

describe("textos prontos da aba Texto", () => {
  test("cada um é uma caixa de texto com estilo que o site grava", () => {
    for (const p of all) {
      const { block } = p.saved;
      expect(block.type).toBe(TEXT_BOX);
      expect(isValidStyle(block.style ?? {})).toBe(true);
      for (const st of Object.values(block.elStyles ?? {}))
        expect(isValidStyle(st)).toBe(true);
      expect(
        cleanPlace({ w: (p.width / 1280) * 100, x: 0, y: 0 })
      ).toBeDefined();
    }
  });

  test("só usam fontes que o site carrega, citadas com aspas (é assim que o Google Fonts as acha)", () => {
    const known = new Set<string>(SITE_FONTS);
    for (const p of TEXT_PRESETS) {
      const json = JSON.stringify(p.saved.block);
      for (const f of p.fonts) {
        expect(known.has(f)).toBe(true);
        expect(json).toContain(`'${f}'`);
      }
    }
  });

  test("chaves diferentes (a largura vem por elas)", () => {
    expect(new Set(TEXT_PRESETS.map(p => p.saved.key)).size).toBe(
      TEXT_PRESETS.length
    );
    for (const p of TEXT_PRESETS) expect(textWidth(p.saved.key)).toBe(p.width);
  });

  test("busca por fonte, nome e texto, sem ligar para acento", () => {
    expect(matchFonts(SITE_FONTS, "playfair")).toEqual(["Playfair Display"]);
    expect(TEXT_PAIRS.filter(p => matchesText(p, "lato")).length).toBe(1);
    expect(TEXT_PAIRS.some(p => matchesText(p, "ultimas"))).toBe(true);
  });
});

describe("bloco textBox", () => {
  const draw = (props: Record<string, unknown>) =>
    renderToStaticMarkup(
      getBlockDefinition(TEXT_BOX)?.render(props, {} as never, []) as never
    );

  test("um texto: só ele, com o nível escolhido", () => {
    expect(draw({ level: "h2", text: "Oi" })).toBe(
      '<div class="sb-tb"><h2 data-sb-field="text">Oi</h2></div>'
    );
  });

  test("combinação: o segundo texto é o 2º filho (o estilo dele é gravado em 1.2)", () => {
    const html = draw({ ratio: 0.3, text: "A", text2: "B" });
    expect(html).toContain('data-sb-field="text2" style="--tb-r:0.3em"');
  });
});

test("escolher uma cor tira a que valia só em tela estreita; outro estilo não mexe nela", () => {
  const site = {
    categoryLayout: [],
    footer: [],
    header: [],
    name: "s",
    pages: [
      {
        blocks: [
          { id: "t", props: { narrow: "#111111", text: "x" }, type: TEXT_BOX },
        ],
        id: "p",
        slug: "",
        title: "P",
      },
    ],
    postLayout: [],
    posts: [],
    theme: {},
  } as unknown as Site;
  const bold = updateBlockStyle(site, "t", { fontWeight: 700 });
  expect(findBlock(bold, "t")?.props.narrow).toBe("#111111");
  const red = updateBlockStyle(bold, "t", { color: "#ff0000" });
  expect(findBlock(red, "t")?.props.narrow).toBeUndefined();
});

test("fonte enviada de novo com o mesmo nome troca a antiga", () => {
  const a = { name: "Marca", url: "/a.woff2" };
  const b = { name: "Marca", url: "/b.woff2" };
  expect(withFont([a, { name: "Outra", url: "/o.woff2" }], b)).toEqual([
    { name: "Outra", url: "/o.woff2" },
    b,
  ]);
});
