/** Cores do código no botão "Código": só o suficiente para ler HTML, CSS, JS, PHP e Python, sem biblioteca. */
export type TokenKind =
  | "attr"
  | "comment"
  | "keyword"
  | "number"
  | "string"
  | "tag";
export interface Token {
  kind?: TokenKind;
  text: string;
}

const TAG = String.raw`(?<tag><\/?[A-Za-z][\w.:-]*|<\?(?:php|=)?|\?>|\/?>)`;
const ATTR = String.raw`(?<attr>[\w:@.[\]()*#-]+(?==["'{]))`;
const HTML_COMMENT = String.raw`<!--[\s\S]*?-->`;
const BLOCK_COMMENT = String.raw`\/\*[\s\S]*?\*\/`;
const QUOTED = String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'`;
const NUMBER = String.raw`(?<number>\b\d+(?:\.\d+)?\b)`;
const JS_WORDS = String.raw`(?<keyword>\b(?:import|from|export|default|const|let|var|function|return|if|else|for|of|in|new|class|extends|async|await|true|false|null|undefined|require|foreach|as|echo)\b)`;
const PY_WORDS = String.raw`(?<keyword>\b(?:import|from|def|return|if|elif|else|for|in|class|as|with|not|and|or|True|False|None)\b)`;

const RULES = {
  css: new RegExp(
    String.raw`(?<comment>${BLOCK_COMMENT})|(?<string>${QUOTED})|(?<keyword>@[\w-]+)|(?<attr>(?<=[{;]\s*)[\w-]+(?=\s*:))|(?<tag>[^\s{};@/"'][^{};"']*(?=\s*\{))|(?<number>#[\da-fA-F]{3,8}\b|-?\b\d*\.?\d+(?:%|[a-z]+\b)?)`,
    "g"
  ),
  json: new RegExp(
    String.raw`(?<attr>"(?:[^"\\\n]|\\.)*"(?=\s*:))|(?<string>${QUOTED})|(?<keyword>\b(?:true|false|null)\b)|${NUMBER}`,
    "g"
  ),
  // Em texto corrido, apóstrofo não abre string: só vale o que vem depois de "=".
  markup: new RegExp(
    String.raw`(?<comment>${HTML_COMMENT}|${BLOCK_COMMENT})|(?<string>(?<==)(?:"[^"]*"|'[^']*'))|${TAG}|${ATTR}`,
    "g"
  ),
  python: new RegExp(
    String.raw`(?<comment>#[^\n]*)|(?<string>${QUOTED})|${PY_WORDS}|${NUMBER}`,
    "g"
  ),
  script: new RegExp(
    String.raw`(?<comment>${HTML_COMMENT}|${BLOCK_COMMENT}|(?<![:\w"'/])\/\/[^\n]*)|(?<string>(?:"(?:[^"\\\n]|\\.)*"|(?<![\p{L}])'(?:[^'\\\n]|\\.)*'))|${TAG}|${ATTR}|${JS_WORDS}`,
    "gu"
  ),
};

const RULE_OF: Record<string, keyof typeof RULES> = {
  astro: "markup",
  css: "css",
  html: "markup",
  js: "script",
  json: "json",
  jsx: "script",
  mjs: "script",
  php: "markup",
  py: "python",
  svelte: "markup",
  ts: "script",
  tsx: "script",
  vue: "markup",
};

/** Divide o arquivo em pedaços com e sem cor. Juntos, eles são sempre o texto original. */
export function highlight(path: string, content: string): Token[] {
  const rule = RULE_OF[path.split(".").pop()?.toLowerCase() ?? ""];
  if (!rule) return [{ text: content }];
  const tokens: Token[] = [];
  let at = 0;
  for (const match of content.matchAll(RULES[rule])) {
    if (match.index > at) tokens.push({ text: content.slice(at, match.index) });
    const kind = Object.entries(match.groups ?? {}).find(
      ([, value]) => value !== undefined
    )?.[0] as TokenKind | undefined;
    tokens.push({ kind, text: match[0] });
    at = match.index + match[0].length;
  }
  if (at < content.length) tokens.push({ text: content.slice(at) });
  return tokens;
}
