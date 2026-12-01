import sharp from "sharp";
import {
  imageFileKind,
  isTruncatedHeif,
} from "@/lib/site-builder/image-format";

/**
 * HEIC/HEIF do iPhone e do Mac (HEVC, que o `sharp` do servidor não decodifica): o `heic-decode` (libheif em
 * WebAssembly) devolve os pixels já girados como a foto aparece no aparelho, que vão direto para o `sharp`, sem
 * passar por JPEG (mais rápido, menos memória, e mantém a transparência). Carregado só quando precisa.
 */
async function heifPixels(input: Buffer): Promise<sharp.Sharp> {
  const { default: decode } = await import("heic-decode");
  const { data, height, width } = await decode({ buffer: input });
  const pixels = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  // Foto sem transparência (o normal): tira o canal alfa, que só deixaria o arquivo maior.
  let opaque = true;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] !== 255) {
      opaque = false;
      break;
    }
  }
  const image = sharp(pixels, { raw: { channels: 4, height, width } });
  return opaque ? image.removeAlpha() : image;
}

/**
 * Processa uma imagem enviada (JPG, PNG, WebP, SVG, AVIF, HEIC…) com `build` (tamanho e formato de saída), como
 * a pessoa a vê no aparelho: foto JPEG do celular em pé (rotação no EXIF) sai em pé; HEIC/HEIF do iPhone passa
 * pelo `heic-decode` (HEIF com AV1 o `sharp` lê direto). HEIF cortado é recusado (sairia com partes cinza).
 */
export async function processUploadedImage(
  buffer: Buffer,
  build: (image: sharp.Sharp) => sharp.Sharp,
  options?: sharp.SharpOptions
): Promise<Buffer> {
  const kind = imageFileKind(buffer);
  if (kind === "heif" && isTruncatedHeif(buffer)) {
    throw new Error("HEIF incompleto: o arquivo está corrompido ou cortado");
  }
  if (kind !== "heif") return build(sharp(buffer, options).rotate()).toBuffer();
  // HEIF que o `sharp` lê (AV1) já vem girado pelo libheif dele: sem `rotate()` para não girar duas vezes.
  return build(sharp(buffer, options))
    .toBuffer()
    .catch(async () => build(await heifPixels(buffer)).toBuffer());
}
