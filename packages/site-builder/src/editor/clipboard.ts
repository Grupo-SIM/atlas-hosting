import type { Block } from "../model/index.js";

/**
 * Área de transferência do editor (Ctrl+C / Ctrl+V): o que foi copiado vira um bloco — o bloco inteiro ou, com itens
 * selecionados, um recorte dele (`cropBlock`, igual a "Salvar em Meus elementos"). Fica no `localStorage`, então cola
 * em qualquer página, em outro site aberto no editor e depois de recarregar. Não usa a área de transferência do
 * sistema, para não trocar o texto que a pessoa copiou de outro lugar.
 */
export interface ClipEntry {
  block: Block;
  /** Quantos itens foram copiados (0 = o bloco inteiro). */
  count: number;
  name: string;
}

export const CLIP_KEY = "sbe:clipboard";

type Store = Pick<Storage, "getItem" | "setItem">;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Guarda; false se o navegador recusou (cota cheia, dados bloqueados). */
export function writeClip(store: Store, entry: ClipEntry): boolean {
  try {
    store.setItem(CLIP_KEY, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

/** Lê o que foi copiado; null se não há nada ou se o conteúdo guardado não tem a forma de um bloco. */
export function readClip(store: Store): ClipEntry | null {
  let raw: string | null;
  try {
    raw = store.getItem(CLIP_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isObj(v) || !isObj(v.block)) return null;
    const { block } = v;
    if (
      typeof block.id !== "string" ||
      typeof block.type !== "string" ||
      !isObj(block.props)
    )
      return null;
    return {
      block: block as unknown as Block,
      count: typeof v.count === "number" ? v.count : 0,
      name: typeof v.name === "string" && v.name ? v.name : block.type,
    };
  } catch {
    return null;
  }
}
