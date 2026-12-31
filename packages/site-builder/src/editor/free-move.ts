/**
 * Mover itens livremente no canvas. A posição é o deslocamento CSS `translate: Xpx Ypx` guardado no
 * estilo do bloco (ou do elemento): não mexe no fluxo da página e vale para qualquer template.
 */

export interface Offset {
  x: number;
  y: number;
}

const TRANSLATE = /^(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px$/;

export function parseTranslate(value: unknown): Offset {
  const m = TRANSLATE.exec(String(value ?? "").trim());
  return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 0, y: 0 };
}

export const formatTranslate = (o: Offset): string =>
  `${Math.round(o.x)}px ${Math.round(o.y)}px`;

const fine = (v: number) => {
  const whole = Math.round(v);
  return Math.abs(v - whole) < 0.03 ? whole : Math.round(v * 100) / 100;
};
/** Com os centésimos: num item ampliado, arredondar para px inteiros o tiraria do lugar em relação aos outros. */
export const fineTranslate = (o: Offset): string =>
  `${fine(o.x)}px ${fine(o.y)}px`;

/** Estados do ponteiro e do foco: a regra vale para o item quando o mouse passa ou ele ganha foco. */
const DYNAMIC = /:(?:hover|focus-visible|focus-within|focus|active)\b/;
const DYNAMIC_ALL = new RegExp(DYNAMIC.source, "g");
/** O deslocamento livre que o editor grava (`translateCss`) ou o parallax só no desktop: `translate` em px ou `none`. */
const FREE_VALUE = /^(?:none|-?\d+(?:\.\d+)?px(?:\s+-?\d+(?:\.\d+)?px)?)$/;

/** As regras da página que usam `translate` (direto ou por animação), juntadas uma vez por arrasto. */
export interface TranslateUse {
  anims: Set<string>;
  animRules: CSSStyleRule[];
  rules: CSSStyleRule[];
}

export function translateUses(doc: Document): TranslateUse {
  const use: TranslateUse = { animRules: [], anims: new Set(), rules: [] };
  const walk = (list: CSSRuleList) => {
    for (const r of Array.from(list)) {
      if (r instanceof CSSKeyframesRule) {
        const moves = Array.from(r.cssRules).some(k =>
          (k as CSSKeyframeRule).style.getPropertyValue("translate")
        );
        if (moves) use.anims.add(r.name);
      } else if (r instanceof CSSStyleRule) {
        if (r.style.getPropertyValue("translate")) use.rules.push(r);
        if (r.style.getPropertyValue("animation-name")) use.animRules.push(r);
        if (r.cssRules.length) walk(r.cssRules);
      } else if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of Array.from(doc.styleSheets)) {
    try {
      walk(sheet.cssRules);
    } catch {
      // Folha de outro domínio (fonte externa): não dá para ler, e não é do site.
    }
  }
  return use;
}

/**
 * O `translate` de `el` já é usado por outra coisa além do deslocamento livre (`base`)? O template centraliza com
 * `translate: -50% -50%`, sobe o cartão ao passar o mouse, anima a entrada ou o parallax mexe nele. Dar a ele um
 * deslocamento livre apagaria isso (o livre é `!important`).
 */
export function translateTaken(
  el: Element,
  use: TranslateUse,
  base: Offset
): boolean {
  const cs = getComputedStyle(el);
  if (cs.translate && cs.translate !== "none") {
    const [x = "0px", y = "0px"] = cs.translate.trim().split(/\s+/);
    const px = (v: string) =>
      /^-?\d+(?:\.\d+)?px$/.test(v) ? Number.parseFloat(v) : Number.NaN;
    if (!(Math.abs(px(x) - base.x) < 0.5 && Math.abs(px(y) - base.y) < 0.5))
      return true;
  }
  const animated = (names: string) =>
    names.split(",").some(n => use.anims.has(n.trim()));
  if (animated(cs.animationName)) return true;
  const matches = (selector: string) => {
    try {
      return el.matches(selector.replace(DYNAMIC_ALL, ""));
    } catch {
      return false;
    }
  };
  for (const r of use.rules) {
    const free =
      !DYNAMIC.test(r.selectorText) &&
      r.style.getPropertyPriority("translate") === "important" &&
      FREE_VALUE.test(r.style.getPropertyValue("translate").trim()) &&
      r.selectorText.includes("data-block-id");
    if (!free && matches(r.selectorText)) return true;
  }
  return use.animRules.some(
    r =>
      animated(r.style.getPropertyValue("animation-name")) &&
      matches(r.selectorText)
  );
}

/** Linhas (em px de tela) às quais o item "gruda": bordas e centros dos vizinhos. */
export interface SnapLines {
  xs: number[];
  ys: number[];
}

const MIN_SIZE = 8;
const MAX_NODES = 400;

export function collectSnapLines(
  frame: HTMLElement,
  block: HTMLElement,
  draggedItems: HTMLElement | HTMLElement[],
  /** Parte do canvas à vista: os itens de dentro dos outros blocos que estão nela também valem (como no Canva). */
  view?: { bottom: number; top: number }
): SnapLines {
  const dragged = Array.isArray(draggedItems) ? draggedItems : [draggedItems];
  const related = (el: HTMLElement) =>
    dragged.some(d => el === d || d.contains(el) || el.contains(d));
  const xs = new Set<number>();
  const ys = new Set<number>();
  const add = (r: DOMRect) => {
    for (const x of [r.left, r.left + r.width / 2, r.right])
      xs.add(Math.round(x * 2) / 2);
    for (const y of [r.top, r.top + r.height / 2, r.bottom])
      ys.add(Math.round(y * 2) / 2);
  };

  // A página inteira (bordas e centro) e os outros blocos.
  add(frame.getBoundingClientRect());
  for (const b of Array.from(
    frame.querySelectorAll<HTMLElement>(".sb-block")
  )) {
    if (b === block || dragged.some(d => b.contains(d))) continue;
    const r = b.getBoundingClientRect();
    if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) add(r);
  }
  // Itens dos outros blocos à vista: alinhar com o que está em cima ou embaixo.
  if (view) {
    let budget = MAX_NODES * 2;
    for (const b of Array.from(
      frame.querySelectorAll<HTMLElement>(".sb-block")
    )) {
      if (budget <= 0) break;
      if (b === block || b.contains(block) || block.contains(b)) continue;
      const br = b.getBoundingClientRect();
      if (br.bottom < view.top || br.top > view.bottom) continue;
      for (const el of Array.from(b.querySelectorAll<HTMLElement>("*"))) {
        if (budget-- <= 0) break;
        if (related(el) || ["STYLE", "SCRIPT", "LINK"].includes(el.tagName))
          continue;
        const r = el.getBoundingClientRect();
        if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) add(r);
      }
    }
  }
  // A borda de conteúdo do template (até onde vai o conteúdo) sempre vale.
  const content = contentBounds(dragged[0] ?? block, frame);
  if (content) {
    xs.add(Math.round(content.left * 2) / 2);
    xs.add(Math.round(content.right * 2) / 2);
  }
  // Os itens do mesmo bloco, exceto os arrastados e quem os contém ou está dentro deles.
  const nodes = Array.from(block.querySelectorAll<HTMLElement>("*")).slice(
    0,
    MAX_NODES
  );
  for (const el of nodes) {
    if (related(el)) continue;
    if (["STYLE", "SCRIPT", "LINK"].includes(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= MIN_SIZE && r.height >= MIN_SIZE) add(r);
  }
  return { xs: [...xs], ys: [...ys] };
}

interface Snapped {
  dx: number;
  dy: number;
  /** Posição (px de tela) da guia vertical/horizontal, quando encaixou. */
  gx?: number;
  gy?: number;
}

function best(
  edges: number[],
  delta: number,
  targets: number[],
  threshold: number
): { delta: number; guide?: number } {
  let pick: { diff: number; guide: number } | undefined;
  for (const edge of edges) {
    for (const t of targets) {
      const diff = t - (edge + delta);
      if (
        Math.abs(diff) <= threshold &&
        (!pick || Math.abs(diff) < Math.abs(pick.diff))
      )
        pick = { diff, guide: t };
    }
  }
  return pick ? { delta: delta + pick.diff, guide: pick.guide } : { delta };
}

/** Ajusta o deslocamento (px de tela) para encaixar nas bordas/centros próximos. */
export function snap(
  rect: { height: number; left: number; top: number; width: number },
  dx: number,
  dy: number,
  lines: SnapLines,
  threshold = 6
): Snapped {
  const sx = best(
    [rect.left, rect.left + rect.width / 2, rect.left + rect.width],
    dx,
    lines.xs,
    threshold
  );
  const sy = best(
    [rect.top, rect.top + rect.height / 2, rect.top + rect.height],
    dy,
    lines.ys,
    threshold
  );
  return { dx: sx.delta, dy: sy.delta, gx: sx.guide, gy: sy.guide };
}

/**
 * Borda de conteúdo do template em volta do item: o contêiner centralizado mais largo que é mais estreito que a
 * página (a "largura do site", ex. `min(1190px, 100% - 32px)`). Vale em qualquer tela, porque é medida na hora.
 * `null` quando o item não está dentro de nenhum (bloco de ponta a ponta).
 */
export function contentBounds(
  el: HTMLElement,
  frame: HTMLElement
): { left: number; right: number } | null {
  const f = frame.getBoundingClientRect();
  let best: { left: number; right: number; width: number } | null = null;
  for (let p = el.parentElement; p && p !== frame; p = p.parentElement) {
    const r = p.getBoundingClientRect();
    if (r.width < 120 || r.width > f.width - 16) continue;
    const gapL = r.left - f.left;
    const gapR = f.right - r.right;
    if (Math.abs(gapL - gapR) > 2) continue;
    if (!best || r.width > best.width)
      best = { left: r.left, right: r.right, width: r.width };
  }
  return best ? { left: best.left, right: best.right } : null;
}

/** Borda que anda ao redimensionar: posição na tela = `base + slope * tamanho`. */
export interface MovingEdge {
  base: number;
  slope: number;
}

/**
 * Tamanho que faz uma das bordas que andam encostar na guia mais próxima (até `threshold` px de tela).
 * Devolve o tamanho (igual, se nada perto) e onde fica a guia.
 */
export function snapSize(
  size: number,
  edges: MovingEdge[],
  lines: number[],
  threshold = 6
): { guide?: number; size: number } {
  let pick: { diff: number; guide: number; size: number } | undefined;
  for (const e of edges) {
    if (!e.slope) continue;
    const at = e.base + e.slope * size;
    for (const t of lines) {
      const diff = Math.abs(t - at);
      if (diff <= threshold && (!pick || diff < pick.diff))
        pick = { diff, guide: t, size: (t - e.base) / e.slope };
    }
  }
  return pick ? { guide: pick.guide, size: pick.size } : { size };
}

/** Converte um arrasto na tela (px) no quanto somar ao `translate` do item. */
export type ToTranslate = (dx: number, dy: number) => Offset;

/** Quanto o item é empurrado em cada eixo para medir a conversão. */
const PROBE = 100;

/**
 * O `translate` vale no espaço do pai: dentro de algo girado ou escalado (a seta girada de um card, o desenho de um
 * SVG) 1 px de translate não é 1 px na tela, nem na mesma direção — o item fugia do cursor. Com o centro do item
 * parado (`c0`), empurrado `PROBE` px em x (`cx`) e em y (`cy`), devolve a conversão inversa: o item anda junto com o
 * ponteiro. Medida degenerada (item sem tamanho, escala zero): só divide pelo zoom, como sem giro.
 */
export function translateBasis(
  c0: Offset,
  cx: Offset,
  cy: Offset,
  zoom: number
): ToTranslate {
  const z = zoom || 1;
  const a = (cx.x - c0.x) / PROBE;
  const c = (cx.y - c0.y) / PROBE;
  const b = (cy.x - c0.x) / PROBE;
  const d = (cy.y - c0.y) / PROBE;
  const det = a * d - b * c;
  if (!Number.isFinite(det) || Math.abs(det) < 0.01 * z * z)
    return (dx, dy) => ({ x: dx / z, y: dy / z });
  return (dx, dy) => ({
    x: (d * dx - b * dy) / det,
    y: (a * dy - c * dx) / det,
  });
}

/** Mede no DOM a conversão de `translateBasis` para `el` (que está em `base`), e devolve o estilo como estava. */
export function measureTranslateBasis(
  el: HTMLElement,
  base: Offset,
  zoom: number
): ToTranslate {
  const s = el.style;
  const keep = ["translate", "transition"].map(
    p => [p, s.getPropertyValue(p), s.getPropertyPriority(p)] as const
  );
  // Sem transição: senão o item ainda estaria no lugar antigo na hora de medir.
  s.setProperty("transition", "none", "important");
  const at = (o: Offset): Offset => {
    s.setProperty("translate", `${o.x}px ${o.y}px`, "important");
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const c0 = at(base);
  const cx = at({ x: base.x + PROBE, y: base.y });
  const cy = at({ x: base.x, y: base.y + PROBE });
  for (const [p, v, pri] of keep)
    if (v) s.setProperty(p, v, pri);
    else s.removeProperty(p);
  return translateBasis(c0, cx, cy, zoom);
}

/**
 * O mesmo que `measureTranslateBasis`, para um deslocamento em px do site. Itens que andam juntos precisam cada um da
 * sua: o texto que cresceu pela quina tem `zoom` próprio, e nele 10 px de `translate` andam 10 × o zoom — com a conta de
 * outro item do grupo, ele ficava para trás (ou passava na frente).
 */
export function measureSiteShift(
  el: HTMLElement,
  base: Offset,
  zoom: number
): ToTranslate {
  const basis = measureTranslateBasis(el, base, zoom);
  const z = zoom || 1;
  const [x, y] = [basis(PROBE * z, 0), basis(0, PROBE * z)];
  const same =
    Math.abs(x.x - PROBE) + Math.abs(x.y) < 0.2 &&
    Math.abs(y.y - PROBE) + Math.abs(y.x) < 0.2;
  // Sem giro nem escala: a conta exata, sem a imprecisão da medida.
  return same
    ? (dx, dy) => ({ x: dx, y: dy })
    : (dx, dy) => basis(dx * z, dy * z);
}

/**
 * Texto em linha (a palavra em destaque no meio do título) só aceita `translate` como `inline-block`, e a troca pode
 * mudar onde a linha quebra: a palavra pularia de lugar ao começar o arrasto. Passa o item para `inline-block` (quem
 * chama desfaz) e devolve quanto somar, em px de tela, para ele continuar onde estava.
 */
export function toInlineBlock(el: HTMLElement): Offset {
  const a = el.getBoundingClientRect();
  el.style.setProperty("display", "inline-block", "important");
  const b = el.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top };
}

/** Cor (como o navegador devolve em `getComputedStyle`) totalmente transparente? */
export function isClearColor(color: string): boolean {
  const c = color.trim().toLowerCase();
  if (!c || c === "transparent") return true;
  // rgb(0 0 0 / 0) · color(srgb 0 0 0 / 0) · oklch(0 0 0 / 0%)
  const slash = /\/\s*([\d.]+)%?\s*\)$/.exec(c);
  if (slash) return Number(slash[1]) === 0;
  // rgba(0, 0, 0, 0): só o 4º número é o alfa (em rgb(28, 20, 0) o 0 é o azul).
  const parts = /^(?:rgba?|hsla?)\(([^)]*)\)$/.exec(c)?.[1]?.split(",");
  return parts?.length === 4 && Number.parseFloat(parts[3] ?? "") === 0;
}

/** Estilo calculado mínimo para saber se uma caixa aparece na tela por conta própria. */
export interface PaintStyle {
  backgroundColor: string;
  backgroundImage: string;
  borderBottomColor: string;
  borderBottomStyle: string;
  borderBottomWidth: string;
  borderLeftColor: string;
  borderLeftStyle: string;
  borderLeftWidth: string;
  borderRightColor: string;
  borderRightStyle: string;
  borderRightWidth: string;
  borderTopColor: string;
  borderTopStyle: string;
  borderTopWidth: string;
}

/** A caixa pinta algo próprio (cor ou imagem de fundo, borda visível)? Então é uma forma na tela, não espaço vazio. */
export function paintsOwnBox(cs: PaintStyle): boolean {
  if (cs.backgroundImage && cs.backgroundImage !== "none") return true;
  if (!isClearColor(cs.backgroundColor)) return true;
  return (["Top", "Right", "Bottom", "Left"] as const).some(
    side =>
      Number.parseFloat(cs[`border${side}Width`]) > 0 &&
      !["none", "hidden"].includes(cs[`border${side}Style`]) &&
      !isClearColor(cs[`border${side}Color`])
  );
}

/**
 * A caixa se vê na tela (fundo, borda ou sombra)? Só então arrastá-la leva só a caixa, com o que tem dentro parado no
 * lugar. A "área" invisível que só junta título, texto e botão não tem o que mostrar sozinha: arrastá-la leva tudo o
 * que tem dentro, como a moldura e o Excluir já dão a entender.
 */
export function showsOwnBox(cs: PaintStyle & { boxShadow?: string }): boolean {
  if (paintsOwnBox(cs)) return true;
  const shadow = (cs.boxShadow ?? "").trim();
  return Boolean(shadow) && shadow !== "none";
}
