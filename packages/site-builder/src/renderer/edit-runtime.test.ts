import { describe, expect, test } from "bun:test";
import { fundacaoCss } from "./fundacao.js";
import { FX_RUNTIME } from "./fx-runtime.js";
import { NAV_RUNTIME } from "./nav-runtime.js";
import { raizCss } from "./raiz.js";
import { SCROLL_NAV_JS } from "./scroll-nav.js";

describe("script do site no editor (sbFx com edit)", () => {
  test("os dois scripts compilam e as setas que rolam usam a mesma função no site e no editor", () => {
    expect(() => new Function(FX_RUNTIME)).not.toThrow();
    expect(() => new Function(NAV_RUNTIME)).not.toThrow();
    expect(FX_RUNTIME).toContain(SCROLL_NAV_JS);
    expect(NAV_RUNTIME).toContain(SCROLL_NAV_JS);
    expect(NAV_RUNTIME).toContain("sbScrollNav(box,");
  });

  test("no editor: sem autoplay, guarda o slide e expõe os botões ‹ › do editor", () => {
    expect(FX_RUNTIME).toContain("var edit=!!(opt&&opt.edit);");
    // autoplay e efeitos de movimento olham `reduce`, que o editor liga
    expect(FX_RUNTIME).toContain("var reduce=edit||");
    expect(FX_RUNTIME).toContain('box.setAttribute("data-sb-nav","")');
    expect(FX_RUNTIME).toContain('box.setAttribute("data-sb-at",String(i))');
    // sem clone no DOM do React (apareceria em Camadas)
    expect(FX_RUNTIME).toContain("var clones=edit?[]:");
    expect(FX_RUNTIME).toContain("clones=edit?[]:");
    expect(FX_RUNTIME).toContain("loop=opt.loop&&!edit");
  });

  test("CSS que só vale fora do editor: telas do funil, botão atrasado e animações sem fim", () => {
    expect(raizCss).toContain(
      ".sb-js:not(.sb-ed) .mr-flow .mr-step{display:none"
    );
    expect(raizCss).toContain(
      ".sb-js:not(.sb-ed) .mr-vsl-btn{visibility:hidden"
    );
    expect(raizCss).not.toMatch(/\.sb-js \.mr-(flow|vsl)/);
    expect(fundacaoCss).toContain(".sb-js:not(.sb-ed) .sv-float{");
  });
});
