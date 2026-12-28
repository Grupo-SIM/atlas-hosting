import type { Block } from "../model/index.js";
import { blockDefinitions } from "./definitions.js";
import type { BlockDefinition } from "./types.js";

const byType = new Map(blockDefinitions.map(d => [d.type, d]));

export const getBlockDefinition = (type: string): BlockDefinition | undefined =>
  byType.get(type);

const listed = blockDefinitions.filter(d => !d.part);

/** Os blocos que se escolhem numa lista (as peças internas, como a coluna da seção, ficam de fora). */
export const listBlockDefinitions = (): BlockDefinition[] => listed;

/**
 * Bloco que mostra vídeos do canal do YouTube no automático (o editor e a publicação buscam os vídeos): o "Vídeos em
 * alta" do Portal e todo bloco com `autoVideo`.
 */
export const hasAutoVideos = (type: string): boolean =>
  type === "hubVideos" || Boolean(byType.get(type)?.autoVideo);

let counter = 0;
export const newBlockId = () =>
  `b_${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Bloco novo com os defaults do schema — usado pelo "adicionar bloco" do editor. */
export function createBlock(type: string): Block {
  const def = byType.get(type);
  if (!def) throw new Error(`Bloco desconhecido: ${type}`);
  // Cópia profunda: listas e objetos do padrão não ficam compartilhados entre dois blocos do mesmo tipo.
  return { id: newBlockId(), props: structuredClone(def.defaults), type };
}
