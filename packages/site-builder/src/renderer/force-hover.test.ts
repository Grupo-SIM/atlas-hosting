import { describe, expect, test } from "bun:test";
import { forceHoverCss, HOVER_CLASS } from "./force-hover.js";
import { canvasCss } from "./preview-css.js";

describe("forceHoverCss — hover do item selecionado no editor", () => {
  test("cada regra com :hover ganha a cópia com a classe", () => {
    expect(forceHoverCss(".a:hover .b{opacity:1}")).toBe(
      `.a:hover .b,.a.${HOVER_CLASS} .b{opacity:1}`
    );
  });

  test("só os seletores com :hover da lista são copiados", () => {
    expect(forceHoverCss(".x,.a:focus-within .b,.a:hover .b{color:red}")).toBe(
      `.x,.a:focus-within .b,.a:hover .b,.a.${HOVER_CLASS} .b{color:red}`
    );
  });

  test("dentro de @media (hover:hover) a at-rule fica igual", () => {
    expect(
      forceHoverCss("@media (hover:hover){.c:hover p{max-height:20em}}")
    ).toBe(
      `@media (hover:hover){.c:hover p,.c.${HOVER_CLASS} p{max-height:20em}}`
    );
  });

  test(":not(:hover) não ganha cópia", () => {
    const css = ".l:hover .c:not(:hover){opacity:.5}";
    expect(forceHoverCss(css)).toBe(css);
  });

  test("vírgula dentro de :is() não separa o seletor", () => {
    expect(forceHoverCss(":is(.a,.b):hover{color:red}")).toBe(
      `:is(.a,.b):hover,:is(.a,.b).${HOVER_CLASS}{color:red}`
    );
  });

  test("só o canvas do editor (mode edit) passa pela troca", () => {
    const css = ".a:hover{color:red}";
    expect(canvasCss(css, { mode: "view" })).toBe(css);
    expect(canvasCss(css, { mode: "edit" })).toContain(`.a.${HOVER_CLASS}`);
  });
});
