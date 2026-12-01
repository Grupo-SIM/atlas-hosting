/**
 * Formato de uma imagem enviada ao Criador de Sites, pelos primeiros bytes (não confia na extensão nem no tipo que o
 * navegador informa). GIF fica como GIF (a conversão para WebP guardaria só o primeiro quadro da animação); HEIC/HEIF
 * (fotos do iPhone e do Mac) passa por um conversor antes do WebP, porque o `sharp` do servidor não lê HEVC.
 */
export type ImageFileKind = "gif" | "heif" | "other";

/** Marcas do `ftyp` de HEIC/HEIF. AVIF (`avif`/`avis`) fica de fora: o `sharp` já lê. */
const HEIF_BRANDS = new Set([
  "heic",
  "heix",
  "heim",
  "heis",
  "hevc",
  "hevx",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

export function imageFileKind(bytes: Uint8Array): ImageFileKind {
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "GIF8") return "gif";
  if (ascii(4, 8) === "ftyp" && HEIF_BRANDS.has(ascii(8, 12))) return "heif";
  return "other";
}

/** Extensão do arquivo gravado: GIF continua `.gif`; o resto vira WebP. */
export const storedImageExt = (kind: ImageFileKind): "gif" | "webp" =>
  kind === "gif" ? "gif" : "webp";
