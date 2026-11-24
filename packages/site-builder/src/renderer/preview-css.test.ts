import { describe, expect, test } from "bun:test";
import { previewCss } from "./preview-css.js";

describe("previewCss (preview do editor responde à largura do aparelho)", () => {
  test("media query de largura vira container query da moldura", () => {
    expect(previewCss("@media (max-width:760px){.a{b:c}}")).toBe(
      "@container sbf (max-width:760px){.a{b:c}}"
    );
    expect(
      previewCss(
        "@media screen and (min-width: 600px) and (max-width:900px){x{}}"
      )
    ).toBe("@container sbf (min-width: 600px) and (max-width:900px){x{}}");
    expect(previewCss("@media only screen and (max-width:480px){x{}}")).toBe(
      "@container sbf (max-width:480px){x{}}"
    );
    expect(previewCss("@media (width <= 760px){x{}}")).toBe(
      "@container sbf (width <= 760px){x{}}"
    );
  });

  test("o que não é só largura fica como está", () => {
    for (const css of [
      "@media (hover:hover){x{}}",
      "@media (prefers-reduced-motion:reduce){x{}}",
      "@media (max-width:760px) and (orientation:portrait){x{}}",
      "@media (max-width:600px),(min-width:1200px){x{}}",
      "@media print{x{}}",
      "@media not all and (min-width:600px){x{}}",
    ])
      expect(previewCss(css)).toBe(css);
  });

  test("vw vira cqw, sem mexer em nomes de classe nem em outras unidades", () => {
    expect(
      previewCss(".t{font-size:clamp(2rem,3.6vw,2.9rem);width:100vw}")
    ).toBe(".t{font-size:clamp(2rem,3.6cqw,2.9rem);width:100cqw}");
    expect(previewCss(".x{margin:calc(-50vw + 50%)}")).toBe(
      ".x{margin:calc(-50cqw + 50%)}"
    );
    expect(previewCss(".h{height:100vh}.c-10vw{a:b}")).toBe(
      ".h{height:100vh}.c-10vw{a:b}"
    );
  });
});
