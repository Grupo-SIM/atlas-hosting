/**
 * Biblioteca de mídias do Criador de Sites: cada conta tem uma pasta própria no armazenamento
 * (`site-builder/library/<id da conta>/`), e a lista é o conteúdo dessa pasta, sem tabela no banco. O nome do
 * arquivo guarda a data do envio e o nome original, para a lista mostrar sem precisar ler cada arquivo.
 */

export const LIBRARY_ROOT = "site-builder/library/";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isLibraryOwnerId = (id: string): boolean => UUID.test(id);

export function libraryPrefix(ownerId: string): string {
  if (!isLibraryOwnerId(ownerId)) throw new Error("Conta inválida.");
  return `${LIBRARY_ROOT}${ownerId.toLowerCase()}/`;
}

const VIDEO_EXT = new Set(["mp4", "webm"]);
const IMAGE_EXT = new Set(["gif", "webp"]);

/** Nome do arquivo sem acento nem símbolo, para a chave (o nome de verdade volta com espaços na lista). */
export function slugName(fileName: string): string {
  const base = fileName.replace(/\.[^.]*$/, "");
  const slug = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "arquivo";
}

/** Chave nova na pasta da conta: `<ms>-<id>-<nome>.<ext>`. */
export function libraryKey(
  ownerId: string,
  fileName: string,
  ext: string,
  now: number,
  id: string
): string {
  const tag =
    id
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 12)
      .toLowerCase() || "x";
  return `${libraryPrefix(ownerId)}${now}-${tag}-${slugName(fileName)}.${ext}`;
}

const KEY = /^(\d{10,16})-([a-z0-9]{1,12})-([a-z0-9-]{1,60})\.([a-z0-9]{2,5})$/;

/** O que a lista mostra de um arquivo da pasta; `null` se não é um arquivo da biblioteca. */
export function parseLibraryKey(
  key: string
): { at: string; kind: "image" | "video"; name: string } | null {
  const file = key.split("/").pop() ?? "";
  const m = KEY.exec(file);
  if (!m) return null;
  const [, ms, , slug, ext] = m;
  const kind = VIDEO_EXT.has(ext ?? "")
    ? "video"
    : IMAGE_EXT.has(ext ?? "")
      ? "image"
      : null;
  const at = new Date(Number(ms));
  if (!kind || Number.isNaN(at.getTime())) return null;
  return { at: at.toISOString(), kind, name: (slug ?? "").replace(/-/g, " ") };
}

/** A chave é de um arquivo da pasta desta conta (e só dela)? */
export function ownsKey(ownerId: string, key: string): boolean {
  if (!isLibraryOwnerId(ownerId)) return false;
  const prefix = libraryPrefix(ownerId);
  const rest = key.slice(prefix.length);
  return (
    key.startsWith(prefix) &&
    rest.length > 0 &&
    !rest.includes("/") &&
    parseLibraryKey(key) !== null
  );
}
