import type { Block, Site } from "../model/index.js";
import { allRoots } from "./tree.js";

/** Campos que só o modo manual do "Economia, agenda e horóscopo" usa (valores digitados no painel). */
const MANUAL_KEYS = [
  "ecoHeadline",
  "ecoSub",
  "ecoChange",
  "ecoRows",
  "ecoNote",
  "agendaGames",
  "horoSign",
  "horoDates",
  "horoText",
  "horoNote",
] as const;

function fix(blocks: Block[]): boolean {
  let changed = false;
  for (const block of blocks) {
    if (block.children && fix(block.children)) changed = true;
    if (block.type !== "hubWidgets" || block.props.auto !== undefined) continue;
    if (!MANUAL_KEYS.some(k => block.props[k] !== undefined)) continue;
    block.props = { ...block.props, auto: "no" };
    changed = true;
  }
  return changed;
}

/**
 * O "Economia, agenda e horóscopo" passou a nascer com os dados automáticos (APIs). Bloco salvo antes, sem o switch
 * gravado mas com valores digitados à mão, continua manual: grava `auto: "no"` nele. Os demais seguem o novo padrão.
 * O editor chama ao abrir o site; devolve o mesmo objeto quando não há nada a gravar.
 */
export function keepManualWidgets(site: Site): Site {
  const next = structuredClone(site);
  let changed = false;
  for (const [, blocks] of allRoots(next)) if (fix(blocks)) changed = true;
  return changed ? next : site;
}
