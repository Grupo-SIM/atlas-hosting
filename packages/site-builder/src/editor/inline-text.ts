import { postLead, withPostLead } from "../blocks/post-lead.js";
import type { FieldDef } from "../blocks/types.js";
import type { Post, Site } from "../model/index.js";
import { type FocusHint, matchItem } from "./Inspector.js";
import { resolveSiteItem } from "./site-items.js";

const norm = (v: unknown) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Texto com as quebras de linha (parágrafos colados, Enter): cada linha com os espaços juntados, no máximo uma linha
 * em branco entre parágrafos.
 */
export const textLines = (v: unknown) =>
  String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(l => l.replace(/[\s\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const isText = (f: FieldDef) => f.kind === "text" || f.kind === "textarea";

/**
 * Letras de um texto com marcação que aparecem na tela (`true`); as marcas não: `**`/`*` (negrito, itálico), `__`,
 * `~~`, `` ` ``, `{{ }}` e `[[ ]]` (destaques), o `[`…`](endereço)` do link, `#` de título e marcador de lista.
 */
function visibleMask(s: string): boolean[] {
  const vis = new Array<boolean>(s.length).fill(true);
  const hide = (from: number, to: number) => {
    for (let k = from; k < to; k++) vis[k] = false;
  };
  for (const m of s.matchAll(/\[([^\]]*)\]\([^)]*\)/g)) {
    const at = m.index ?? 0;
    hide(at, at + 1);
    hide(at + 1 + (m[1] ?? "").length, at + m[0].length);
  }
  for (const m of s.matchAll(/\*|__|~~|`|\{\{|\}\}|\[\[|\]\]/g))
    hide(m.index ?? 0, (m.index ?? 0) + m[0].length);
  for (const m of s.matchAll(/^\s{0,3}#{1,6}\s+|^\s*(?:[-*+]|\d+[.)])\s+/gm))
    hide(m.index ?? 0, (m.index ?? 0) + m[0].length);
  return vis;
}

/** O texto como a tela mostra (sem as marcas, espaços juntados) e de que posição do valor veio cada letra. */
function shownOf(s: string) {
  const vis = visibleMask(s);
  let text = "";
  const at: number[] = [];
  for (let k = 0; k < s.length; k++) {
    if (!vis[k]) continue;
    const ch = s[k] as string;
    if (/\s/.test(ch)) {
      if (!text || text.endsWith(" ")) continue;
      text += " ";
    } else text += ch;
    at.push(k);
  }
  if (text.endsWith(" ")) {
    text = text.slice(0, -1);
    at.pop();
  }
  return { at, text, vis };
}

/** Par de marcas que ficou sem nada dentro depois de apagar o texto dele. */
const EMPTY_MARKS = /\*{6}|\*{4}|_{4}|~{4}|\{\{\}\}|\[\[\]\]|\[\]\([^)]*\)/g;

/**
 * Texto com marcação (**negrito**, [link](url), {{destaque}}…) editado na tela: troca no valor guardado só o trecho
 * que mudou — o que ficou igual antes e depois dele continua no lugar, com as marcas em volta. O que se digita
 * colado num trecho formatado entra nele (como num editor de texto). `null` se o valor não é o que a tela mostra.
 */
export function editKeepingMarks(
  stored: string,
  oldText: string,
  newText: string
): string | null {
  const shown = norm(oldText);
  const typed = norm(newText);
  const { at, text, vis } = shownOf(stored);
  if (!shown || text !== shown) return null;
  let p = 0;
  while (p < shown.length && p < typed.length && shown[p] === typed[p]) p++;
  let s = 0;
  while (
    s < shown.length - p &&
    s < typed.length - p &&
    shown[shown.length - 1 - s] === typed[typed.length - 1 - s]
  )
    s++;
  const end = shown.length - s;
  const insert = typed.slice(p, typed.length - s);
  let from: number;
  let out: string;
  if (end > p) {
    from = at[p] as number;
    const to = (at[end - 1] as number) + 1;
    // As marcas que estavam no trecho trocado ficam (fecham o negrito, o link…); as letras saem.
    let marks = "";
    for (let k = from; k < to; k++) if (!vis[k]) marks += stored[k];
    out = stored.slice(0, from) + insert + marks + stored.slice(to);
  } else {
    from = p > 0 ? (at[p - 1] as number) + 1 : (at[0] ?? 0);
    // Depois de um espaço: pula os outros espaços seguidos (a tela mostra um só).
    if (p > 0 && /\s/.test(stored[from - 1] ?? ""))
      while (from < stored.length && vis[from] && /\s/.test(stored[from] ?? ""))
        from++;
    out = stored.slice(0, from) + insert + stored.slice(from);
  }
  // Marca que ficou vazia (apagou todo o negrito) sai — só perto do trecho editado.
  const lo = Math.max(0, from - 8);
  const hi = Math.min(out.length, from + insert.length + 16);
  out =
    out.slice(0, lo) +
    out.slice(lo, hi).replace(EMPTY_MARKS, "") +
    out.slice(hi);
  return shownOf(out).text === typed ? out : null;
}

/**
 * Trecho em destaque dentro do texto editado (`pieces`: o texto de cada parte formatada, como a palavra verde de um
 * título) que outro campo guarda: se a edição caiu toda dentro dele, devolve o trecho novo para gravar lá também —
 * senão o destaque não acharia mais a palavra e sumiria.
 */
function followPiece(
  piece: string,
  oldText: string,
  newText: string
): string | null {
  const shown = norm(oldText);
  const typed = norm(newText);
  const want = norm(piece);
  const o = shown.indexOf(want);
  if (!want || o < 0 || shown.indexOf(want, o + 1) >= 0) return null;
  let p = 0;
  while (p < shown.length && p < typed.length && shown[p] === typed[p]) p++;
  let s = 0;
  while (
    s < shown.length - p &&
    s < typed.length - p &&
    shown[shown.length - 1 - s] === typed[typed.length - 1 - s]
  )
    s++;
  const end = shown.length - s;
  if (p < o || end > o + want.length) return null;
  const next = norm(
    typed.slice(o, o + want.length + typed.length - shown.length)
  );
  return next && next !== want ? next : null;
}

/**
 * Texto feito de partes que ficam em campos diferentes, lado a lado (o título e, num `<em>`, o destaque): qual parte a
 * pessoa editou e o texto novo dela. `before` é o texto de cada parte na ordem da tela; `after`, o texto dos mesmos
 * nós depois da edição (quando o navegador manteve os nós): se só um mudou, é ele. Senão vale a parte em que tudo fora
 * dela continuou igual — pode sobrar mais de uma (letra digitada bem na divisa), e quem chama fica só com as que têm
 * campo.
 */
export function editedParts(
  before: string[],
  typed: string,
  after?: string[]
): { index: number; text: string }[] {
  const t = norm(typed);
  if (after && after.length === before.length && norm(after.join("")) === t) {
    const changed = before.flatMap((b, i) =>
      norm(b) !== norm(after[i]) ? [i] : []
    );
    const i = changed[0];
    if (changed.length === 1 && i !== undefined && norm(before[i]))
      return [{ index: i, text: norm(after[i]) }];
  }
  const collapse = (v: string) => v.replace(/\s+/g, " ").replace(/^ /, "");
  const o = norm(before.join(""));
  const out: { index: number; text: string }[] = [];
  let acc = "";
  before.forEach((part, index) => {
    acc += part;
    const len = norm(part).length;
    if (!len) return;
    const end = collapse(acc).trimEnd().length;
    // O que vem antes e depois da parte, sem o espaço da divisa (some se a parte ficar vazia).
    const head = o.slice(0, end - len).trimEnd();
    const tail = o.slice(end).trimStart();
    if (
      t.length >= head.length + tail.length &&
      t.startsWith(head) &&
      t.endsWith(tail)
    )
      out.push({
        index,
        text: t.slice(head.length, t.length - tail.length).trim(),
      });
  });
  return out;
}

/** Campo de uma linha (`text`) não guarda quebra de linha; o de várias (`textarea`) guarda como veio. */
const fit = (f: FieldDef, text: string) =>
  f.kind === "textarea" ? text : norm(text);

/**
 * Texto de vários parágrafos (o texto de um post): troca só o parágrafo que está na tela, se ele for texto simples
 * (sem **negrito**, link, título ou quebra de linha, que a tela esconde) e aparecer uma vez só no campo.
 */
function replaceParagraph(
  value: unknown,
  want: string,
  newText: string
): string | null {
  if (typeof value !== "string" || !value.includes("\n")) return null;
  const parts = value.split(/(\n{2,})/);
  const at = parts.flatMap((part, i) =>
    i % 2 === 0 &&
    !part.trim().includes("\n") &&
    (norm(part) === want || shownOf(part).text === want)
      ? [i]
      : []
  );
  if (at.length !== 1) return null;
  const i = at[0] as number;
  const part = parts[i] ?? "";
  const lead = part.slice(0, part.length - part.trimStart().length);
  const trail = part.slice(part.trimEnd().length);
  if (norm(part) === want) parts[i] = `${lead}${newText}${trail}`;
  else {
    // Parágrafo com **negrito** ou link: troca só o que mudou, as marcas ficam.
    if (newText.includes("\n")) return null;
    const kept = editKeepingMarks(part.trim(), want, newText);
    if (kept === null) return null;
    parts[i] = `${lead}${kept}${trail}`;
  }
  return parts.join("");
}

/**
 * Edição do texto direto no canvas: descobre qual campo do bloco guarda o texto que está na tela e devolve
 * o que gravar nele (`props` do bloco) com o texto novo.
 *
 * Só vale quando dá para ter certeza de qual campo é: um só guarda aquele texto — igual, com marcação
 * (**negrito**, [link](url): troca só o trecho editado e as marcas ficam) ou, num texto de vários parágrafos, aquele
 * parágrafo, uma vez só. Texto repetido em vários campos devolve `null` — quem chama manda o usuário para o painel
 * da direita. Um trecho em destaque que outro campo guarda (`pieces`) muda junto.
 */
export function inlineTextPatch(
  fields: FieldDef[],
  props: Record<string, unknown>,
  defaults: Record<string, unknown>,
  hint: FocusHint,
  oldText: string,
  newText: string,
  pieces: string[] = []
): Record<string, unknown> | null {
  const want = norm(oldText);
  if (!want) return null;
  const stored = (key: string) => props[key] ?? defaults[key];
  const shown = textLines(oldText);
  // Valor guardado igual ao da tela: o que a pessoa digita pode substituí-lo sem perder nada. Com quebras de linha, só
  // se a tela mostra as mesmas quebras (o bloco desenha as linhas); senão elas sumiriam ao gravar.
  const same = (v: unknown) =>
    typeof v === "string" &&
    (v.includes("\n")
      ? shown.includes("\n") && textLines(v) === shown
      : norm(v) === want);
  /** O valor novo do campo, se ele guarda o texto da tela (inteiro, um parágrafo dele, ou com marcação). */
  const rewrite = (f: FieldDef, v: unknown): string | null => {
    if (!isText(f)) return null;
    if (same(v)) return fit(f, newText);
    const para = replaceParagraph(v, want, newText);
    if (para !== null) return para;
    if (
      typeof v !== "string" ||
      v.includes("\n") ||
      textLines(newText).includes("\n")
    )
      return null;
    return editKeepingMarks(v, oldText, newText);
  };
  // Trechos em destaque que mudaram junto (a palavra verde do título guardada no campo "destaque").
  const moved = pieces.flatMap(piece => {
    const next = followPiece(piece, oldText, newText);
    return next ? [{ next, piece: norm(piece) }] : [];
  });
  const follow = (
    defs: FieldDef[],
    value: (key: string) => unknown,
    skip: string
  ) => {
    const out: Record<string, string> = {};
    for (const f of defs) {
      if (f.key === skip || !isText(f)) continue;
      const hit = moved.find(m => norm(value(f.key)) === m.piece);
      if (hit) out[f.key] = hit.next;
    }
    return out;
  };
  const hits: Record<string, unknown>[] = [];
  for (const m of matchItem(fields, props, defaults, hint)) {
    if (m.kind === "field") {
      const next = rewrite(m.field, stored(m.field.key));
      if (next !== null)
        hits.push({
          ...follow(fields, stored, m.field.key),
          [m.field.key]: next,
        });
      continue;
    }
    const items = stored(m.field.key);
    if (!Array.isArray(items)) continue;
    const item = items[m.index] as Record<string, unknown> | undefined;
    if (!item) continue;
    const subs = m.field.itemFields ?? [];
    // O campo do item que guarda o texto igual ao da tela vale antes do que só o tem num parágrafo ou com marcação.
    const sub =
      subs.find(f => isText(f) && same(item[f.key])) ??
      subs.find(f => rewrite(f, item[f.key]) !== null);
    const next = sub ? rewrite(sub, item[sub.key]) : null;
    if (!(sub && next !== null)) continue;
    hits.push({
      [m.field.key]: items.map((it, i) =>
        i === m.index
          ? {
              ...(it as object),
              ...follow(subs, key => item[key], sub.key),
              [sub.key]: next,
            }
          : it
      ),
    });
  }
  return hits.length === 1 ? (hits[0] ?? null) : null;
}

/** Onde gravar o texto editado no canvas: no bloco, no post, na categoria, no menu, no título da página, no nome ou nas configurações do site. */
export type InlineTarget =
  | { kind: "block"; patch: Record<string, unknown> }
  | { kind: "category"; id: string; name: string }
  | { kind: "menu"; menu: Site["menu"] }
  | { id: string; kind: "page"; title: string }
  | { kind: "site"; name: string }
  | { kind: "theme"; patch: Record<string, string> }
  | { id: string; kind: "post"; patch: Partial<Post>; what: string };

/**
 * Como `inlineTextPatch`, mas também acha textos que não ficam no bloco: título e resumo dos posts (cards,
 * manchetes, listas), nome de categoria e itens do menu. O bloco tem prioridade; só se ele não tiver nenhum
 * campo com aquele texto é que vale o conteúdo do site (a mesma ordem que o painel da direita usa).
 */
export function inlineTarget(input: {
  currentPost?: Post;
  defaults: Record<string, unknown>;
  fields: FieldDef[];
  hint: FocusHint;
  newText: string;
  oldText: string;
  /** Texto de cada parte formatada do elemento (destaque, negrito): ver `followPiece`. */
  pieces?: string[];
  props: Record<string, unknown>;
  site: Site;
}): InlineTarget | null {
  const { defaults, fields, hint, newText, oldText, props, site } = input;
  // Título e resumo de post, categoria e menu são de uma linha.
  const line = norm(newText);
  const patch = inlineTextPatch(
    fields,
    props,
    defaults,
    hint,
    oldText,
    newText,
    input.pieces
  );
  if (patch) return { kind: "block", patch };
  if (matchItem(fields, props, defaults, hint).length > 0) return null;
  const want = norm(oldText);
  if (!want) return null;
  const item = resolveSiteItem(site, hint, true, input.currentPost);
  if (item.post) {
    if (norm(item.post.title) === want)
      return {
        id: item.post.id,
        kind: "post",
        patch: { title: line },
        what: "Título",
      };
    if (norm(item.post.excerpt) === want)
      return {
        id: item.post.id,
        kind: "post",
        patch: { excerpt: line },
        what: "Resumo",
      };
  }
  // Subtítulo do post aberto que o "Conteúdo do post" mostra antes da foto (fora do bloco do texto): grava no
  // parágrafo dele, no começo do texto do post.
  const lead = input.currentPost ? postLead(input.currentPost) : null;
  if (input.currentPost && lead && shownOf(lead.lead).text === want) {
    const next = line ? editKeepingMarks(lead.lead, oldText, newText) : "";
    const blocks = next === null ? null : withPostLead(input.currentPost, next);
    if (blocks)
      return {
        id: input.currentPost.id,
        kind: "post",
        patch: { blocks },
        what: "Subtítulo",
      };
  }
  if (item.category && norm(item.category.name) === want)
    return { id: item.category.id, kind: "category", name: line };
  // Item do menu: só quando o nome é de um item só (nomes repetidos deixam a dúvida de qual é).
  const hits = site.menu.flatMap((m, i): { i: number; j?: number }[] => [
    ...(norm(m.label) === want ? [{ i }] : []),
    ...(m.children ?? []).flatMap((c, j) =>
      norm(c.label) === want ? [{ i, j }] : []
    ),
  ]);
  const hit = hits.length === 1 ? hits[0] : undefined;
  if (hit)
    return {
      kind: "menu",
      menu: site.menu.map((m, i) => {
        if (i !== hit.i) return m;
        if (hit.j === undefined) return { ...m, label: line };
        return {
          ...m,
          children: (m.children ?? []).map((c, j) =>
            j === hit.j ? { ...c, label: line } : c
          ),
        };
      }),
    };
  return null;
}
