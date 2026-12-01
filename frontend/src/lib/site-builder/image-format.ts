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

/**
 * Onde terminam os dados das imagens de um HEIF, pela tabela `iloc` (ISO 14496-12): o maior `offset + tamanho` das
 * partes guardadas no próprio arquivo. `null` se o arquivo não tem a tabela (não dá para conferir).
 */
export function heifDataEnd(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (at: number) =>
    String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
  const uint = (at: number, size: number): number => {
    if (size === 0) return 0;
    if (size === 2) return view.getUint16(at);
    if (size === 4) return view.getUint32(at);
    if (size === 8) return Number(view.getBigUint64(at));
    throw new Error("tamanho de campo inválido no HEIF");
  };
  // Acha um box pelo tipo entre `start` e `end` (pula os outros).
  const findBox = (start: number, end: number, type: string) => {
    let p = start;
    while (p + 8 <= end) {
      let size = view.getUint32(p);
      let header = 8;
      if (size === 1) {
        size = Number(view.getBigUint64(p + 8));
        header = 16;
      } else if (size === 0) size = end - p;
      if (size < header || p + size > end) return null;
      if (ascii(p + 4) === type) return { body: p + header, end: p + size };
      p += size;
    }
    return null;
  };
  try {
    const meta = findBox(0, bytes.length, "meta");
    if (!meta) return null;
    // `meta` é FullBox: 4 bytes de versão/flags antes dos filhos.
    const iloc = findBox(meta.body + 4, meta.end, "iloc");
    if (!iloc) return null;
    let p = iloc.body;
    const version = bytes[p];
    p += 4;
    const offsetSize = bytes[p] >> 4;
    const lengthSize = bytes[p] & 15;
    const baseSize = bytes[p + 1] >> 4;
    const indexSize = version >= 1 ? bytes[p + 1] & 15 : 0;
    p += 2;
    const items = version < 2 ? uint(p, 2) : uint(p, 4);
    p += version < 2 ? 2 : 4;
    let end = 0;
    for (let i = 0; i < items; i++) {
      p += version < 2 ? 2 : 4; // id
      let method = 0;
      if (version >= 1) {
        method = uint(p, 2) & 15;
        p += 2;
      }
      p += 2; // data_reference_index
      const base = uint(p, baseSize);
      p += baseSize;
      const extents = uint(p, 2);
      p += 2;
      for (let e = 0; e < extents; e++) {
        p += indexSize;
        const offset = uint(p, offsetSize);
        p += offsetSize;
        const length = uint(p, lengthSize);
        p += lengthSize;
        // Só o método 0 aponta para dentro do arquivo (1 = dentro do `idat`, 2 = dentro de outro item).
        if (method === 0) end = Math.max(end, base + offset + length);
      }
      if (p > iloc.end) return null;
    }
    return end;
  } catch {
    return null;
  }
}

/** HEIF cortado (os dados das imagens passam do fim do arquivo): o decodificador desenharia partes em cinza. */
export const isTruncatedHeif = (bytes: Uint8Array): boolean => {
  const end = heifDataEnd(bytes);
  return end !== null && end > bytes.length;
};
