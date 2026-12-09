/**
 * Várias pessoas editando o mesmo site ao mesmo tempo (o modo Dev dos templates, com cada uma no próprio navegador).
 * O editor manda o site inteiro ao salvar: sem juntar, quem salva por último apaga o que os outros fizeram, e na
 * próxima edição dos outros a alteração dele é que some — o "volta para o estado de antes".
 *
 * Aqui é a junção de 3 vias: `base` (o último estado que este editor sabe que está no servidor), `mine` (o editor
 * agora) e `theirs` (o servidor agora, com o que os outros salvaram). Vale o que cada lado mudou em relação à base:
 * - objetos (tema, props, estilos de um bloco…) juntam chave por chave;
 * - listas com `id` (blocos, páginas, posts, categorias) juntam item por item: o que um lado criou entra, o que um
 *   lado excluiu sai, e a ordem nova de um lado vale;
 * - o resto (um texto, uma lista sem `id` como o menu) é um valor só: se os dois mudaram, vale o deste editor.
 * Item que um lado excluiu e o outro alterou fica (não se perde trabalho); se o mesmo item acabar em dois lugares
 * (um lado o moveu, o outro o alterou), fica só o que não foi ressuscitado.
 */

import type { Site } from "./index.js";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Igualdade de conteúdo, como no JSON: a ordem das chaves e as chaves com `undefined` não contam. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameValue(a[i], b[i])) return false;
    return true;
  }
  if (!(isObj(a) && isObj(b))) return false;
  let n = 0;
  for (const k of Object.keys(a)) {
    if (a[k] === undefined) continue;
    n++;
    if (!sameValue(a[k], b[k])) return false;
  }
  for (const k of Object.keys(b)) if (b[k] !== undefined) n--;
  return n === 0;
}

const idOf = (v: unknown): string | null =>
  isObj(v) && typeof v.id === "string" ? v.id : null;

/** Ids da lista, na ordem, se todo item tem um `id` diferente (lista de blocos, páginas, posts…); senão `null`. */
function idsOf(list: unknown[]): string[] | null {
  const seen = new Set<string>();
  for (const v of list) {
    const id = idOf(v);
    if (id === null || seen.has(id)) return null;
    seen.add(id);
  }
  return [...seen];
}

const byId = (list: unknown[]) =>
  new Map(list.map(v => [idOf(v) as string, v]));

/**
 * `other` com as partes iguais às de `base` trocadas pelas de `base` (mesmo objeto). O site que vem do servidor é JSON
 * novo: sem isso, cada comparação com o estado do editor desceria o site inteiro.
 */
export function shareWith<T>(base: unknown, other: T): T {
  if (base === other) return other;
  if (Array.isArray(base) && Array.isArray(other)) {
    const ids = idsOf(base) && idsOf(other) ? byId(base) : null;
    let same = base.length === other.length;
    const out = other.map((v, i) => {
      const b = ids ? ids.get(idOf(v) as string) : base[i];
      const s = b === undefined ? v : shareWith(b, v);
      if (s !== base[i]) same = false;
      return s;
    });
    return (same ? base : out) as T;
  }
  if (isObj(base) && isObj(other)) {
    const out: Obj = {};
    let same = true;
    let n = 0;
    for (const k of Object.keys(other)) {
      if (other[k] === undefined) continue;
      n++;
      const s = shareWith(base[k], other[k]);
      out[k] = s;
      if (s !== base[k]) same = false;
    }
    if (same) for (const k of Object.keys(base)) if (base[k] !== undefined) n--;
    return (same && n === 0 ? base : out) as T;
  }
  return other;
}

/** Itens que ficaram por terem sido alterados de um lado e excluídos do outro. */
type Revived = Set<unknown>;

function merge(
  base: unknown,
  mine: unknown,
  theirs: unknown,
  revived: Revived
): unknown {
  if (mine === theirs) return theirs;
  // Só os outros mudaram (ou ninguém): vale o do servidor.
  if (sameValue(base, mine)) return theirs;
  // Só este editor mudou.
  if (sameValue(base, theirs)) return mine;
  // Os dois chegaram ao mesmo.
  if (sameValue(mine, theirs)) return theirs;
  if (isObj(mine) && isObj(theirs))
    return mergeObj(isObj(base) ? base : {}, mine, theirs, revived);
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const b = Array.isArray(base) ? base : [];
    if (idsOf(b) && idsOf(mine) && idsOf(theirs))
      return mergeList(b, mine, theirs, revived);
  }
  return mine;
}

function mergeObj(base: Obj, mine: Obj, theirs: Obj, revived: Revived): Obj {
  const out: Obj = {};
  let allMine = true;
  let allTheirs = true;
  const keys = new Set([
    ...Object.keys(mine),
    ...Object.keys(theirs),
    ...Object.keys(base),
  ]);
  for (const k of keys) {
    const v = merge(base[k], mine[k], theirs[k], revived);
    if (v !== mine[k]) allMine = false;
    if (v !== theirs[k]) allTheirs = false;
    if (v !== undefined) out[k] = v;
  }
  return allTheirs ? theirs : allMine ? mine : out;
}

function mergeList(
  base: unknown[],
  mine: unknown[],
  theirs: unknown[],
  revived: Revived
): unknown[] {
  const B = byId(base);
  const M = byId(mine);
  const T = byId(theirs);
  const keep = new Map<string, unknown>();
  for (const id of new Set([...M.keys(), ...T.keys()])) {
    const b = B.get(id);
    const m = M.get(id);
    const t = T.get(id);
    if (m !== undefined && t !== undefined) {
      keep.set(id, merge(b, m, t, revived));
      continue;
    }
    const one = m ?? t;
    // Criado agora por um lado: entra.
    if (b === undefined) keep.set(id, one);
    // Excluído por um lado e alterado pelo outro: fica.
    else if (!sameValue(b, one)) {
      keep.set(id, one);
      revived.add(one);
    }
    // Excluído por um lado e intocado pelo outro: sai.
  }

  // Ordem: a de quem reordenou (se só os outros reordenaram, a deles; senão a deste editor), com os itens novos do
  // outro lado entrando logo depois do item que vinha antes deles lá.
  const baseIds = idsOf(base) ?? [];
  const moved = (ids: string[], S: Map<string, unknown>) => {
    const a = ids.filter(id => B.has(id));
    const b = baseIds.filter(id => S.has(id));
    return a.some((id, i) => id !== b[i]);
  };
  const mineIds = idsOf(mine) ?? [];
  const theirIds = idsOf(theirs) ?? [];
  const theirsFirst = moved(theirIds, T) && !moved(mineIds, M);
  const primary = theirsFirst ? theirIds : mineIds;
  const secondary = theirsFirst ? mineIds : theirIds;
  const order = primary.filter(id => keep.has(id));
  const placed = new Set(order);
  let prev: string | null = null;
  for (const id of secondary) {
    if (keep.has(id) && !placed.has(id)) {
      order.splice(prev === null ? 0 : order.indexOf(prev) + 1, 0, id);
      placed.add(id);
    }
    if (placed.has(id)) prev = id;
  }

  const out = order.map(id => keep.get(id));
  const sameAs = (list: unknown[]) =>
    list.length === out.length && out.every((v, i) => v === list[i]);
  return sameAs(theirs) ? theirs : sameAs(mine) ? mine : out;
}

/**
 * Tira os itens ressuscitados cujo `id` existe em outro lugar (o outro lado o moveu): fica o que foi movido. Dentro
 * de um ressuscitado que fica, sai também o que já existe fora dele.
 */
function dropRevivedTwins<T>(root: T, revived: Revived): T {
  if (!revived.size) return root;
  const strong = new Set<string>();
  const gather = (v: unknown) => {
    if (Array.isArray(v)) {
      const ids = idsOf(v);
      for (const x of v) {
        if (revived.has(x)) continue;
        if (ids) strong.add(idOf(x) as string);
        gather(x);
      }
    } else if (isObj(v)) for (const k of Object.keys(v)) gather(v[k]);
  };
  gather(root);

  const clean = (v: unknown, inside: boolean): unknown => {
    if (Array.isArray(v)) {
      const ids = idsOf(v);
      let changed = false;
      const out: unknown[] = [];
      for (const x of v) {
        const weak = inside || revived.has(x);
        if (ids && weak) {
          const id = idOf(x) as string;
          if (strong.has(id)) {
            changed = true;
            continue;
          }
          strong.add(id);
        }
        const c = clean(x, weak);
        if (c !== x) changed = true;
        out.push(c);
      }
      return changed ? out : v;
    }
    if (isObj(v)) {
      let changed = false;
      const out: Obj = {};
      for (const k of Object.keys(v)) {
        const c = clean(v[k], inside);
        if (c !== v[k]) changed = true;
        out[k] = c;
      }
      return changed ? out : v;
    }
    return v;
  };
  return clean(root, false) as T;
}

/**
 * Junta o que este editor fez desde `base` (`mine`) com o que está no servidor agora (`theirs`). `theirs` deve vir de
 * `shareWith(base, …)` para a junção ser rápida (funciona sem, só mais devagar).
 */
export function mergeSites(base: Site, mine: Site, theirs: Site): Site {
  const revived: Revived = new Set();
  const out = merge(base, mine, theirs, revived) as Site;
  return dropRevivedTwins(out, revived);
}

/** Um passo do caminho até um valor do site: chave de objeto, item de lista com `id`, ou a lista de ids (`IDS`). */
export type MergePath = (string | { id: string })[];
const IDS = "\u0000ids";

/**
 * Onde `b` difere de `a`: o caminho de cada valor mudado (até `max`). Em listas com `id`, a lista de ids (quem entrou,
 * saiu ou mudou de lugar) conta como um caminho, e cada item que está nas duas é comparado por dentro.
 */
export function changedPaths(a: unknown, b: unknown, max = 200): MergePath[] {
  const out: MergePath[] = [];
  const walk = (x: unknown, y: unknown, path: MergePath) => {
    if (out.length >= max || sameValue(x, y)) return;
    if (isObj(x) && isObj(y)) {
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)]))
        walk(x[k], y[k], [...path, k]);
      return;
    }
    const ix = Array.isArray(x) ? idsOf(x) : null;
    const iy = Array.isArray(y) ? idsOf(y) : null;
    if (ix && iy) {
      if (ix.join("\n") !== iy.join("\n")) out.push([...path, IDS]);
      const X = byId(x as unknown[]);
      const Y = byId(y as unknown[]);
      for (const id of ix)
        if (Y.has(id)) walk(X.get(id), Y.get(id), [...path, { id }]);
      return;
    }
    out.push(path);
  };
  walk(a, b, []);
  return out;
}

/** O valor de `root` no caminho (`undefined` se o caminho não existe lá). */
export function valueAtPath(root: unknown, path: MergePath): unknown {
  let v = root;
  for (const step of path) {
    if (typeof step === "string") {
      if (step === IDS)
        return Array.isArray(v) ? (idsOf(v) ?? undefined) : undefined;
      v = isObj(v) ? v[step] : undefined;
    } else v = Array.isArray(v) ? v.find(x => idOf(x) === step.id) : undefined;
    if (v === undefined) return undefined;
  }
  return v;
}

/**
 * `next` foi feito em cima de `before` (o site de antes de uma junção), não de `after`? Vê só os caminhos que a junção
 * mudou: algum igual ao de antes e nenhum igual ao de depois. Pega a edição que demorou (uma imagem que terminou de
 * subir, um modal aberto antes) e traria de volta o que a outra pessoa tinha mudado.
 */
export function madeBefore(
  next: Site,
  before: Site,
  after: Site,
  paths: MergePath[]
): boolean {
  let old = 0;
  for (const path of paths) {
    const b = valueAtPath(before, path);
    const a = valueAtPath(after, path);
    if (sameValue(a, b)) continue;
    const n = valueAtPath(next, path);
    if (sameValue(n, a)) return false;
    if (sameValue(n, b)) old++;
  }
  return old > 0;
}
