/**
 * CSS do preview do editor. No editor o site fica numa moldura da largura do aparelho escolhido (1280, 820 ou 390
 * px), mas as `@media` do template olham a largura da janela do editor, que continua larga: no preview de celular
 * e tablet as regras de tela pequena não valiam e o layout ficava diferente do site no ar.
 *
 * Aqui as `@media` só de largura viram `@container` da moldura (`sbf`), e `vw` vira `cqw` (% da largura da
 * moldura). Assim o preview responde à largura do aparelho, como o site publicado responde à da tela.
 * O site publicado não passa por aqui.
 */

import { type AltOptions, altCss } from "../model/color-mode.js";
import { forceHoverCss } from "./force-hover.js";

export const PREVIEW_CONTAINER = "sbf";

/** Condição só de largura (ex.: `(max-width:760px)`, `(min-width:600px) and (max-width:900px)`, `(width<=760px)`). */
function widthOnly(condition: string): string | null {
  const c = condition
    .trim()
    .replace(/^only\s+/i, "")
    .replace(/^(screen|all)\s+and\s+/i, "")
    .trim();
  if (!c || /,|\bnot\b|\bor\b/i.test(c)) return null;
  const parts = c.split(/\s+and\s+/i);
  const ok = parts.every(p =>
    /^\(\s*((min|max)-width\s*:|width\s*[<>=]|[\d.]+[a-z]*\s*[<>=]+\s*width)[^()]*\)$/i.test(
      p.trim()
    )
  );
  return ok ? c : null;
}

export function previewCss(css: string): string {
  return css
    .replace(/@media([^{;]*)\{/g, (whole, condition: string) => {
      const c = widthOnly(condition);
      return c ? `@container ${PREVIEW_CONTAINER} ${c}{` : whole;
    })
    .replace(/(^|[^\w.-])(-?\d*\.?\d+)vw\b/g, "$1$2cqw");
}

/**
 * CSS como vai para o canvas: a camada do outro modo de cor (`alt`, ver `model/color-mode.ts`), `@media` da moldura
 * (`frameQueries`) e, no editor, o hover de mentira (`forceHoverCss`).
 */
export function canvasCss(
  css: string,
  ctx: {
    alt?: AltOptions;
    frameQueries?: boolean;
    mode: string;
  }
): string {
  const both = ctx.alt ? css + altCss(css, ctx.alt) : css;
  const framed = ctx.frameQueries ? previewCss(both) : both;
  return ctx.mode === "edit" ? forceHoverCss(framed) : framed;
}
