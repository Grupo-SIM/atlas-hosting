import type { Site } from "../model/index.js";

/**
 * Ordem das listas do painel Páginas, arrastando. Categorias: a própria ordem de `site.categories` (é a que o site
 * usa nas listas de categorias). Páginas: a lista mistura as páginas e o que o menu abre que não é página (as abas de
 * categoria), então a ordem de tudo junto fica em `theme.pagesOrder` (JSON com as chaves `p:<id da página>` e
 * `m:<endereço do item do menu>`), e as páginas também passam a ficar nessa ordem em `site.pages`.
 */

/** Item `from` levado para a posição `to` (as outras andam uma casa). */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item as T);
  return next;
}

const ORDER_KEY = "pagesOrder";

/** Chaves guardadas na ordem em que a pessoa deixou (vazio = a ordem de sempre). */
export function readPagesOrder(theme: Record<string, string>): string[] {
  try {
    const raw = JSON.parse(theme[ORDER_KEY] ?? "[]");
    return Array.isArray(raw)
      ? raw.filter((k): k is string => typeof k === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Itens na ordem guardada; os que ainda não têm lugar nela (página ou aba nova) vão para o fim, na ordem de sempre.
 */
export function orderEntries<T extends { key: string }>(
  entries: T[],
  saved: string[]
): T[] {
  const at = new Map(saved.map((k, i) => [k, i]));
  const known = entries
    .filter(e => at.has(e.key))
    .sort((a, b) => (at.get(a.key) ?? 0) - (at.get(b.key) ?? 0));
  return [...known, ...entries.filter(e => !at.has(e.key))];
}

/** Grava a nova ordem da lista de Páginas (as chaves, na ordem da tela) e põe as páginas do site nessa ordem. */
export function setPagesOrder(site: Site, keys: string[]): Site {
  const pos = new Map(keys.map((k, i) => [k, i]));
  const rank = (id: string) => pos.get(`p:${id}`) ?? Number.MAX_SAFE_INTEGER;
  // Ordenação estável: página sem lugar na lista fica onde estava em relação às outras.
  const pages = site.pages
    .map((p, i) => ({ i, p }))
    .sort((a, b) => rank(a.p.id) - rank(b.p.id) || a.i - b.i)
    .map(x => x.p);
  return {
    ...site,
    pages,
    theme: { ...site.theme, [ORDER_KEY]: JSON.stringify(keys) },
  };
}
