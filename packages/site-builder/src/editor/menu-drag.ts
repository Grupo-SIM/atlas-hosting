/** Item da lista de links (texto e endereço), como o editor do menu o mostra. */
export interface MenuLink {
  label: string;
  url: string;
}

/** Como ler e gravar os subitens de um item (só o menu do site tem submenu). */
export interface MenuSubs<T> {
  /** Subitem que vira item principal. */
  from: (link: MenuLink) => T;
  /** Subitens do item; `null` = automáticos (o item "Categorias" mostra as categorias do site). */
  get: (item: T) => MenuLink[] | null;
  set: (item: T, kids: MenuLink[]) => T;
}

/** O que está sendo arrastado: o item `i` do menu ou, com `k`, o subitem `k` dele. */
export interface MenuSpot {
  i: number;
  k?: number;
}

/**
 * Onde soltar: antes/depois do item `i` (ou do subitem `k` dele) ou dentro do item `i`, no fim do submenu (vira
 * subitem dele, como arrastar para a direita no menu do WordPress).
 */
export type MenuDrop =
  | { at: "after" | "before"; i: number; k?: number }
  | { at: "inside"; i: number };

interface Node<T> {
  changed: boolean;
  it: T;
  kids: MenuLink[] | null;
}

/**
 * O menu depois de soltar `from` em `drop`; `null` quando não muda nada ou não pode (um nível só: item com subitens não
 * vira subitem; o item automático "Categorias" não recebe nem vira subitem). Sem `subs`, só muda a ordem dos itens.
 */
export function applyMenuDrop<T>(
  items: T[],
  view: (item: T) => MenuLink,
  subs: MenuSubs<T> | undefined,
  from: MenuSpot,
  drop: MenuDrop
): T[] | null {
  const intoSub = drop.at === "inside" || drop.k !== undefined;
  if (intoSub && !subs) return null;
  const nodes: Node<T>[] = items.map(it => ({
    changed: false,
    it,
    kids: subs ? subs.get(it) : null,
  }));
  const target = nodes[drop.i];
  const source = nodes[from.i];
  if (!(target && source)) return null;
  const targetKid =
    drop.at !== "inside" && drop.k !== undefined
      ? target.kids?.[drop.k]
      : undefined;
  if (drop.at !== "inside" && drop.k !== undefined && !targetKid) return null;
  if (intoSub && target.kids === null) return null;

  // Tira o arrastado do lugar dele.
  let link: MenuLink;
  let moved: Node<T> | null = null;
  if (from.k === undefined) {
    if (source === target && targetKid === undefined) return null;
    // Item com subitens (ou automático) não entra num submenu: um nível só.
    if (intoSub && (source.kids === null || source.kids.length > 0))
      return null;
    if (intoSub && source === target) return null;
    link = view(source.it);
    moved = source;
    nodes.splice(nodes.indexOf(source), 1);
  } else {
    const kid = source.kids?.[from.k];
    if (!(kid && source.kids)) return null;
    if (kid === targetKid) return null;
    link = kid;
    source.kids = source.kids.filter(x => x !== kid);
    source.changed = true;
  }

  // Põe no lugar novo.
  if (drop.at === "inside") {
    target.kids = [...(target.kids ?? []), link];
    target.changed = true;
  } else if (targetKid !== undefined && target.kids) {
    const at = target.kids.indexOf(targetKid) + (drop.at === "after" ? 1 : 0);
    target.kids = [...target.kids.slice(0, at), link, ...target.kids.slice(at)];
    target.changed = true;
  } else {
    const node: Node<T> = moved ?? {
      changed: false,
      it: (subs as MenuSubs<T>).from(link),
      kids: [],
    };
    const at = nodes.indexOf(target) + (drop.at === "after" ? 1 : 0);
    nodes.splice(at, 0, node);
  }

  const next = nodes.map(n =>
    n.changed && subs && n.kids ? subs.set(n.it, n.kids) : n.it
  );
  // Solto no mesmo lugar de onde saiu: nada muda.
  if (
    JSON.stringify(next.map(n => [view(n), subs?.get(n) ?? null])) ===
    JSON.stringify(items.map(n => [view(n), subs?.get(n) ?? null]))
  )
    return null;
  return next;
}

/**
 * Onde o ponteiro está dentro de uma caixa do editor do menu: na faixa de cima, antes; na de baixo, depois; no meio de
 * um item principal (que aceita subitens), dentro dele. Subitem só tem antes/depois (metade de cima / de baixo).
 */
export function dropZone(
  rect: { height: number; top: number },
  y: number,
  kind: "item" | "sub",
  canNest: boolean
): "after" | "before" | "inside" {
  const rel = y - rect.top;
  if (kind === "sub" || !canNest)
    return rel < rect.height / 2 ? "before" : "after";
  const edge = Math.min(36, rect.height * 0.25);
  if (rel < edge) return "before";
  if (rel > rect.height - edge) return "after";
  return "inside";
}
