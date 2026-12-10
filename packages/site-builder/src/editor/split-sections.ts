import { newBlockId } from "../blocks/registry.js";
import { mapDevicePaths } from "../model/device.js";
import type { Block, Site } from "../model/index.js";
import { allRoots } from "./tree.js";

/**
 * Blocos antigos que desenhavam duas seções empilhadas num bloco só (no editor, clicar numa selecionava as duas).
 * Cada separação diz como o bloco vira dois: tipo e props de cada parte e qual filho direto da raiz do bloco
 * (1, 2, 3… — o 1º número dos caminhos de `elStyles`/`fx`/`groups`) vai para a segunda parte.
 */
interface Split {
  /** O bloco ainda está no formato antigo? */
  applies: (block: Block) => boolean;
  /** Primeiro filho (na raiz do bloco antigo) que passa a ser da segunda parte. */
  firstOfSecond: number;
  first: (props: Record<string, unknown>) => {
    props: Record<string, unknown>;
    type: string;
  };
  second: (props: Record<string, unknown>) => {
    props: Record<string, unknown>;
    type: string;
  };
}

const SPLITS: Split[] = [
  {
    // Portal: faixa "Rolou no fim de semana" (título + 4 cards) em cima das colunas por editoria.
    applies: b => b.type === "hubSections" && b.props.rolou !== "no",
    first: p => ({
      props: {
        buttonLabel: p.rolouLabel ?? "Mais notícias",
        buttonUrl: p.rolouUrl ?? "/editorias/",
        title: p.rolouTitle ?? "Rolou no fim de semana: você viu?",
      },
      type: "hubRolou",
    }),
    firstOfSecond: 3,
    second: p => ({ props: { ...p, rolou: "no" }, type: "hubSections" }),
  },
];

/** Separa os caminhos `1.2…` entre as duas partes, renumerando o 1º número da segunda. `""` (o bloco) vai para as duas. */
function splitPaths<T>(
  map: Record<string, T> | undefined,
  firstOfSecond: number
): [Record<string, T> | undefined, Record<string, T> | undefined] {
  if (!map) return [undefined, undefined];
  const a: Record<string, T> = {};
  const b: Record<string, T> = {};
  for (const [path, value] of Object.entries(map)) {
    if (path === "") {
      a[path] = structuredClone(value);
      b[path] = structuredClone(value);
      continue;
    }
    const [head, ...rest] = path.split(".");
    const n = Number(head);
    if (n < firstOfSecond) a[path] = value;
    else b[[n - firstOfSecond + 1, ...rest].join(".")] = value;
  }
  const some = (o: Record<string, T>) =>
    Object.keys(o).length ? o : undefined;
  return [some(a), some(b)];
}

function splitGroups(
  groups: string[][] | undefined,
  firstOfSecond: number
): [string[][] | undefined, string[][] | undefined] {
  if (!groups) return [undefined, undefined];
  const head = (path: string) => Number(path.split(".")[0]);
  const a = groups.filter(g => g.every(p => head(p) < firstOfSecond));
  const b = groups
    .filter(g => g.every(p => head(p) >= firstOfSecond))
    .map(g =>
      g.map(p => {
        const [h, ...rest] = p.split(".");
        return [Number(h) - firstOfSecond + 1, ...rest].join(".");
      })
    );
  return [a.length ? a : undefined, b.length ? b : undefined];
}

function splitBlock(block: Block, split: Split): [Block, Block] {
  const { firstOfSecond: n } = split;
  const [elA, elB] = splitPaths(block.elStyles, n);
  const [fxA, fxB] = splitPaths(block.fx, n);
  const [grA, grB] = splitGroups(block.groups, n);
  const one = split.first(block.props);
  const two = split.second(block.props);
  // Ajustes por aparelho: os dos itens vão com eles (renumerados na segunda parte); os do bloco, para as duas.
  const headOf = (path: string) => Number(path.split(".")[0]);
  const devA = mapDevicePaths(block.byDevice, p => (headOf(p) < n ? p : null));
  const devB = mapDevicePaths(block.byDevice, p => {
    const [h, ...rest] = p.split(".");
    return headOf(p) >= n ? [Number(h) - n + 1, ...rest].join(".") : null;
  });
  // A primeira parte fica no lugar do bloco antigo (id, âncora, item solto); o visual do bloco vale para as duas.
  const first: Block = {
    ...block,
    byDevice: devA,
    elStyles: elA,
    fx: fxA,
    groups: grA,
    props: one.props,
    type: one.type,
  };
  const second: Block = {
    byDevice: devB,
    elStyles: elB,
    fx: fxB,
    groups: grB,
    hidden: block.hidden,
    id: newBlockId(),
    origin: block.origin,
    props: two.props,
    style: block.style ? structuredClone(block.style) : undefined,
    type: two.type,
  };
  // Sem chaves `undefined` (o site é comparado e salvo como JSON).
  const clean = (b: Block) =>
    Object.fromEntries(
      Object.entries(b).filter(([, v]) => v !== undefined)
    ) as unknown as Block;
  return [clean(first), clean(second)];
}

function splitList(blocks: Block[]): boolean {
  let changed = false;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i] as Block;
    if (block.children && splitList(block.children)) changed = true;
    const split = SPLITS.find(s => s.applies(block));
    if (!split) continue;
    blocks.splice(i, 1, ...splitBlock(block, split));
    i++;
    changed = true;
  }
  return changed;
}

/**
 * Separa, em todo o site, os blocos antigos que juntavam duas seções (ver `SPLITS`). Devolve o mesmo objeto quando
 * não há nada a separar. O editor chama ao abrir o site; o renderer continua desenhando o formato antigo, então o
 * site publicado não muda até a próxima publicação.
 */
export function splitStackedBlocks(site: Site): Site {
  const next = structuredClone(site);
  let changed = false;
  for (const [, blocks] of allRoots(next))
    if (splitList(blocks)) changed = true;
  return changed ? next : site;
}
