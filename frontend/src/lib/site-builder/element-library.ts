import { isLibraryOwnerId, slugName } from "./media-library";

/**
 * "Meus elementos" do Criador de Sites: cada conta tem uma pasta própria no armazenamento
 * (`site-builder/elements/<id da conta>/`), com um JSON por elemento salvo ({ name, at, block }). Sem tabela no
 * banco, como a biblioteca de mídia.
 */
export const ELEMENTS_ROOT = "site-builder/elements/";

/** Tamanho máximo de um elemento salvo (o JSON do bloco). */
export const ELEMENT_MAX_BYTES = 400_000;

export function elementsPrefix(ownerId: string): string {
  if (!isLibraryOwnerId(ownerId)) throw new Error("Conta inválida.");
  return `${ELEMENTS_ROOT}${ownerId.toLowerCase()}/`;
}

/**
 * Elementos padrão: os que o admin master salva "Para todos". Ficam numa pasta só (fora das contas) e aparecem no
 * painel Elementos de todo mundo, na categoria que ele escolheu. Só o master grava, edita e exclui ali.
 */
export const GLOBAL_ELEMENTS_ROOT = "site-builder/elements-global/";

const fileName = (name: string, now: number, id: string) => {
  const tag =
    id
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 12)
      .toLowerCase() || "x";
  return `${now}-${tag}-${slugName(name)}.json`;
};

export function elementKey(
  ownerId: string,
  name: string,
  now: number,
  id: string
): string {
  return `${elementsPrefix(ownerId)}${fileName(name, now, id)}`;
}

export function globalElementKey(name: string, now: number, id: string) {
  return `${GLOBAL_ELEMENTS_ROOT}${fileName(name, now, id)}`;
}

const KEY = /^(\d{10,16})-([a-z0-9]{1,12})-([a-z0-9-]{1,60})\.json$/;

/** A chave é de um elemento padrão (da pasta de todos)? */
export function isGlobalElementKey(key: string): boolean {
  return (
    key.startsWith(GLOBAL_ELEMENTS_ROOT) &&
    KEY.test(key.slice(GLOBAL_ELEMENTS_ROOT.length))
  );
}

/** A chave é de um elemento da pasta desta conta (e só dela)? */
export function ownsElementKey(ownerId: string, key: string): boolean {
  if (!isLibraryOwnerId(ownerId)) return false;
  const prefix = elementsPrefix(ownerId);
  const rest = key.slice(prefix.length);
  return key.startsWith(prefix) && KEY.test(rest);
}

/** Nome limpo do elemento (o que a pessoa digitou, sem quebra de linha e sem passar de 80 letras). */
export const cleanElementName = (name: unknown): string =>
  String(name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

/**
 * Categoria do elemento no painel Elementos (o id de uma pronta, ex. `kitHero`, ou o nome que a pessoa criou), limpa
 * como o nome: sem quebra de linha nem caractere de controle, até 40 letras. Vazia = "Meus elementos" (`undefined`).
 */
export const cleanElementCategory = (category: unknown): string | undefined =>
  typeof category === "string"
    ? category
        // biome-ignore lint/suspicious/noControlCharactersInRegex: tira os caracteres de controle de propósito
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 40) || undefined
    : undefined;
