/**
 * Hover "de mentira" do editor. O `:hover` do navegador some quando o ponteiro sai do canvas (vai para o painel ou
 * para as camadas), e o que só aparece com o mouse em cima (botão do cartão com hover, resumo do "Revelar texto",
 * submenu) ficava invisível enquanto se editava. Aqui cada regra com `:hover` ganha uma cópia com a classe
 * `HOVER_CLASS` no lugar; o editor põe a classe nos elementos em volta do item selecionado — como se o ponteiro
 * estivesse em cima dele. O site publicado não passa por aqui.
 */

export const HOVER_CLASS = "sb-hv";

/** Separa uma lista de seletores pelas vírgulas de fora de parênteses/colchetes. */
function splitSelectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    else if (c === "," && depth === 0) {
      out.push(list.slice(start, i));
      start = i + 1;
    }
  }
  out.push(list.slice(start));
  return out;
}

/** `:hover` dentro de `:not(…)`: a cópia valeria justamente quando o item NÃO está "em cima" — fica de fora. */
const NEGATED = /:not\([^)]*:hover/;

const cache = new Map<string, string>();
let cached = 0;

export function forceHoverCss(css: string): string {
  if (!css.includes(":hover")) return css;
  const hit = cache.get(css);
  if (hit !== undefined) return hit;
  // Seletor = o que vem antes de `{` desde o último `{`, `}` ou `;`. At-rules (`@media (hover:hover)`) ficam como estão.
  const out = css.replace(
    /(^|[{};])([^{};@]*:hover[^{};]*)\{/g,
    (whole, lead: string, prelude: string) => {
      const extra = splitSelectors(prelude)
        .filter(s => s.includes(":hover") && !NEGATED.test(s))
        .map(s => s.replace(/:hover\b/g, `.${HOVER_CLASS}`).trim());
      return extra.length
        ? `${lead}${prelude.trimEnd()},${extra.join(",")}{`
        : whole;
    }
  );
  // Poucos textos diferentes por página (base + variante, um por bloco com hover): guarda até ~4 MB deles.
  if (cached > 4_000_000) {
    cache.clear();
    cached = 0;
  }
  cache.set(css, out);
  cached += css.length + out.length;
  return out;
}
