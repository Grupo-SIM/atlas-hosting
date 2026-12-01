import { describe, expect, test } from "bun:test";
import {
  cleanStyle,
  colorsCss,
  contrastText,
  ELEMENT_PATH,
  elementStylesCss,
  hoverCss,
  inheritedCss,
  STYLE_PATH,
  siblingColorCss,
} from "./style.js";

describe("cores ao passar o mouse", () => {
  test("viram regra :hover e não entram no estilo inline do elemento", () => {
    const css = elementStylesCss("b1", {
      "1.2": { color: "#fff", hoverBackground: "#ff0000", hoverColor: "#000" },
    });
    expect(css).toContain(
      '[data-block-id="b1"]>:nth-child(1)>:nth-child(2){color:#fff!important}'
    );
    expect(css).toContain(
      '[data-block-id="b1"]>:nth-child(1)>:nth-child(2):hover{background:#ff0000!important;color:#000!important}'
    );
  });

  test("valor vazio ou suspeito é ignorado", () => {
    expect(hoverCss("x", { hoverColor: "" })).toBe("");
    expect(cleanStyle({ hoverColor: "red;}body{" })).toBeUndefined();
  });
});

describe("cor e fonte do bloco valem para tudo dentro dele", () => {
  const root = '[data-block-id="b"]';

  test("cor do texto e fonte vão para os filhos, com o peso baixo do :where", () => {
    expect(inheritedCss(root, { color: "#fff", fontFamily: "Inter" })).toBe(
      `${root} :where(*){font-family:Inter!important;color:#fff!important}`
    );
  });

  test("fundo do bloco pinta a caixa de cima do conteúdo, sem apagar imagem", () => {
    const css = inheritedCss(root, { background: "#123456" }, true);
    expect(css).toContain(
      `${root}>:where(:not(style,script,.sb-free)){background-color:#123456!important}`
    );
    expect(
      inheritedCss(root, { background: "linear-gradient(red,blue)" }, true)
    ).toContain("{background:linear-gradient(red,blue)!important}");
  });

  test("fundo de item não se espalha; sem estilo, nada", () => {
    expect(inheritedCss(root, { background: "#123456" })).toBe("");
    expect(inheritedCss(root, undefined)).toBe("");
  });

  test("item com cor própria vence a do bloco (seletor por caminho, mais específico)", () => {
    const item = elementStylesCss("b", { "1.2": { color: "#000" } });
    expect(item).toContain(
      `${root}>:nth-child(1)>:nth-child(2){color:#000!important}`
    );
    expect(item).toContain(
      `${root}>:nth-child(1)>:nth-child(2) :where(*){color:#000!important}`
    );
  });
});

describe("itens novos do menu pegam a cor dos irmãos", () => {
  const navy = { color: "#1c2b5a" };
  const links = Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [`1.1.${n}`, navy])
  );

  test("cor que mais aparece vale para os irmãos sem cor própria", () => {
    const css = siblingColorCss("h", {
      ...links,
      "1.1.3": { color: "#c4170c" },
    });
    expect(css).toBe(
      '[data-block-id="h"]>:nth-child(1)>:nth-child(1)>*{color:#1c2b5a!important}'
    );
  });

  test("empate: preto ou branco pelo fundo da página", () => {
    const tie = { "1.1": { color: "#f00" }, "1.2": { color: "#0f0" } };
    expect(siblingColorCss("h", tie, "#ffffff")).toContain("color:#111111");
    expect(siblingColorCss("h", tie, "#030712")).toContain("color:#ffffff");
  });

  test("menos de dois com cor, ou nenhum: fica como o template", () => {
    expect(siblingColorCss("h", { "1.1": navy })).toBe("");
    expect(siblingColorCss("h", { "1.1": { gap: "4px" } })).toBe("");
  });

  test("preto em fundo claro, branco em escuro; desconhecido = preto", () => {
    expect(contrastText("#f9f9f9")).toBe("#111111");
    expect(contrastText("#0b1a3a")).toBe("#ffffff");
    expect(contrastText("var(--x)")).toBe("#111111");
  });

  test("entra no CSS dos estilos do bloco", () => {
    expect(elementStylesCss("h", links, "#fff")).toContain(
      ">:nth-child(1)>:nth-child(1)>*{color:#1c2b5a!important}"
    );
  });
});

describe("cor de tudo no site e desta página", () => {
  test("letras para tudo e fundo da raiz e das seções dos blocos", () => {
    const css = colorsCss(".sb", { bg: "#101820", text: "#fafafa" });
    expect(css).toContain(".sb :where(*){color:#fafafa!important}");
    expect(css).toContain(".sb{background:#101820!important}");
    expect(css).toContain(
      ".sb [data-block-id]>:where(:not(style,script,.sb-free)){background-color:#101820!important}"
    );
  });

  test("degradê vai como background; valor inválido ou vazio, nada", () => {
    expect(
      colorsCss(".sb", { bg: "linear-gradient(90deg, #000, #fff)" })
    ).toContain("{background:linear-gradient(90deg, #000, #fff)!important}");
    expect(colorsCss(".sb", { text: "red;}body{x" })).toBe("");
    expect(colorsCss(".sb", undefined)).toBe("");
  });
});

describe("estilo de item de lista repetida (cards de posts) com `*`", () => {
  test("`*` vira todos os itens da lista no CSS", () => {
    const css = elementStylesCss("f", { "1.1.*.2": { color: "#c00" } });
    expect(css).toContain(
      '[data-block-id="f"]>:nth-child(1)>:nth-child(1)>*>:nth-child(2){color:#c00!important}'
    );
  });

  test("o caminho com `*` é aceito só nos estilos", () => {
    expect(STYLE_PATH.test("1.1.*.2")).toBe(true);
    expect(STYLE_PATH.test("1.2")).toBe(true);
    expect(STYLE_PATH.test("1.**")).toBe(false);
    expect(ELEMENT_PATH.test("1.1.*.2")).toBe(false);
  });
});
