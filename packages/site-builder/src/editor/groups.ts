import { ELEMENT_PATH } from "../model/style.js";

/**
 * Grupos de elementos dentro de um bloco (`block.groups`): itens que se movem juntos, como no Figma. Cada grupo é
 * uma lista de caminhos de elemento (ver `ELEMENT_PATH`). Só o editor usa: no site publicado cada item já tem o
 * próprio deslocamento gravado.
 */

export const GROUP_MAX = 50;

/** `a` contém `b` (ou é o próprio `b`)? Caminhos são índices separados por ponto: "2.1" contém "2.1.3". */
export const pathContains = (a: string, b: string): boolean =>
  a === b || b.startsWith(`${a}.`);

/**
 * Membros que se movem: sem repetidos e sem quem está dentro de outro membro (mover o pai já leva o filho; mover os
 * dois deslocaria o filho em dobro). Só caminhos válidos.
 */
export function normalizeMembers(paths: string[]): string[] {
  const valid = [...new Set(paths)].filter(p => ELEMENT_PATH.test(p));
  return valid.filter(p => !valid.some(q => q !== p && pathContains(q, p)));
}

/** Grupos válidos: membros normalizados, ao menos dois por grupo e cada item em um grupo só. */
export function cleanGroups(raw: unknown): string[][] {
  if (!Array.isArray(raw)) return [];
  const taken: string[] = [];
  const out: string[][] = [];
  for (const g of raw.slice(0, GROUP_MAX)) {
    if (!Array.isArray(g)) continue;
    const members = normalizeMembers(
      g.filter((p): p is string => typeof p === "string")
    ).filter(p => !taken.some(t => pathContains(t, p) || pathContains(p, t)));
    if (members.length < 2) continue;
    taken.push(...members);
    out.push(members);
  }
  return out;
}

/** Grupo do item clicado: o que tem um membro igual ao caminho ou que o contém. */
export function groupAt(
  groups: string[][] | undefined,
  path: string
): string[] | undefined {
  if (!path) return undefined;
  return groups?.find(g => g.some(m => pathContains(m, path)));
}

/**
 * Grupo de que o item é membro — o próprio item, não algo de dentro dele. É o que o clique e o arrasto no canvas
 * usam: o título, o ícone ou o botão de dentro de um cartão agrupado continuam itens independentes (agarrar um deles
 * leva só ele); o grupo vem junto só quando se agarra o membro (o fundo do cartão).
 */
export function groupOfMember(
  groups: string[][] | undefined,
  path: string
): string[] | undefined {
  if (!path) return undefined;
  return groups?.find(g => g.includes(path));
}

/** O membro do grupo que contém o caminho clicado. */
export const memberAt = (members: string[], path: string): string | undefined =>
  members.find(m => pathContains(m, path));

/**
 * Agrupa os itens: um item que já estava em outro grupo sai de lá, e o grupo antigo que ficou com menos de dois
 * itens deixa de existir.
 */
export function makeGroup(
  groups: string[][] | undefined,
  paths: string[]
): string[][] {
  const members = normalizeMembers(paths);
  if (members.length < 2) return cleanGroups(groups);
  const touches = (p: string) =>
    members.some(m => pathContains(m, p) || pathContains(p, m));
  const rest = (groups ?? []).map(g => g.filter(p => !touches(p)));
  return cleanGroups([...rest, members]);
}

/** Desfaz o grupo do item (os itens continuam onde estão, só passam a se mover sozinhos). */
export function ungroupAt(
  groups: string[][] | undefined,
  path: string
): string[][] {
  const g = groupAt(groups, path);
  return cleanGroups((groups ?? []).filter(x => x !== g));
}

/** Shift + clique: põe o item na seleção ou tira dela. Nunca deixa a seleção vazia. */
export function toggleMember(current: string[], path: string): string[] {
  if (current.includes(path))
    return current.length > 1 ? current.filter(p => p !== path) : current;
  // Clicar num item de dentro de um selecionado, ou no pai dele, troca um pelo outro.
  return normalizeMembers([
    ...current.filter(p => !(pathContains(p, path) || pathContains(path, p))),
    path,
  ]);
}

export interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/** Caixa que envolve todos os itens. */
export function unionBox(rects: Box[]): Box | null {
  if (!rects.length) return null;
  return {
    bottom: Math.max(...rects.map(r => r.bottom)),
    left: Math.min(...rects.map(r => r.left)),
    right: Math.max(...rects.map(r => r.right)),
    top: Math.min(...rects.map(r => r.top)),
  };
}

/**
 * Alinhar em relação à seção (o bloco), ao espaço em volta do item (a coluna, o cartão) ou, em `auto` (o padrão do
 * painel), à caixa que se vê em volta dele (o cartão com fundo, borda ou sombra) e, sem nenhuma, à seção.
 */
export type AlignScope = "auto" | "item" | "section";

export type AlignTo = "bottom" | "center" | "left" | "middle" | "right" | "top";

/** Quanto deslocar (em px de tela) para o conjunto `box` encostar no lado ou no centro de `area`. */
export function alignDelta(
  box: Box,
  area: Box,
  to: AlignTo
): { dx: number; dy: number } {
  const mid = (a: number, b: number) => (a + b) / 2;
  switch (to) {
    case "left":
      return { dx: area.left - box.left, dy: 0 };
    case "right":
      return { dx: area.right - box.right, dy: 0 };
    case "center":
      return {
        dx: mid(area.left, area.right) - mid(box.left, box.right),
        dy: 0,
      };
    case "top":
      return { dx: 0, dy: area.top - box.top };
    case "bottom":
      return { dx: 0, dy: area.bottom - box.bottom };
    default:
      return {
        dx: 0,
        dy: mid(area.top, area.bottom) - mid(box.top, box.bottom),
      };
  }
}
