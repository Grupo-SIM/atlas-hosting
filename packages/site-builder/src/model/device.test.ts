import { afterEach, describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  onPreviewDevice,
  savedTranslate,
  scopedStyle,
  setMoveDevice,
  setStyleScope,
  shiftElements,
  updateBlockStyle,
  updateElementStyle,
  withGeneralStyle,
  withNewIds,
} from "../editor/tree.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { restrictSite } from "./access.js";
import {
  mapDevicePaths,
  patchDeviceStyle,
  styleOnDevice,
  withoutDeviceStyle,
} from "./device.js";
import { type Block, blockSchema, type Site } from "./index.js";
import { repairSite } from "./repair.js";
import { deviceStylesCss, isStyleEntry } from "./style.js";

const base = (): Site => {
  const site = getTemplate("marketing-raiz")?.site;
  if (!site) throw new Error("template");
  return structuredClone(site);
};
const firstBlock = (site: Site): Block => {
  const b = site.pages[0]?.blocks[0];
  if (!b) throw new Error("sem bloco");
  return b;
};

afterEach(() => {
  setStyleScope(null);
  setMoveDevice("desktop");
});

describe("ajustes por aparelho", () => {
  test("o bloco no aparelho é o estilo geral com o ajuste dele por cima", () => {
    const block: Block = {
      byDevice: { mobile: { elStyles: { "1": { fontSize: 20 } } } },
      elStyles: { "1": { color: "#ff0000", fontSize: 40 } },
      id: "b",
      props: {},
      style: { padding: "40px" },
      type: "text",
    };
    expect(styleOnDevice(block, "desktop")).toBe(block);
    const mobile = styleOnDevice(block, "mobile");
    expect(mobile.elStyles?.["1"]).toEqual({ color: "#ff0000", fontSize: 20 });
    expect(mobile.style).toEqual({ padding: "40px" });
  });

  test("gravar, tirar e renumerar ajustes", () => {
    let by = patchDeviceStyle(
      undefined,
      "tablet",
      "2.1",
      { fontSize: 18, width: "50%" },
      isStyleEntry
    );
    by = patchDeviceStyle(by, "tablet", "", { padding: "8px" }, isStyleEntry);
    expect(by).toEqual({
      tablet: {
        elStyles: { "2.1": { fontSize: 18, width: "50%" } },
        style: { padding: "8px" },
      },
    });
    // Valor que o servidor recusaria não entra; vazio tira a chave.
    by = patchDeviceStyle(
      by,
      "tablet",
      "2.1",
      { color: "red;x", width: "" },
      isStyleEntry
    );
    expect(by?.tablet?.elStyles?.["2.1"]).toEqual({ fontSize: 18 });
    expect(withoutDeviceStyle(by, "tablet", "2.1")).toEqual({
      tablet: { style: { padding: "8px" } },
    });
    expect(withoutDeviceStyle(by, "tablet")).toBeUndefined();
    expect(
      mapDevicePaths(by, p => (p.startsWith("2") ? `1${p.slice(1)}` : null))
    ).toEqual({
      tablet: {
        elStyles: { "1.1": { fontSize: 18 } },
        style: { padding: "8px" },
      },
    });
  });

  test("CSS: cada aparelho na faixa de largura dele, depois do estilo geral", () => {
    const css = deviceStylesCss("b1", {
      desktop: { elStyles: { "1": { translate: "10px 0px" } } },
      mobile: {
        elStyles: { "1.2": { display: "none" } },
        style: { height: 300, padding: "12px" },
      },
      tablet: { style: { fontSize: 15 } },
    });
    expect(css).toContain(
      '@media (max-width:767px){[data-block-id="b1"]{min-height:300px!important;padding:12px!important}'
    );
    expect(css).toContain(
      '[data-block-id="b1"]>:nth-child(1)>:nth-child(2){display:none!important}'
    );
    expect(css).toContain(
      '@media (min-width:768px) and (max-width:1024px){[data-block-id="b1"]{font-size:15px!important}'
    );
    expect(css).toContain("@media (min-width:1025px){");
    expect(deviceStylesCss("b1", undefined)).toBe("");
  });

  test("modo Só neste aparelho: o editor grava no aparelho e o estilo geral fica", () => {
    const site = base();
    const b = firstBlock(site);
    setStyleScope("mobile");
    let next = updateElementStyle(site, b.id, "1", { fontSize: 22 });
    next = updateBlockStyle(next, b.id, { display: "none" });
    const nb = firstBlock(next);
    expect(nb.elStyles?.["1"]?.fontSize).toBe(b.elStyles?.["1"]?.fontSize);
    expect(nb.style?.display).toBe(b.style?.display);
    expect(nb.byDevice?.mobile).toEqual({
      elStyles: { "1": { fontSize: 22 } },
      style: { display: "none" },
    });
    expect(scopedStyle(nb, "1").fontSize).toBe(22);
    // Mesmo valor do geral também fica gravado no aparelho (é o que a pessoa pediu ali).
    const same = updateElementStyle(next, b.id, "1", { color: "#123456" });
    expect(firstBlock(same).byDevice?.mobile?.elStyles?.["1"]?.color).toBe(
      "#123456"
    );
    // A IA (e quem pedir) grava no geral.
    const general = withGeneralStyle(() =>
      updateElementStyle(next, b.id, "1", { fontSize: 50 })
    );
    expect(firstBlock(general).elStyles?.["1"]?.fontSize).toBe(50);
    expect(
      firstBlock(general).byDevice?.mobile?.elStyles?.["1"]?.fontSize
    ).toBe(22);
    // Arrastar no computador parte da posição que o item tem nele.
    setStyleScope("desktop");
    const moved = shiftElements(
      shiftElements(next, b.id, ["1"], 10, 5),
      b.id,
      ["1"],
      10,
      5
    );
    expect(
      firstBlock(moved).byDevice?.desktop?.elStyles?.["1"]?.translate
    ).toBe("20px 10px");
    // Item ampliado (escala própria): soma menos ao `translate`, para andar o mesmo que os outros do grupo.
    const scaled = shiftElements(
      next,
      b.id,
      ["1"],
      10,
      5,
      new Set(),
      new Map([["1", (x: number, y: number) => ({ x: x / 1.6, y: y / 1.6 })]])
    );
    expect(
      firstBlock(scaled).byDevice?.desktop?.elStyles?.["1"]?.translate
    ).toBe("6.25px 3.13px");
    setStyleScope(null);
    const plain = updateElementStyle(next, b.id, "1", { fontSize: 30 });
    expect(firstBlock(plain).elStyles?.["1"]?.fontSize).toBe(30);
    // Cópia do bloco leva os ajustes.
    expect(withNewIds(nb).byDevice).toEqual(nb.byDevice);
  });

  test("arrastar no tablet/celular: o deslocamento vale só naquele aparelho", () => {
    const site = base();
    const b = firstBlock(site);
    // O computador já tinha o item deslocado: no tablet ele não aparece, então o arrasto parte do lugar do modelo.
    const desk = updateElementStyle(site, b.id, "1", {
      translate: "40px 0px",
    });
    setMoveDevice("tablet");
    expect(savedTranslate(firstBlock(desk), "1")).toBeUndefined();
    const moved = shiftElements(desk, b.id, ["1"], 30, -4, new Set(["1"]));
    const mb = firstBlock(moved);
    expect(mb.elStyles?.["1"]?.translate).toBe("40px 0px");
    expect(mb.byDevice?.tablet?.elStyles?.["1"]).toEqual({
      display: "inline-block",
      translate: "30px -4px",
    });
    expect(savedTranslate(mb, "1")).toBe("30px -4px");
    // Junto com outra mudança (a alça muda largura e posição): só o deslocamento vai para o aparelho.
    const both = updateElementStyle(moved, b.id, "1", {
      translate: "8px 0px",
      width: "50%",
    });
    expect(firstBlock(both).elStyles?.["1"]?.width).toBe("50%");
    expect(firstBlock(both).byDevice?.tablet?.elStyles?.["1"]?.translate).toBe(
      "8px 0px"
    );
    // A IA continua gravando no geral.
    const ai = withGeneralStyle(() =>
      updateElementStyle(moved, b.id, "1", { translate: "1px 1px" })
    );
    expect(firstBlock(ai).elStyles?.["1"]?.translate).toBe("1px 1px");
    // No celular é outro ajuste; voltando ao computador, vale o geral.
    setMoveDevice("mobile");
    expect(savedTranslate(mb, "1")).toBeUndefined();
    setMoveDevice("desktop");
    expect(savedTranslate(mb, "1")).toBe("40px 0px");
    // CSS: dentro da faixa do tablet, e também no preview estreito do editor (vence o `translate:none` do geral).
    const css = deviceStylesCss(b.id, mb.byDevice);
    const sel = `[data-block-id="${b.id}"]>:nth-child(1)`;
    expect(css).toContain(
      `@media (min-width:768px) and (max-width:1024px){${sel}{display:inline-block!important}${sel},.sb-narrow ${sel}{translate:30px -4px!important}`
    );
  });

  test("validação, reparo e permissões", () => {
    const ok = {
      byDevice: { mobile: { elStyles: { "1": { fontSize: 12 } } } },
      id: "x",
      props: {},
      type: "text",
    };
    expect(blockSchema.safeParse(ok).success).toBe(true);
    expect(
      blockSchema.safeParse({
        ...ok,
        byDevice: { mobile: { elStyles: { "1": { color: "red;}" } } } },
      }).success
    ).toBe(false);
    const broken = base();
    (firstBlock(broken) as unknown as Record<string, unknown>).byDevice = {
      mobile: {
        elStyles: { "x.y": { fontSize: 1 } },
        style: { padding: "4px" },
      },
      watch: { style: { color: "#000" } },
    };
    const fixed = repairSite(broken).content as Site;
    expect(firstBlock(fixed).byDevice).toEqual({
      mobile: { style: { padding: "4px" } },
    });
    // Quem só pode mexer nas cores: ajuste de tamanho por aparelho não passa; cor passa.
    const stored = base();
    const next = structuredClone(stored);
    firstBlock(next).byDevice = {
      mobile: { elStyles: { "1": { color: "#00ff00", fontSize: 40 } } },
    };
    const out = restrictSite(stored, next, ["colors"]);
    expect(firstBlock(out).byDevice).toEqual({
      mobile: { elStyles: { "1": { color: "#00ff00" } } },
    });
  });

  test("o site publicado leva os ajustes do bloco", () => {
    const site = base();
    const b = firstBlock(site);
    b.byDevice = { mobile: { style: { display: "none" } } };
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
    );
    expect(html).toContain(
      `@media (max-width:767px){[data-block-id="${b.id}"]{display:none!important}`
    );
  });
});

describe("largura maior que o espaço no tablet/celular", () => {
  test("ajustada só no aparelho, vale como está (não volta a caber no espaço ao soltar a alça)", () => {
    const css = deviceStylesCss("b1", {
      tablet: { elStyles: { "1": { maxWidth: "none", width: "200%" } } },
    });
    expect(css).toContain("width:200%!important");
    expect(css).not.toContain("max-width:100%");
  });

  test("no tablet sem “Só neste aparelho”, mais largo que o espaço vai para o aparelho", () => {
    const site = base();
    const b = firstBlock(site);
    setMoveDevice("tablet");
    const wide = updateElementStyle(site, b.id, "1", {
      color: "#ff0000",
      maxWidth: "none",
      width: "200%",
    });
    const wb = firstBlock(wide);
    expect(wb.elStyles?.["1"]?.color).toBe("#ff0000");
    expect(wb.elStyles?.["1"]?.width).toBeUndefined();
    expect(wb.byDevice?.tablet?.elStyles?.["1"]).toEqual({
      maxWidth: "none",
      width: "200%",
    });
    // Com largura própria no aparelho, diminuir também fica nele (senão a de 200% venceria).
    const narrow = updateElementStyle(wide, b.id, "1", { width: "80%" });
    expect(firstBlock(narrow).byDevice?.tablet?.elStyles?.["1"]?.width).toBe(
      "80%"
    );
    expect(firstBlock(narrow).elStyles?.["1"]?.width).toBeUndefined();
  });

  test("caixa mudada pelas alças no celular: tudo fica no celular, e o tamanho novo do painel vence", () => {
    const site = base();
    const b = firstBlock(site);
    setMoveDevice("mobile");
    const boxed = onPreviewDevice(() =>
      updateElementStyle(site, b.id, "1", {
        clipHeight: "40px visible",
        minHeight: 40,
        width: "100%",
      })
    );
    expect(firstBlock(boxed).elStyles?.["1"]).toEqual(b.elStyles?.["1"]);
    expect(firstBlock(boxed).byDevice?.mobile?.elStyles?.["1"]).toEqual({
      clipHeight: "40px visible",
      minHeight: 40,
      width: "100%",
    });
    // A altura do painel vai para onde a das alças está, e o corte antigo sai junto.
    const typed = updateElementStyle(boxed, b.id, "1", { minHeight: 90 });
    expect(firstBlock(typed).byDevice?.mobile?.elStyles?.["1"]).toEqual({
      minHeight: 90,
      width: "100%",
    });
  });

  test("no computador e dentro do espaço, a largura continua no estilo geral", () => {
    const site = base();
    const b = firstBlock(site);
    const desk = updateElementStyle(site, b.id, "1", { width: "200%" });
    expect(firstBlock(desk).elStyles?.["1"]?.width).toBe("200%");
    setMoveDevice("tablet");
    const fit = updateElementStyle(site, b.id, "1", { width: "80%" });
    expect(firstBlock(fit).elStyles?.["1"]?.width).toBe("80%");
    expect(firstBlock(fit).byDevice).toBeUndefined();
  });
});
