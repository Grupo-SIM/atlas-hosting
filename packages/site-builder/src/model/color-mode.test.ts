import { describe, expect, test } from "bun:test";
import {
  altColorsOf,
  altCss,
  altElsCss,
  altElsOf,
  colorModeCss,
  colorModeHead,
  colorModeOf,
  flipColor,
  paintColors,
  parseColor,
} from "./color-mode.js";

const lum = (c: string) => {
  const p = parseColor(c);
  if (!p) throw new Error(c);
  return (0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b) / 255;
};

describe("cor no outro modo", () => {
  test("branco vira quase preto e preto vira quase branco", () => {
    expect(lum(flipColor("#ffffff") as string)).toBeLessThan(0.08);
    expect(lum(flipColor("#000") as string)).toBeGreaterThan(0.9);
    expect(lum(flipColor("white") as string)).toBeLessThan(0.08);
  });

  test("cinza claro de fundo fica escuro e texto cinza escuro fica claro", () => {
    expect(lum(flipColor("#f3f4f6") as string)).toBeLessThan(0.15);
    expect(lum(flipColor("#374151") as string)).toBeGreaterThan(0.5);
  });

  test("cor viva muda pouco: o destaque continua reconhecível", () => {
    const green = parseColor(flipColor("#22c55e") as string);
    expect(green && green.g > green.r && green.g > green.b).toBe(true);
  });

  test("letra ganha contraste mínimo: azul-marinho fica claro no escuro", () => {
    expect(
      lum(flipColor("#1e2a78", {}, { text: true, toDark: true }) as string)
    ).toBeGreaterThan(0.4);
    expect(
      lum(flipColor("#9fd3ff", {}, { text: true, toDark: false }) as string)
    ).toBeLessThan(0.4);
    // Letra branca (sobre botão ou faixa colorida) continua branca.
    expect(flipColor("#ffffff", {}, { text: true, toDark: true })).toBe(
      "#ffffff"
    );
    expect(flipColor("#111111", {}, { text: true, toDark: false })).toBe(
      "#111111"
    );
    const out = altCss(".a{color:#1e2a78;background:#1e2a78}", {
      map: {},
      toDark: true,
    });
    expect(out).toContain(
      `color:${flipColor("#1e2a78", {}, { text: true, toDark: true })}`
    );
    expect(out).toContain(
      `background:${flipColor("#1e2a78", {}, { toDark: true })}`
    );
  });

  test("faixa escura de um template claro continua escura no modo escuro", () => {
    expect(flipColor("#111827", {}, { toDark: true })).toBe("#111827");
    expect(
      lum(flipColor("#f9fafb", {}, { toDark: true }) as string)
    ).toBeLessThan(0.1);
    // E no modo claro de um template escuro, o cartão branco continua branco.
    expect(flipColor("#ffffff", {}, { toDark: false })).toBe("#ffffff");
  });

  test("transparência fica", () => {
    expect(flipColor("rgba(0,0,0,.1)")).toMatch(/^rgba\(\d+,\d+,\d+,0\.1\)$/);
    expect(flipColor("#00000080")).toMatch(/,0\.502\)$/);
  });

  test("troca escolhida pelo cliente vence a automática", () => {
    expect(flipColor("#FFFFFF", { "#ffffff": "#101820" })).toBe("#101820");
  });

  test("não é cor fixa: fica de fora", () => {
    expect(flipColor("var(--x)")).toBeUndefined();
    expect(flipColor("currentColor")).toBeUndefined();
  });
});

describe("camada de CSS do outro modo", () => {
  const map = {};

  test("só as regras que pintam, com o atributo do modo e fora das áreas com foto", () => {
    const out = altCss(
      ".sb .card{color:#111;padding:4px;background:#fff}.sb .x{margin:0}",
      { map }
    );
    expect(out).toBe(
      `[data-sb-mode=alt] .sb .card:not([data-sb-keep],[data-sb-keep] *){color:${flipColor("#111")};background:${flipColor("#fff")}}`
    );
  });

  test("pseudo-elemento fica no fim do seletor", () => {
    const out = altCss(".sb .a::before,.sb .b:hover:after{color:#000}", {
      map,
    });
    expect(out).toContain(
      ".sb .a:not([data-sb-keep],[data-sb-keep] *)::before"
    );
    expect(out).toContain(
      ".sb .b:hover:not([data-sb-keep],[data-sb-keep] *):after"
    );
  });

  test("fundo com foto fica igual, mas vai junto (a ordem das regras se mantém)", () => {
    const out = altCss('.sb .h{background:url("a.jpg") #fff}', { map });
    expect(out).toContain('background:url("a.jpg") #fff');
  });

  test("variáveis de cor trocam; a área com foto volta às do template", () => {
    const out = altCss(
      ".sb{--sb-bg:#ffffff;--gap:12px;--shadow:0 2px 4px #000}",
      { map }
    );
    expect(out).toContain(`--sb-bg:${flipColor("#ffffff")}`);
    expect(out).not.toContain("--gap");
    expect(out).not.toContain("--shadow");
    expect(out).toContain(
      "[data-sb-mode=alt] .sb [data-sb-keep]{--sb-bg:#ffffff}"
    );
  });

  test("variável de letra ganha contraste; sem pista pelo nome, só inverte", () => {
    const out = altCss(".sb{--x-fg:#1e2a78;--x-card:#111827;--x-red:#dc2626}", {
      map,
      toDark: true,
    });
    expect(out).toContain(
      `--x-fg:${flipColor("#1e2a78", {}, { text: true, toDark: true })}`
    );
    expect(out).toContain("--x-card:#111827"); // fundo já escuro fica igual
    expect(out).toContain(`--x-red:${flipColor("#dc2626")}`);
  });

  test("@media entra, @keyframes e @font-face não", () => {
    const out = altCss(
      "@media (max-width:600px){.sb a{color:#000}}@keyframes k{from{color:#000}}@font-face{font-family:x}",
      { map }
    );
    expect(out).toBe(
      `@media (max-width:600px){[data-sb-mode=alt] .sb a:not([data-sb-keep],[data-sb-keep] *){color:${flipColor("#000")}}}`
    );
  });

  test("!important continua; com `important` tudo ganha", () => {
    expect(altCss(".a{color:#000!important}", { map })).toContain("!important");
    expect(altCss(".a{color:#000}", { important: true, map })).toContain(
      `color:${flipColor("#000")}!important`
    );
  });

  test("html e :root recebem o atributo neles mesmos", () => {
    expect(altCss(":root{--c:#fff}", { map })).toContain(
      ":root[data-sb-mode=alt]{"
    );
  });

  test("cores usadas para a lista da janela de edição", () => {
    const set = paintColors(".a{color:#FFF;margin:0}.b{--c:#123456}");
    expect([...set].sort()).toEqual(["#123456", "#ffffff"]);
  });
});

describe("tema", () => {
  test("modo inválido = só o do template", () => {
    expect(colorModeOf({ colorMode: "x" })).toBe("");
    expect(colorModeOf({ colorMode: "both" })).toBe("both");
  });

  test("trocas e cores por item só passam limpas", () => {
    expect(
      altColorsOf({
        altColors: '{"#ffffff":"#000000","x":"#fff","#000000":"red"}',
      })
    ).toEqual({ "#ffffff": "#000000" });
    expect(altColorsOf({ altColors: "{" })).toEqual({});
    const els = altElsOf({
      altEls: JSON.stringify({
        "b1|1.2": { bg: "red;}", color: "#fff" },
        "b2|": { bg: "rgba(0,0,0,.5)", flat: true },
        "bad key": { color: "#fff" },
      }),
    });
    expect(els).toEqual({
      "b1|1.2": { color: "#fff" },
      "b2|": { bg: "rgba(0,0,0,.5)", flat: true },
    });
    const css = altElsCss(els);
    expect(css).toContain(
      '[data-sb-mode=alt] [data-block-id="b1"]>:nth-child(1)>:nth-child(2){color:#fff!important'
    );
    expect(css).toContain(
      '[data-sb-mode=alt] [data-block-id="b2"]{background-color:rgba(0,0,0,.5)!important;background-image:none!important}'
    );
  });

  test("script do head: só com o modo ligado, segue o sistema só em 'Claro e escuro'", () => {
    expect(colorModeHead({})).toBe("");
    expect(colorModeHead({ colorMode: "alt" })).not.toContain("matchMedia");
    expect(colorModeHead({ colorMode: "both" })).toContain(
      "prefers-color-scheme: dark"
    );
  });

  test("botão do visitante só em 'Claro e escuro'", () => {
    expect(colorModeCss({ colorMode: "alt" }, {})).not.toContain("sb-cm-btn");
    expect(colorModeCss({ colorMode: "both" }, {})).toContain("sb-cm-btn");
    expect(colorModeCss({}, {})).toBe("");
  });
});
