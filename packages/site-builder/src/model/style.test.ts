import { describe, expect, test } from "bun:test";
import {
  cleanStyle,
  colorsCss,
  contrastText,
  ELEMENT_PATH,
  elementStylesCss,
  gradientPaintCss,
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
      '[data-block-id="b1"]>:nth-child(1)>:nth-child(2){color:#fff!important;--sb-tfill:#fff!important}'
    );
    expect(css).toContain(
      '[data-block-id="b1"]>:nth-child(1)>:nth-child(2):hover{background:#ff0000!important;color:#000!important;--sb-tfill:#000!important}'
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
      `${root} :where(*){font-family:Inter!important;color:#fff!important;--sb-tfill:#fff!important}`
    );
  });

  test("negrito, itálico e sublinhado ligados num cartão chegam ao título de dentro", () => {
    expect(
      inheritedCss(root, {
        fontStyle: "italic",
        fontWeight: 700,
        textDecoration: "underline",
      })
    ).toBe(
      `${root} :where(*){font-weight:700!important;font-style:italic!important;text-decoration:underline!important}`
    );
  });

  test("tirar o destaque vale só para o item (o **negrito** de dentro do texto continua)", () => {
    expect(
      inheritedCss(root, {
        fontStyle: "normal",
        fontWeight: 400,
        textDecoration: "none",
      })
    ).toBe("");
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
      `${root}>:nth-child(1)>:nth-child(2){color:#000!important;--sb-tfill:#000!important}`
    );
    expect(item).toContain(
      `${root}>:nth-child(1)>:nth-child(2) :where(*){color:#000!important;--sb-tfill:#000!important}`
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
    expect(css).toContain(
      ".sb :where(*){color:#fafafa!important;--sb-tfill:#fafafa!important}"
    );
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
      '[data-block-id="f"]>:nth-child(1)>:nth-child(1)>*>:nth-child(2){color:#c00!important;--sb-tfill:#c00!important}'
    );
  });

  test("o caminho com `*` é aceito só nos estilos", () => {
    expect(STYLE_PATH.test("1.1.*.2")).toBe(true);
    expect(STYLE_PATH.test("1.2")).toBe(true);
    expect(STYLE_PATH.test("1.**")).toBe(false);
    expect(ELEMENT_PATH.test("1.1.*.2")).toBe(false);
    // Item fundo (a foto do depoimento num carrossel) também se edita: até 20 níveis.
    expect(ELEMENT_PATH.test(Array(20).fill(1).join("."))).toBe(true);
    expect(ELEMENT_PATH.test(Array(21).fill(1).join("."))).toBe(false);
  });
});

describe("degradê no texto e na borda", () => {
  const G = "linear-gradient(90deg, #ff0000 0%, #0000ff 100%)";
  const sel = '[data-block-id="g"]>:nth-child(1)';

  test("texto em degradê: recortado nas letras, sem apagar o fundo do elemento", () => {
    const css = elementStylesCss("g", { "1": { color: G } });
    // nunca `color: linear-gradient(…)` (inválido)
    expect(css).not.toContain(`color:${G}`);
    expect(css).toContain(
      `${sel}{background-image:${G},linear-gradient(transparent,transparent)!important`
    );
    expect(css).toContain("background-clip:text,border-box!important");
    expect(css).toContain(
      "-webkit-text-fill-color:var(--sb-tfill,transparent)!important"
    );
    expect(css).toContain("color:var(--sb-tfill,#ff0000)!important");
    // as tags de texto de dentro também (cada uma recorta o degradê nas próprias letras)
    expect(css).toContain(`${sel} :where(h1,h2,h3`);
    // a cor lisa que viria de fora não vale aqui dentro
    expect(css).toContain(
      `${sel},${sel} :where(*){--sb-tfill:initial!important}`
    );
  });

  test("texto em degradê com fundo escolhido: o fundo vira camada de baixo", () => {
    const css = elementStylesCss("g", {
      "1": { background: "#111111", color: G },
    });
    expect(css).toContain(
      `background-image:${G},linear-gradient(#111111,#111111)!important`
    );
    expect(css).not.toContain("background:#111111");
  });

  test("borda em degradê com fundo: camadas (cantos arredondados continuam)", () => {
    const css = elementStylesCss("g", {
      "1": { background: "#ffffff", borderColor: G, borderRadius: 12 },
    });
    expect(css).toContain(
      `background-image:linear-gradient(#ffffff,#ffffff),${G}!important`
    );
    expect(css).toContain("background-clip:padding-box,border-box!important");
    expect(css).toContain("border-color:transparent!important");
    expect(css).toContain("border-radius:12px!important");
    expect(css).not.toContain("border-image");
  });

  test("borda em degradê sem fundo: border-image", () => {
    const css = elementStylesCss("g", { "1": { borderColor: G } });
    expect(css).toContain(`border-image:${G} 1!important`);
    expect(css).not.toContain(`border-color:${G}`);
  });

  test("cor lisa não mexe no preenchimento do texto (o degradê dos templates fica)", () => {
    const css = elementStylesCss("g", { "1": { color: "#123456" } });
    expect(css).not.toContain("text-fill-color");
  });

  test("hover: cor lisa sobre texto em degradê vale também para o que está dentro", () => {
    const css = hoverCss(sel, { hoverColor: "#00ff00" }, { color: G });
    expect(css).toContain(
      `${sel}:hover :where(*){color:#00ff00!important;--sb-tfill:#00ff00!important}`
    );
  });

  test("hover em degradê sobre cor lisa: refaz as camadas no :hover", () => {
    const css = hoverCss(sel, { hoverColor: G }, { color: "#000000" });
    expect(css).toContain(`${sel}:hover{background-image:${G}`);
    expect(css).toContain(
      `${sel}:hover,${sel}:hover :where(*){--sb-tfill:initial`
    );
    expect(css).not.toContain(`color:${G}`);
  });

  test("hover de fundo com borda em degradê: o fundo novo entra na camada", () => {
    const css = hoverCss(
      sel,
      { hoverBackground: "#eeeeee" },
      { background: "#ffffff", borderColor: G }
    );
    expect(css).toContain(
      `${sel}:hover{background-image:linear-gradient(#eeeeee,#eeeeee),${G}`
    );
  });

  test("bloco: o degradê do texto vai só para as tags de dentro", () => {
    const css = gradientPaintCss('[data-block-id="b"]', { color: G }, true);
    expect(css).not.toContain('[data-block-id="b"]{background-image');
    expect(css).toContain('[data-block-id="b"] :where(h1');
  });

  test("letras do site em degradê", () => {
    const css = colorsCss(".sb", { text: G });
    expect(css).toContain(".sb :where(*){color:#ff0000!important}");
    expect(css).toContain(".sb :where(h1,h2");
    expect(css).toContain(
      `background-image:${G},linear-gradient(transparent,transparent)!important`
    );
  });

  test("irmãos sem cor pegam o degradê que mais aparece", () => {
    const css = siblingColorCss("h", {
      "1.1": { color: G },
      "1.2": { color: G },
    });
    expect(css).toContain(
      `[data-block-id="h"]>:nth-child(1)>*{background-image:${G}`
    );
  });
});

describe("texto mais largo que a coluna (alças dos lados)", () => {
  const sel = '[data-block-id="b1"]>:nth-child(1)';

  test("passa da coluna em tela larga e volta a caber no celular", () => {
    const css = elementStylesCss("b1", {
      "1": { maxWidth: "none", width: "150%" },
    });
    expect(css).toContain(
      `${sel}{max-width:none!important;width:150%!important}`
    );
    expect(css).toContain(
      `@media (max-width:860px){${sel}{max-width:100%!important}}`
    );
    expect(css).toContain(`.sb-narrow ${sel}{max-width:100%!important}`);
    // A regra do celular vem depois, então vence o `none` da tela larga.
    expect(css.indexOf("max-width:100%")).toBeGreaterThan(
      css.indexOf("max-width:none")
    );
  });

  test("largura que cabe na coluna (ou em px) não ganha regra de celular", () => {
    expect(elementStylesCss("b1", { "1": { width: "80%" } })).not.toContain(
      "@media"
    );
    expect(elementStylesCss("b1", { "1": { width: "100%" } })).not.toContain(
      "@media"
    );
    expect(elementStylesCss("b1", { "1": { width: 300 } })).not.toContain(
      "@media"
    );
  });

  test("foto em px que a alça passou da coluna (maxWidth none) volta a caber no celular", () => {
    const css = elementStylesCss("b1", {
      "1": { maxWidth: "none", width: "700px" },
    });
    expect(css).toContain(
      `@media (max-width:860px){${sel}{max-width:100%!important}}`
    );
  });
});

describe("lugar do item depois das alças (footprint)", () => {
  const sel = '[data-block-id="b1"]>:nth-child(1)';

  test("só em tela larga e fora do preview estreito: margem de baixo e da direita", () => {
    const css = elementStylesCss("b1", { "1": { footprint: "-40px 12px" } });
    expect(css).toBe(
      `@media (min-width:861px){.sb:not(.sb-narrow) ${sel}{margin-bottom:-40px!important;margin-right:12px!important}}`
    );
    expect(
      elementStylesCss("b1", {
        "1": { alignSelf: "flex-start", footprint: "8px" },
      })
    ).toContain("{margin-bottom:8px!important}}");
  });

  test("item em linha: margem de cima, com casas decimais", () => {
    expect(
      elementStylesCss("b1", {
        "1": { footprint: "-4.29px -50.67px 16.59px" },
      })
    ).toBe(
      `@media (min-width:861px){.sb:not(.sb-narrow) ${sel}{margin-bottom:-4.29px!important;margin-right:-50.67px!important;margin-top:16.59px!important}}`
    );
  });

  test("corte da caixa e largura solta na fileira flex só valem em tela larga", () => {
    expect(
      elementStylesCss("b1", {
        "1": { clipHeight: "184px", flexBasis: "auto", flexGrow: "0" },
      })
    ).toBe(
      `@media (min-width:861px){.sb:not(.sb-narrow) ${sel}{flex-basis:auto!important;flex-grow:0!important;height:184px!important;overflow:hidden!important}}`
    );
    expect(
      elementStylesCss("b1", { "1": { clipHeight: "1px;color:red" } })
    ).toBe("");
  });

  test("caixa menor que o conteúdo mostra o que passa, e o item parado guarda o tamanho", () => {
    expect(
      elementStylesCss("b1", { "1": { clipHeight: "64px visible" } })
    ).toBe(
      `@media (min-width:861px){.sb:not(.sb-narrow) ${sel}{height:64px!important;max-height:none!important}}`
    );
    const held =
      "width:389.5px!important;min-width:0!important;max-width:none!important;flex:0 0 auto!important";
    expect(elementStylesCss("b1", { "1": { holdSize: "389.5px" } })).toBe(
      `@media (min-width:861px){.sb:not(.sb-narrow) ${sel}{${held}}}`
    );
    expect(elementStylesCss("b1", { "1": { holdSize: "389.5px 64px" } })).toBe(
      `@media (min-width:861px){.sb:not(.sb-narrow) ${sel}{${held};height:64px!important}}`
    );
    expect(elementStylesCss("b1", { "1": { holdSize: "10%;x:y" } })).toBe("");
  });

  test("valor fora do formato não vira CSS", () => {
    expect(
      elementStylesCss("b1", { "1": { footprint: "10px; color:red" } })
    ).toBe("");
    expect(elementStylesCss("b1", { "1": { footprint: "auto" } })).toBe("");
  });
});

describe("opacidade e desfoque de qualquer item", () => {
  test("desfoque e vidro fosco são aceitos e viram CSS (com o prefixo do Safari)", () => {
    expect(
      cleanStyle({ backdropFilter: "blur(12px)", filter: "blur(4px)" })
    ).toEqual({ backdropFilter: "blur(12px)", filter: "blur(4px)" });
    const css = elementStylesCss("b1", {
      "1": { backdropFilter: "blur(12px)", filter: "blur(4px)", opacity: 0.5 },
    });
    expect(css).toContain("filter:blur(4px)!important");
    expect(css).toContain("-webkit-backdrop-filter:blur(12px)!important");
    expect(css).toContain("backdrop-filter:blur(12px)!important");
    expect(css).toContain("opacity:0.5!important");
  });
});
