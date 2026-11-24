import type { FieldMatch } from "./Inspector.js";

/** O que o Delete apaga: o bloco inteiro, um item de uma lista do bloco, ou só o elemento selecionado (oculto). */
export type DeleteTarget =
  | { kind: "block" }
  | { index: number; key: string; kind: "listItem" }
  | { kind: "hide"; path: string };

/**
 * Decide o que excluir. Sem elemento selecionado, é o bloco. Com um elemento selecionado, só ele: se ele é um item
 * inteiro de uma lista do bloco (um link do menu, um ícone de rede social, um card), o item sai da lista — assim os
 * outros itens não mudam de lugar; qualquer outro elemento (título, texto, imagem, botão) fica oculto, só ele.
 *
 * "Item inteiro" = o elemento é um dos irmãos que o bloco repete: tantos irmãos quantos itens na lista, e ele na
 * mesma posição do item que o clique achou. Um trecho de dentro do item (o título de um card) não conta: some só ele.
 */
export function deleteTargetFor(input: {
  elPath: string;
  /** Campos que o clique achou para o elemento (`matchItem`). */
  matches: FieldMatch[];
  /** Tamanho atual de uma lista do bloco. */
  listLength: (key: string) => number;
  /** Quantos irmãos o elemento tem (contando ele) e em que posição ele está (a partir de 0). */
  siblings: number;
  position: number;
}): DeleteTarget {
  const { elPath, listLength, matches, position, siblings } = input;
  if (!elPath) return { kind: "block" };
  const items = new Map<string, { index: number; key: string }>();
  for (const m of matches)
    if (m.kind === "item")
      items.set(`${m.field.key}#${m.index}`, {
        index: m.index,
        key: m.field.key,
      });
  if (items.size === 1) {
    const [item] = items.values();
    if (
      item &&
      listLength(item.key) === siblings &&
      siblings > 0 &&
      item.index === position
    )
      return { index: item.index, key: item.key, kind: "listItem" };
  }
  return { kind: "hide", path: elPath };
}

/**
 * Copia itens de listas do bloco: cada cópia entra logo depois do original. Devolve o `props` a gravar (só as
 * listas que mudaram). `stored` dá a lista atual (props ou o padrão do bloco).
 */
export function duplicateItemsPatch(
  stored: (key: string) => unknown,
  items: { index: number; key: string }[]
): Record<string, unknown[]> {
  const byKey = new Map<string, number[]>();
  for (const { index, key } of items) {
    const list = byKey.get(key) ?? [];
    if (!list.includes(index)) list.push(index);
    byKey.set(key, list);
  }
  const patch: Record<string, unknown[]> = {};
  for (const [key, indexes] of byKey) {
    const current = stored(key);
    if (!Array.isArray(current)) continue;
    const next = [...current];
    // Do fim para o começo: inserir uma cópia não muda a posição dos que ainda faltam.
    for (const i of [...indexes].sort((a, b) => b - a)) {
      if (i < 0 || i >= next.length) continue;
      next.splice(i + 1, 0, structuredClone(next[i]));
    }
    if (next.length !== current.length) patch[key] = next;
  }
  return patch;
}
