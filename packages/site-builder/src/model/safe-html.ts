import { AI_PREFIX, TAG_ALIAS } from "./safe-css.js";

/**
 * HTML escrito pela Atlas IA (seções livres) → árvore só com o que é permitido. A árvore é desenhada com elementos do
 * React (`blocks/ai-section.tsx`): o HTML original nunca vai para a página, então o que não está nas listas daqui
 * (script, formulário, iframe, `on…`) não tem como aparecer.
 */
export interface SafeElement {
  attrs: Record<string, string>;
  children: SafeNode[];
  tag: string;
}
export type SafeNode = SafeElement | string;

/** Tamanho máximo do HTML de uma seção. */
export const AI_HTML_MAX = 40_000;

const TAGS = new Set(
  "a abbr article aside b blockquote br caption cite code dd del details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img ins kbd li mark nav ol p pre q s section small span strong sub summary sup table tbody td tfoot th thead time tr u ul svg g path circle ellipse rect line polyline polygon defs lineargradient radialgradient stop text tspan title clippath".split(
    " "
  )
);
/** Nomes que o SVG diferencia maiúsculas. */
const SVG_CASE: Record<string, string> = {
  clippath: "clipPath",
  lineargradient: "linearGradient",
  radialgradient: "radialGradient",
};
export const VOID = new Set(["br", "hr", "img"]);
/** Some com tudo que tem dentro. */
const DROP_WHOLE =
  /<(script|style|iframe|object|template|noscript|textarea|select|form|video|audio|canvas|math|embed)\b[\s\S]*?(<\/\1\s*>|$)/gi;
/** O que sai da seção. A ferramenta avisa a IA, em vez de sumir em silêncio. */
export const FORBIDDEN_TAG =
  /<(script|iframe|object|embed|form|input|textarea|select|video|audio|canvas|link|meta|base)\b/i;

const ATTRS =
  /^(class|id|title|alt|role|aria-[a-z]+|style|href|src|width|height|open|colspan|rowspan|datetime|lang|start|viewbox|d|fill|fill-rule|fill-opacity|clip-rule|clip-path|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray|stroke-dashoffset|stroke-opacity|opacity|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|dx|dy|points|transform|offset|stop-color|stop-opacity|gradientunits|gradienttransform|text-anchor|font-size|font-weight|font-family|letter-spacing|preserveaspectratio)$/;

/** Atributos que o SVG diferencia maiúsculas. */
export const SVG_ATTRS: Record<string, string> = {
  gradienttransform: "gradientTransform",
  gradientunits: "gradientUnits",
  preserveaspectratio: "preserveAspectRatio",
  viewbox: "viewBox",
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  bull: "•",
  copy: "©",
  gt: ">",
  hellip: "…",
  laquo: "«",
  larr: "←",
  lt: "<",
  mdash: "—",
  middot: "·",
  nbsp: " ",
  ndash: "–",
  quot: '"',
  raquo: "»",
  rarr: "→",
  reg: "®",
  times: "×",
  trade: "™",
};

const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole;
    const code = /^#x/i.test(name)
      ? Number.parseInt(name.slice(2), 16)
      : Number(name.slice(1));
    return code > 31 && code < 0x110000 && (code < 0xd800 || code > 0xdfff)
      ? String.fromCodePoint(code)
      : "";
  });

export const encode = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function attributes(source: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of source.matchAll(
    /([A-Za-z][\w:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
  )) {
    const key = (m[1] as string).toLowerCase();
    if (!ATTRS.test(key) || key in out) continue;
    const value = decode(m[2] ?? m[3] ?? m[4] ?? "").trim();
    if (key === "id" && !/^[A-Za-z][\w-]{0,59}$/.test(value)) continue;
    if (
      /^(fill|stroke|clip-path)$/.test(key) &&
      /url\(/i.test(value) &&
      !/^url\(#[\w-]+\)$/.test(value)
    )
      continue;
    out[key] =
      key === "class"
        ? value
            .split(/\s+/)
            .filter(c => /^-?[A-Za-z_][\w-]*$/.test(c))
            .join(" ")
        : value;
  }
  return out;
}

const hasClass = (el: SafeElement, name: string) =>
  (el.attrs.class ?? "").split(" ").includes(name);

/** Lê o HTML. Tag desconhecida some e o conteúdo dela fica; tag que não fecha é fechada no fim do pai. */
export function parseSafeHtml(html: string): SafeNode[] {
  const source = html
    .slice(0, AI_HTML_MAX)
    .replace(/<!--[\s\S]*?(-->|$)/g, "")
    .replace(DROP_WHOLE, "");
  const root: SafeElement = { attrs: {}, children: [], tag: "" };
  const stack = [root];
  const top = () => stack.at(-1) as SafeElement;
  const token =
    /<(\/?)([A-Za-z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>|([^<]+|<)/g;
  for (const m of source.matchAll(token)) {
    if (m[4] !== undefined) {
      // `SafeNode[]` sem dois textos seguidos: cada texto vira um campo no editor.
      const text = decode(m[4]);
      const list = top().children;
      const last = list.at(-1);
      if (typeof last === "string") list[list.length - 1] = last + text;
      else list.push(text);
      continue;
    }
    const written = (m[2] as string).toLowerCase();
    const alias = Object.hasOwn(TAG_ALIAS, written)
      ? TAG_ALIAS[written]
      : undefined;
    const tag = alias ?? written;
    if (!TAGS.has(tag)) continue;
    if (m[1]) {
      const at = stack.findLastIndex(
        e => e.tag === tag && (!alias || hasClass(e, `tag-${written}`))
      );
      if (at > 0) stack.length = at;
      continue;
    }
    if (stack.length > 40) continue;
    if ((tag === "li" || tag === "p") && top().tag === tag) stack.pop();
    const raw = m[3] ?? "";
    const el: SafeElement = { attrs: attributes(raw), children: [], tag };
    if (alias) el.attrs.class = `tag-${written} ${el.attrs.class ?? ""}`.trim();
    top().children.push(el);
    if (!VOID.has(tag) && !/\/\s*$/.test(raw)) stack.push(el);
  }
  return root.children;
}

/** Árvore → HTML (para guardar e para devolver à IA). */
export function serializeHtml(nodes: SafeNode[]): string {
  return nodes
    .map(n => {
      if (typeof n === "string") return encode(n);
      const attrs = Object.entries(n.attrs)
        .map(([k, v]) => ` ${k}="${encode(v).replace(/"/g, "&quot;")}"`)
        .join("");
      return VOID.has(n.tag)
        ? `<${n.tag}${attrs}>`
        : `<${n.tag}${attrs}>${serializeHtml(n.children)}</${n.tag}>`;
    })
    .join("");
}

/** Nome da tag como o React (e o SVG) espera. */
export const tagName = (tag: string) => SVG_CASE[tag] ?? tag;

/** Classes com o prefixo que o CSS da IA também leva (`safeCss`). */
export const prefixClasses = (value: string) =>
  value
    .split(" ")
    .filter(Boolean)
    .map(c => AI_PREFIX + c)
    .join(" ");
