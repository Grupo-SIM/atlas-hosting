/**
 * CSS escrito pela Atlas IA (seções livres). Ele roda dentro do painel da Atlas (prévia e editor) e no site publicado,
 * então nada é confiado: cada regra é remontada com o seletor preso à seção (`scope`), as classes ganham prefixo (para
 * não pegar o CSS do painel) e só passam propriedades e valores sem escape, script ou recurso externo inseguro.
 */

/** Prefixo das classes e animações da IA, no HTML e no CSS. */
export const AI_PREFIX = "x-";
/** Tamanho máximo do CSS de uma seção (ou do CSS comum da página). */
export const AI_CSS_MAX = 30_000;

/**
 * Tags que a IA usa e que não vão para a página com o próprio nome (`<main>` já é do site; botão e rótulo são de
 * formulário): o HTML sai com outra tag e a classe `tag-…`, e o CSS que cita a tag passa a citar a classe.
 */
export const TAG_ALIAS: Record<string, string> = {
  button: "span",
  label: "span",
  main: "div",
};
const TAG_SELECTOR = new RegExp(
  `("[^"]*"|'[^']*'|\\[[^\\]]*\\])|(?<![\\w.#:-])(${Object.keys(TAG_ALIAS).join("|")})(?![\\w-])`,
  "g"
);

const SELECTOR = /^[\w\s.#:>+~*()[\]="'^$|%,-]+$/;
const PROPERTY = /^(--[\w-]+|-?[a-z][a-z-]*)$/;
const BLOCKED_PROPERTY = /^(behavior|-moz-binding|-ms-behavior)$/;
const BLOCKED_VALUE =
  /[\\<>{}@]|expression\s*\(|javascript:|vbscript:|image-set|src\s*\(/i;
const SAFE_URL =
  /^(https:\/\/[^\s"'()]+|#[\w-]+|data:image\/(png|jpe?g|webp|gif|avif);base64,[\w+/=]+)$/i;

/** Corta `text` em `separator`, sem entrar em aspas nem parênteses. `null` quando não fecham. */
function splitTop(text: string, separator: string): string[] | null {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") {
      if (--depth < 0) return null;
    } else if (c === separator && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  if (depth || quote) return null;
  out.push(text.slice(from));
  return out;
}

/** Declarações seguras de um texto `a: b; c: d`, na ordem. */
export function safeDeclarations(
  text: string,
  animations: ReadonlySet<string> = new Set(),
  prefix = AI_PREFIX
): [string, string][] {
  const out: [string, string][] = [];
  for (const raw of splitTop(text, ";") ?? []) {
    const at = raw.indexOf(":");
    if (at < 0) continue;
    let property = raw.slice(0, at).trim();
    if (!property.startsWith("--")) property = property.toLowerCase();
    let value = raw.slice(at + 1).trim();
    if (!(value && PROPERTY.test(property)) || value.length > 2000) continue;
    if (BLOCKED_PROPERTY.test(property) || BLOCKED_VALUE.test(value)) continue;
    const urls = [...value.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)];
    if (urls.length !== (value.match(/url\s*\(/gi) ?? []).length) continue;
    if (urls.some(m => !SAFE_URL.test(m[2] ?? ""))) continue;
    // `fixed` cobriria o painel (e o site) inteiro.
    if (property === "position" && /fixed/i.test(value)) continue;
    if (property === "animation" || property === "animation-name")
      value = value.replace(/[A-Za-z_][\w-]*/g, name =>
        animations.has(name) ? prefix + name : name
      );
    out.push([property, value]);
  }
  return out;
}

/** Um seletor preso a `scope`, com as classes prefixadas; `null` quando não dá para garantir. */
function scopeSelector(
  selector: string,
  scope: string,
  prefix: string
): string | null {
  const s = selector.trim().replace(/\s+/g, " ");
  if (!s || !SELECTOR.test(s) || /^[>+~]/.test(s)) return null;
  const tagged = s.replace(TAG_SELECTOR, (whole, kept: string, tag: string) =>
    kept ? whole : `.tag-${tag}`
  );
  const named = tagged.replace(
    /("[^"]*"|'[^']*')|\.(-?[A-Za-z_][\w-]*)/g,
    (whole, quoted: string, name: string) =>
      quoted ? whole : `.${prefix}${name}`
  );
  // `:root`, `html` e `body` são a própria seção.
  const rest = named.replace(/^(?::root|html|body)(?![\w-])/, "").trim();
  if (rest === named) return `${scope} ${named}`;
  if (/^[+~]/.test(rest)) return null;
  return rest ? `${scope} ${rest}` : scope;
}

interface Rule {
  body: string;
  head: string;
}

function rulesOf(css: string): Rule[] {
  const out: Rule[] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) break;
    // Instruções soltas antes da regra (`@import …;`) ficam de fora.
    const head = css.slice(i, open).split(";").at(-1)?.trim() ?? "";
    let depth = 1;
    let j = open + 1;
    for (; j < css.length && depth; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
    }
    if (depth) break; // regra cortada no meio: descarta
    out.push({ body: css.slice(open + 1, j - 1), head });
    i = j;
  }
  return out;
}

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?(\*\/|$)/g, "");

/** Nomes das animações (`@keyframes`) definidas num CSS. */
export const animationNames = (css: string): string[] =>
  [...stripComments(css).matchAll(/@keyframes\s+([A-Za-z_][\w-]*)/g)].map(
    m => m[1] as string
  );

/**
 * CSS da IA remontado: só vale dentro de `scope`. `known`: animações definidas em outro CSS da página. `prefix`: o das
 * classes (o código para baixar sai sem).
 */
export function safeCss(
  css: string,
  scope: string,
  known: string[] = [],
  prefix = AI_PREFIX
) {
  const declarations = (text: string) =>
    safeDeclarations(text, animations, prefix)
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
  const source = stripComments(css.slice(0, AI_CSS_MAX));
  const animations = new Set([...known, ...animationNames(source)]);
  const build = (text: string, level: number): string =>
    rulesOf(text)
      .map(({ body, head }) => {
        if (/^@(media|supports|container)\b/i.test(head)) {
          if (level > 2 || !/^@[\w\s():,.<>=%/-]+$/.test(head)) return "";
          const inner = build(body, level + 1);
          return inner && `${head}{${inner}}`;
        }
        const frames = /^@keyframes\s+([A-Za-z_][\w-]*)$/i.exec(head)?.[1];
        if (frames) {
          const steps = rulesOf(body)
            .filter(r =>
              /^(from|to|[\d.]+%)(\s*,\s*(from|to|[\d.]+%))*$/.test(r.head)
            )
            .map(r => `${r.head}{${declarations(r.body)}}`)
            .join("");
          return `@keyframes ${prefix}${frames}{${steps}}`;
        }
        if (head.startsWith("@") || body.includes("{")) return "";
        const selectors = (splitTop(head, ",") ?? [])
          .map(s => scopeSelector(s, scope, prefix))
          .filter(Boolean);
        const content = declarations(body);
        return selectors.length && content
          ? `${selectors.join(",")}{${content}}`
          : "";
      })
      .join("");
  return build(source, 0);
}
