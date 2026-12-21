import { describe, expect, test } from "bun:test";
import {
  buildStyleClip,
  pasteStylePatch,
  readLiveLook,
  readStyleClip,
  STYLE_COPY_KEYS,
} from "./style-clip.js";

const css = (values: Record<string, string>) => ({
  getPropertyValue: (p: string) => values[p] ?? "",
});

const button = css({
  "background-color": "rgba(0, 0, 0, 0)",
  "background-image":
    "linear-gradient(135deg, rgb(124, 58, 237) 0%, rgb(255, 90, 25) 100%)",
  "border-bottom-color": "rgb(255, 255, 255)",
  "border-bottom-left-radius": "30px",
  "border-bottom-right-radius": "30px",
  "border-bottom-style": "solid",
  "border-bottom-width": "2px",
  "border-left-color": "rgb(255, 255, 255)",
  "border-left-style": "solid",
  "border-left-width": "2px",
  "border-right-color": "rgb(255, 255, 255)",
  "border-right-style": "solid",
  "border-right-width": "2px",
  "border-top-color": "rgb(255, 255, 255)",
  "border-top-left-radius": "30px",
  "border-top-right-radius": "30px",
  "border-top-style": "solid",
  "border-top-width": "2px",
  "box-shadow": "none",
  color: "rgb(255, 255, 255)",
  "font-family": '"Inter", sans-serif',
  "font-size": "15px",
  "font-weight": "500",
  "line-height": "22.5px",
  opacity: "1",
  "padding-bottom": "10px",
  "padding-left": "24px",
  "padding-right": "24px",
  "padding-top": "10px",
  "text-align": "start",
  "text-decoration-line": "none",
});

describe("copiar estilo", () => {
  test("lê o visual que a tela mostra, inclusive o do template", () => {
    const look = readLiveLook(button);
    expect(look.background).toContain("linear-gradient");
    expect(look.color).toBe("rgb(255, 255, 255)");
    expect(look.fontSize).toBe(15);
    expect(look.lineHeight).toBe(1.5);
    expect(look.padding).toBe("10px 24px 10px 24px");
    expect(look.borderWidth).toBe("2px");
    expect(look.borderRadius).toBe("30px");
    expect(look.textAlign).toBe("left");
  });

  test("texto em degradê: o degradê vira a cor do texto, sem fundo", () => {
    const look = readLiveLook(
      css({
        "-webkit-background-clip": "text",
        "background-image": "linear-gradient(90deg, red, blue)",
        color: "rgba(0, 0, 0, 0)",
      })
    );
    expect(look.color).toBe("linear-gradient(90deg, red, blue)");
    expect(look.background).toBeUndefined();
  });

  test("foto de fundo não vai (só cor e degradê)", () => {
    const look = readLiveLook(
      css({ "background-color": "red", "background-image": 'url("a.jpg")' })
    );
    expect(look.background).toBeUndefined();
  });

  test("o gravado no item vence o da tela; tamanho e posição não vão", () => {
    const clip = buildStyleClip(
      "botão",
      {
        color: "var(--sb-accent)",
        height: 80,
        hoverColor: "#fff",
        translate: "10px 0px",
        width: "50%",
      },
      readLiveLook(button),
      { count: true, hover: "grow", hoverMs: 300 }
    );
    expect(clip.style.color).toBe("var(--sb-accent)");
    expect(clip.style.hoverColor).toBe("#fff");
    expect(clip.style.width).toBeUndefined();
    expect(clip.style.height).toBeUndefined();
    expect(clip.style.translate).toBeUndefined();
    expect(clip.fx).toEqual({ hover: "grow", hoverMs: 300 });
  });

  test("colar grava o copiado e tira do item o que o copiado não tem", () => {
    const patch = pasteStylePatch({
      from: "texto",
      style: { color: "red", fontSize: 20 },
    });
    expect(patch.style.color).toBe("red");
    expect(patch.style.fontSize).toBe(20);
    expect("background" in patch.style).toBe(true);
    expect(patch.style.background).toBeUndefined();
    expect(Object.keys(patch.style).sort()).toEqual(
      [...STYLE_COPY_KEYS].sort()
    );
    expect("hover" in patch.fx).toBe(true);
    expect("width" in patch.style).toBe(false);
  });

  test("o guardado no navegador é conferido ao ler", () => {
    expect(readStyleClip(null)).toBeNull();
    expect(readStyleClip("{quebrado")).toBeNull();
    const clip = readStyleClip(
      JSON.stringify({
        from: "botão",
        fx: { count: true, hover: "grow" },
        style: { color: "red;}", fontSize: 18, width: "10px" },
      })
    );
    expect(clip?.style).toEqual({ fontSize: 18 });
    expect(clip?.fx).toEqual({ hover: "grow" });
  });
});
