import { describe, expect, test } from "bun:test";
import {
  cleanStyle,
  elementStylesCss,
  hoverCss,
  inheritedCss,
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
