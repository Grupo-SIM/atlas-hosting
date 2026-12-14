import { describe, expect, test } from "bun:test";
import {
  cleanFx,
  ENTER_EFFECTS,
  ENTER_LABELS,
  fxCss,
  fxRuntimeData,
  HOVER_EFFECTS,
  HOVER_LABELS,
  HOVER_MS,
} from "./fx.js";

describe("entrada", () => {
  test("todo tipo de entrada tem rótulo e estado inicial com .sb-js", () => {
    for (const enter of ENTER_EFFECTS) {
      expect(ENTER_LABELS[enter]).toBeTruthy();
      if (enter === "pulse") continue;
      expect(fxCss("b1", { "": { enter } })).toContain(
        '.sb-js [data-block-id="b1"]:not(.sb-in){'
      );
      if (enter !== "slideInUp")
        expect(fxCss("b1", { "": { enter } })).toContain(
          ":not(.sb-in){opacity:0"
        );
    }
    expect(fxCss("b1", { "": { enter: "rotateIn" } })).toContain(
      "transform:rotate(-200deg)"
    );
  });
});

describe("editor", () => {
  test("no canvas (edit) não sai entrada nem pulso: ele tem .sb-js por causa dos carrosséis e tudo fica visível", () => {
    for (const enter of ENTER_EFFECTS) {
      expect(fxCss("b1", { "": { enter } }, true)).not.toContain(".sb-js");
      expect(
        fxCss("b1", { "": { enter, enterMobile: "fadeIn" } }, true)
      ).not.toContain(".sb-js");
    }
    expect(
      fxCss("b1", { "": { enter: "pulse", loop: true } }, true)
    ).not.toContain("animation");
    // fora do editor continua igual
    expect(fxCss("b1", { "": { enter: "pulse", loop: true } })).toContain(
      "sb-fx-pulse-loop"
    );
  });
});

describe("pulse", () => {
  test("é uma animação única ao entrar (sem estado inicial escondido) e respeita reduced-motion", () => {
    const css = fxCss("b1", { "": { delay: 200, enter: "pulse" } });
    expect(css).toContain(
      '@media (prefers-reduced-motion:no-preference){.sb-js [data-block-id="b1"].sb-in{animation:sb-fx-pulse 1s ease-in-out 200ms both}}'
    );
    expect(css).not.toContain("opacity:0");
    expect(css).not.toContain(":not(.sb-in)");
    expect(fxRuntimeData({ "": { enter: "pulse" } })).toEqual([
      { e: 1, p: "" },
    ]);
  });
});

describe("seguir o mouse", () => {
  test("vai para o script com a força escolhida; 0 ou fora dos limites some", () => {
    expect(fxRuntimeData({ "1.2": { mouse: -3 } })).toEqual([
      { m: -3, p: "1.2" },
    ]);
    expect(cleanFx({ mouse: 0 })).toBeUndefined();
    expect(cleanFx({ mouse: 11 })).toBeUndefined();
  });
});

describe("hover", () => {
  test("todo tipo de hover tem rótulo e gera CSS de :hover", () => {
    for (const hover of HOVER_EFFECTS) {
      expect(HOVER_LABELS[hover]).toBeTruthy();
      // `tilt` é feito pelo script (`fx-runtime`), não por CSS: não gera regra :hover.
      if (hover === "tilt") continue;
      // `reveal` muda o que está dentro do item: a regra é `:hover <texto de dentro>`.
      expect(fxCss("b1", { "": { hover } })).toContain(
        hover === "reveal"
          ? '[data-block-id="b1"]:hover :is('
          : '[data-block-id="b1"]:hover{'
      );
    }
  });

  test("usa a duração escolhida (padrão 300 ms)", () => {
    expect(fxCss("b1", { "": { hover: "grow" } })).toContain(
      `transition:scale ${HOVER_MS.default}ms ease`
    );
    expect(fxCss("b1", { "": { hover: "lift", hoverMs: 800 } })).toContain(
      "transition:translate 800ms ease"
    );
    expect(fxCss("b1", { "": { hover: "pop", hoverMs: 600 } })).toContain(
      "animation:sb-fx-pop 600ms"
    );
    expect(fxCss("b1", { "": { hover: "push" } })).toContain(
      "animation:sb-fx-push 300ms"
    );
  });

  test("duração fora dos limites é descartada", () => {
    expect(cleanFx({ hover: "grow", hoverMs: 99_999 })).toBeUndefined();
    expect(cleanFx({ hover: "grow", hoverMs: 500 })).toEqual({
      hover: "grow",
      hoverMs: 500,
    });
  });

  test("entrada em sequência mantém a transição do hover em cada item", () => {
    const css = fxCss("b1", {
      "": {
        each: true,
        enter: "fadeInUp",
        hover: "shadow",
        hoverMs: 450,
        stagger: 100,
      },
    });
    expect(css).toContain(">:nth-child(2){transition:opacity .8s ease 100ms");
    expect(css).toContain(",box-shadow 450ms ease}");
  });
});

describe("duração e atraso da entrada", () => {
  test("enterMs troca a duração padrão (.8s) e vale também na sequência", () => {
    const base = fxCss("b1", { "": { delay: 200, enter: "fadeInUp" } });
    expect(base).toContain("opacity .8s ease 200ms");
    const css = fxCss("b1", {
      "": {
        delay: 100,
        each: true,
        enter: "fadeInLeft",
        enterMs: 1250,
        stagger: 100,
      },
    });
    expect(css).toContain(
      "opacity 1250ms ease 100ms,transform 1250ms ease 100ms"
    );
    expect(css).toContain(
      ">:nth-child(3){transition:opacity 1250ms ease 300ms"
    );
    expect(cleanFx({ enter: "fadeIn", enterMs: 100 })).toBeUndefined();
  });
});

describe("slideInUp e hang (efeitos do Elementor)", () => {
  test("slideInUp desliza de baixo, sem fade", () => {
    const css = fxCss("b1", {
      "": { delay: 50, enter: "slideInUp", enterMs: 1250 },
    });
    expect(css).toContain("visibility:hidden;transform:translate3d(0,100%,0)");
    expect(css).not.toContain("opacity");
    expect(css).toContain("transition:transform 1250ms ease 50ms");
    expect(
      fxCss("b1", { "": { each: true, enter: "slideInUp", stagger: 80 } })
    ).not.toContain("opacity");
  });

  test("hang afunda 8px (.3s) e balança (1.5s, infinito, alternado, com .3s de atraso)", () => {
    const css = fxCss("b1", { "": { hover: "hang" } });
    expect(css).toContain(
      "animation:sb-fx-hang-sink .3s ease-out 1 forwards,sb-fx-hang 1.5s ease-in-out .3s infinite alternate"
    );
    expect(css).toContain("prefers-reduced-motion:no-preference");
    expect(HOVER_LABELS.hang).toBe("Balançar");
  });
});

describe("bounce", () => {
  test("bounceIn/Left/Right ficam invisíveis até entrar e animam com `backwards`", () => {
    for (const enter of [
      "bounceIn",
      "bounceInLeft",
      "bounceInRight",
    ] as const) {
      const css = fxCss("b1", { "": { delay: 100, enter } });
      expect(css).toContain(
        '@media (prefers-reduced-motion:no-preference){.sb-js [data-block-id="b1"]:not(.sb-in){opacity:0}}'
      );
      expect(css).toContain(`animation:sb-fx-${enter} 1s`);
      expect(css).toContain("100ms backwards");
    }
  });
});

describe("entrada por tela", () => {
  test("sem enterTablet/enterMobile o CSS é o de sempre (sem media query de largura)", () => {
    expect(fxCss("b1", { "": { enter: "fadeIn" } })).not.toContain("width");
  });

  test("só no celular: nada no computador e no tablet", () => {
    const css = fxCss("b1", { "": { enterMobile: "fadeIn" } });
    expect(css).toContain("and (max-width:767px)");
    expect(css).not.toContain("min-width");
    expect(fxRuntimeData({ "": { enterMobile: "fadeIn" } })).toEqual([
      { e: 1, p: "" },
    ]);
  });

  test("tablet herda o computador, celular herda o tablet, e `none` desliga", () => {
    const css = fxCss("b1", {
      "": { enter: "bounceIn", enterTablet: "bounceInLeft" },
    });
    expect(css).toContain("(min-width:1025px)");
    expect(css).toContain("(min-width:768px) and (max-width:1024px)");
    expect(css).toContain("(max-width:767px)");
    expect(css).toContain("sb-fx-bounceIn 1s");
    expect(css.match(/sb-fx-bounceInLeft 1s/g)?.length).toBe(2);
    const off = fxCss("b1", { "": { enter: "fadeIn", enterMobile: "none" } });
    expect(off).toContain("(min-width:1025px)");
    expect(off).toContain("(min-width:768px) and (max-width:1024px)");
    expect(off).not.toContain("(max-width:767px)");
  });

  test("`none` sozinho não conta como efeito", () => {
    expect(cleanFx({ enterMobile: "none" })).toBeUndefined();
    expect(cleanFx({ enterMobile: "pulse" })).toEqual({ enterMobile: "pulse" });
  });
});

describe("hover reveal (Revelar texto)", () => {
  const css = fxCss("b1", { "1": { hover: "reveal" } });

  test("esconde o texto de apoio só em tela com mouse e abre no hover", () => {
    expect(css).toContain("@media (hover:hover)");
    expect(css).toContain("max-height:0;opacity:0");
    expect(css).toContain('[data-block-id="b1"]>:nth-child(1):hover');
    expect(css).toContain(":focus-within");
    expect(css).toContain("brightness(.55)");
  });

  test("o título e a mídia não entram no que some", () => {
    expect(css).toContain(":not(:is(h1,h2,h3,h4,h5,h6,[class*=title]) *");
    expect(css).toContain(":has(h1,h2,h3,h4,h5,h6,img,picture,video,iframe)");
  });

  test("no editor o hover continua (só a entrada some)", () => {
    expect(fxCss("b1", { "1": { hover: "reveal" } }, true)).toBe(css);
  });
});
