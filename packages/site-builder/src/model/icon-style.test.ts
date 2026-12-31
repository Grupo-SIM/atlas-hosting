import { afterEach, describe, expect, test } from "bun:test";
import { loadIconPacks, packValue } from "../editor/icon-packs/index.js";
import { setStyleScope, updateElementStyle } from "../editor/tree.js";
import { elementIds, IDS_RUNTIME } from "../renderer/ids-runtime.js";
import { getTemplate } from "../templates/index.js";
import { ICONS, iconDataUrl, iconValueSvg, isIconPath } from "./icon-set.js";
import { type Block, blockSchema, type Site } from "./index.js";
import {
  elementStylesCss,
  HEX_RING,
  hideCss,
  iconCss,
  isStyleEntry,
  maskCss,
} from "./style.js";

afterEach(() => setStyleScope(null));

const site = (): Site => {
  const s = getTemplate("marketing-raiz")?.site;
  if (!s) throw new Error("template");
  return structuredClone(s);
};

describe("ícone do item (Conteúdo → Ícone)", () => {
  test("a biblioteca tem setas, contato e marcas, e cada ícone vira um data URL sem aspas soltas", () => {
    for (const name of ["arrow-right", "phone", "marca-whatsapp", "marca-pix"])
      expect(ICONS[name]).toBeDefined();
    for (const name of Object.keys(ICONS)) {
      const url = iconDataUrl(name) ?? "";
      expect(url.startsWith('url("data:image/svg+xml,')).toBe(true);
      // Só as aspas do próprio url("…"): nada que feche a string do CSS antes da hora.
      expect(url.slice(5, -2)).not.toMatch(/["<>#]/);
    }
  });

  test("da biblioteca: máscara na cor do texto, antes do texto, com o espaço em variável", () => {
    const css = iconCss(".b", { icon: "i:arrow-right" });
    expect(css).toContain(".b::before{");
    expect(css).toContain("background:currentColor");
    expect(css).toContain("mask:url(");
    expect(css).toContain("var(--sb-icon-gap,8px)");
  });

  test("depois do texto, espaço próprio e imagem enviada", () => {
    const after = iconCss(".b", {
      icon: "i:check",
      iconGap: 14,
      iconPos: "after",
    });
    expect(after).toContain(".b{--sb-icon-gap:14px}");
    expect(after).toContain(".b::after{");
    const img = iconCss(".b", { icon: "https://cdn.x/i.svg" });
    expect(img).toContain('background:url("https://cdn.x/i.svg")');
  });

  test("Font Awesome: o traço inteiro vai no valor, passa do limite dos outros estilos e só aceita um traço", () => {
    const heart = `fa:512|${"M241 87.1l15 20.7 ".repeat(60)}z`;
    expect(isIconPath(heart)).toBe(true);
    expect(isStyleEntry("icon", heart)).toBe(true);
    // O limite de tamanho continua valendo para os outros estilos.
    expect(isStyleEntry("color", heart)).toBe(false);
    expect(iconValueSvg(heart, "red")).toContain('viewBox="0 0 512 512"');
    expect(iconCss(".b", { icon: heart })).toContain("mask:url(");
    for (const bad of ['fa:512|M0 0"/><script>', "fa:512|url(x)", "fa:x|M0"]) {
      expect(isIconPath(bad)).toBe(false);
      expect(iconCss(".b", { icon: bad })).toBe("");
    }
  });

  test("no lugar do ícone do template: esconde o desenho de antes, sem pseudo-elemento novo", () => {
    const css = iconCss(".b", { icon: "i:check", iconPos: "in" });
    expect(css).toContain(".b{background:currentColor!important");
    expect(css).toContain(".b>*{display:none!important}");
    expect(css).toContain(".b::before,.b::after{content:none!important}");
    expect(css).not.toContain("1em");
    const img = iconCss(".b", { icon: "https://cdn.x/i.svg", iconPos: "in" });
    expect(img).toContain('background:url("https://cdn.x/i.svg")');
    expect(img).toContain("mask:none");
  });

  test("as coleções do Font Awesome vêm inteiras, com nome em português e traço válido", async () => {
    const packs = await loadIconPacks();
    expect(packs.solid.length).toBe(1393);
    expect(packs.regular.length).toBe(163);
    expect(packs.brands.length).toBe(492);
    for (const row of [...packs.solid, ...packs.regular, ...packs.brands]) {
      expect(row[0].trim()).not.toBe("");
      expect(isStyleEntry("icon", packValue(row))).toBe(true);
    }
  });

  test("o site com o maior ícone da biblioteca passa na validação de quando salva; outro estilo longo, não", async () => {
    const { brands } = await loadIconPacks();
    const icon = brands
      .map(packValue)
      .reduce((a, b) => (a.length > b.length ? a : b));
    expect(icon.length).toBeGreaterThan(5000);
    const block = site().pages[0]?.blocks[0] as Block;
    const save = (style: Record<string, string>) =>
      blockSchema.safeParse({ ...block, elStyles: { "1.1": style } }).success;
    expect(save({ icon, iconPos: "in" })).toBe(true);
    expect(save({ color: "a".repeat(700) })).toBe(false);
  });

  test("nome desconhecido ou endereço com aspas/parênteses não desenha nada", () => {
    expect(iconCss(".b", { icon: "i:nao-existe" })).toBe("");
    expect(iconCss(".b", { icon: 'https://x/a")' })).toBe("");
    expect(iconCss(".b", { icon: "javascript:alert(1)" })).toBe("");
  });

  test("o estilo do item leva o ícone sem virar declaração CSS solta", () => {
    const css = elementStylesCss("b1", {
      "1.2": { elId: "comprar", icon: "i:star", iconGap: 6 },
    });
    expect(css).toContain(
      '[data-block-id="b1"]>:nth-child(1)>:nth-child(2)::before'
    );
    expect(css).not.toMatch(/[;{]icon-gap:/);
    expect(css).not.toContain("el-id");
  });

  test("trocar o ícone do template com Só neste aparelho: cor e giro vão para o geral junto com ele", () => {
    const s = site();
    const id = s.pages[0]?.blocks[0]?.id ?? "";
    setStyleScope("mobile");
    const next = updateElementStyle(s, id, "1.1", {
      color: "#34d6e2",
      icon: "i:check",
      iconPos: "in",
      rotate: "40deg",
    });
    const block = next.pages[0]?.blocks[0] as Block;
    expect(block.elStyles?.["1.1"]).toMatchObject({
      color: "#34d6e2",
      icon: "i:check",
      rotate: "40deg",
    });
    expect(block.byDevice?.mobile?.elStyles?.["1.1"]).toBeUndefined();
  });

  test("com Só neste aparelho, ícone e ID vão para o geral; o espaço fica no aparelho", () => {
    const s = site();
    const b = s.pages[0]?.blocks[0] as Block;
    setStyleScope("mobile");
    const next = updateElementStyle(s, b.id, "1", {
      elId: "topo",
      icon: "i:star",
      iconGap: 4,
    });
    const nb = next.pages[0]?.blocks[0] as Block;
    expect(nb.elStyles?.["1"]).toMatchObject({ elId: "topo", icon: "i:star" });
    expect(nb.byDevice?.mobile?.elStyles?.["1"]).toEqual({ iconGap: 4 });
  });
});

describe("ocultar por aparelho (Avançado → Responsivo)", () => {
  test("some no site naquela faixa e fica apagado no editor", () => {
    const css = hideCss(".b", "tablet mobile");
    expect(css).toContain(
      "@media (min-width:768px) and (max-width:1024px){.sb:not(.sb-edit) .b{display:none!important}"
    );
    expect(css).toContain("@media (max-width:767px)");
    expect(css).not.toContain("min-width:1025px");
    expect(css).toContain(".sb-edit .b{opacity:.35!important}");
    expect(hideCss(".b", undefined)).toBe("");
  });

  test("as novas propriedades passam na validação do estilo", () => {
    for (const [k, v] of [
      ["hideOn", "desktop"],
      ["clipPath", "circle(50% at 50% 50%)"],
      ["rotate", "15deg"],
      ["scale", "-1 1"],
      ["elId", "botao-comprar"],
    ] as const)
      expect(isStyleEntry(k, v)).toBe(true);
  });
});

describe("ID do item (ids-runtime)", () => {
  test("só caminhos e ids válidos, um por id", () => {
    const block: Block = {
      elStyles: {
        "*.1": { elId: "lista" },
        "1": { elId: "comprar" },
        "2": { elId: "comprar" },
        "3": { elId: "1ruim" },
      },
      id: "b",
      props: {},
      type: "text",
    };
    expect(elementIds(block)).toEqual({ "1": "comprar" });
    expect(IDS_RUNTIME).toContain("data-sb-ids");
  });
});

describe("máscara Hexágono vazado", () => {
  test("passa na validação e dá à foto a proporção do hexágono", () => {
    expect(isStyleEntry("clipPath", HEX_RING)).toBe(true);
    const css = elementStylesCss("b1", { "1.1": { clipPath: HEX_RING } });
    expect(css).toContain(`clip-path:${HEX_RING}!important`);
    expect(css).toContain(":is(img,video){aspect-ratio:1.155!important");
  });

  test("proporção ou altura escolhidas valem mais; as outras máscaras não mudam a foto", () => {
    expect(maskCss(".x", { aspectRatio: 2, clipPath: HEX_RING })).toBe("");
    expect(maskCss(".x", { clipPath: HEX_RING, height: 300 })).toBe("");
    expect(maskCss(".x", { clipPath: "circle(50%)" })).toBe("");
  });

  test("no bloco Imagem, recorta a foto e não a faixa em volta", () => {
    const css = maskCss(".b", { clipPath: HEX_RING }, true);
    expect(css).toContain(
      ".b:not(.sb-free>*):has(>.sb-image){clip-path:none!important}"
    );
    expect(css).toContain(".b>.sb-image :is(img,video){aspect-ratio:1.155");
  });

  test("com zoom no enquadramento, o recorte fica parado (vale para qualquer polígono)", () => {
    const clipPath = "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)";
    expect(maskCss(".x", { clipPath, frame: "2 0 0" })).toBe(
      ".x:is(img,video){clip-path:polygon(50% 25%, 75% 50%, 50% 75%, 25% 50%)!important}"
    );
    expect(maskCss(".x", { clipPath, frame: "1 40 0" })).toBe("");
  });
});
