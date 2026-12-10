import { mapDevicePaths } from "../model/device.js";
import type { Block } from "../model/index.js";
import { ELEMENT_PATH } from "../model/style.js";
import { pathContains } from "./groups.js";

/**
 * "Salvar em Meus elementos" de um ou mais itens de dentro de um bloco: o elemento salvo é o próprio bloco (com
 * tudo o que foi customizado), mas só os itens escolhidos ficam à mostra. Aqui se decide o que ocultar: cada parte
 * do bloco que não contém um item escolhido nem está dentro de um, pegando a maior parte possível (o pai inteiro,
 * em vez de cada filho).
 */
export function cropPaths(all: string[], keep: string[]): string[] {
  const related = (p: string) =>
    keep.some(k => pathContains(k, p) || pathContains(p, k));
  const parentOf = (p: string) =>
    p.includes(".") ? p.slice(0, p.lastIndexOf(".")) : "";
  return all.filter(p => {
    if (!ELEMENT_PATH.test(p) || related(p)) return false;
    const parent = parentOf(p);
    return parent === "" || related(parent);
  });
}

/** Cópia do bloco com as partes de `hide` ocultas (o resto do que foi customizado fica igual). */
export function cropBlock(block: Block, hide: string[]): Block {
  const copy = structuredClone(block);
  if (hide.length === 0) return copy;
  const all = { ...(copy.elStyles ?? {}) };
  for (const p of hide) all[p] = { ...(all[p] ?? {}), display: "none" };
  copy.elStyles = all;
  // O que ficou oculto não pode voltar a aparecer por um ajuste de aparelho.
  const hidden = new Set(hide);
  copy.byDevice = mapDevicePaths(copy.byDevice, p =>
    hidden.has(p) ? null : p
  );
  if (!copy.byDevice) delete copy.byDevice;
  // O que não aparece não precisa de grupo nem de âncora (a âncora repetiria o id na página de quem inserir).
  copy.anchor = undefined;
  return copy;
}

/** Nome sugerido para o elemento salvo. */
export const suggestName = (label: string, count: number) =>
  count > 1 ? `${label} (${count} itens)` : label;
