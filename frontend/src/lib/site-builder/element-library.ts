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

export function elementKey(
  ownerId: string,
  name: string,
  now: number,
  id: string
): string {
  const tag =
    id
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 12)
      .toLowerCase() || "x";
  return `${elementsPrefix(ownerId)}${now}-${tag}-${slugName(name)}.json`;
}

const KEY = /^(\d{10,16})-([a-z0-9]{1,12})-([a-z0-9-]{1,60})\.json$/;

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
