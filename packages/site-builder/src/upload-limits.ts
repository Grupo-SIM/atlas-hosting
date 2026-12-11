/**
 * Limites de envio de arquivos do editor. Fonte única: o servidor (server actions de upload) recusa acima disto e a
 * interface avisa antes de enviar, com o mesmo número.
 */
export const UPLOAD_LIMIT_MB = { font: 3, image: 8, video: 25 } as const;

export type UploadKind = keyof typeof UPLOAD_LIMIT_MB;

export const uploadLimitBytes = (kind: UploadKind): number =>
  UPLOAD_LIMIT_MB[kind] * 1024 * 1024;

/**
 * Foto JPEG, PNG ou WebP: o navegador reduz antes de enviar (`upload-shrink.ts`), então o arquivo escolhido pode ser
 * bem maior que o limite do servidor — o que sobe é a foto reduzida, com algumas centenas de KB.
 */
export const SHRINK_SOURCE_MB = 40;

/** Imagem que o navegador abre e regrava menor (JPEG, PNG, WebP). GIF (animação), SVG, HEIC e AVIF vão como vieram. */
export function browserShrinks(file: {
  name?: string;
  type?: string;
}): boolean {
  const type = (file.type ?? "").toLowerCase();
  if (type) return /^image\/(?:jpeg|png|webp)$/.test(type);
  return /\.(?:jpe?g|png|webp)$/i.test(file.name ?? "");
}

/** Limite (MB) que vale para este arquivo: o de `UPLOAD_LIMIT_MB`, ou `SHRINK_SOURCE_MB` para foto que é reduzida. */
export function uploadLimitMb(
  file: { name?: string; type?: string },
  kind: UploadKind
): number {
  return kind === "image" && browserShrinks(file)
    ? SHRINK_SOURCE_MB
    : UPLOAD_LIMIT_MB[kind];
}

export const IMAGE_FORMATS = "JPG, PNG, WebP, GIF, SVG ou HEIC (iPhone)";
export const VIDEO_FORMATS = "MP4 ou WebM";

/** "12,4 MB", "340 KB". */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const SUBJECT: Record<UploadKind, string> = {
  font: "Esta fonte",
  image: "Esta imagem",
  video: "Este vídeo",
};

/** Mensagem para a pessoa quando o arquivo passa do limite; `null` se está dentro. */
export function uploadSizeError(
  file: { name?: string; size: number; type?: string },
  kind: UploadKind
): string | null {
  const mb = uploadLimitMb(file, kind);
  if (file.size <= mb * 1024 * 1024) return null;
  return `${SUBJECT[kind]} tem ${formatSize(file.size)}; o limite é de ${mb} MB. Reduza o tamanho (ou comprima) e envie de novo.`;
}

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|svg|avif|heic|heif)$/i;
const VIDEO_EXT = /\.(mp4|m4v|mov|webm)$/i;
const UNSUPPORTED_IMAGE =
  /(?:^image\/(?:bmp|tiff?|x-icon|vnd\.microsoft\.icon)$)|\.(?:bmp|tiff?|ico|psd|ai|eps|raw|cr2|nef)$/i;
const HEIC = /(?:^image\/hei[cf](?:-sequence)?$)|\.hei[cf]$/i;

/**
 * Imagem ou vídeo? Vale o tipo que o navegador informa e, quando ele vem vazio (acontece com `.svg` em alguns
 * computadores), a extensão do nome. `null` = nem um nem outro.
 */
export function mediaKindOf(file: {
  name?: string;
  type?: string;
}): "image" | "video" | null {
  const type = (file.type ?? "").toLowerCase();
  const name = file.name ?? "";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("image/")) return "image";
  if (VIDEO_EXT.test(name)) return "video";
  if (IMAGE_EXT.test(name)) return "image";
  return null;
}

/**
 * Foto HEIC/HEIF (iPhone, Mac). O servidor converte para WebP ao enviar, mas o navegador (fora o Safari) não consegue
 * mostrar o arquivo antes disso: prévias locais (ex.: o corte do anúncio) esperam o envio.
 */
export function isHeicFile(file: { name?: string; type?: string }): boolean {
  return (
    HEIC.test((file.type ?? "").toLowerCase()) || HEIC.test(file.name ?? "")
  );
}

/** Imagem de um formato que o editor não converte (BMP, TIFF, ícone…); `null` se serve. HEIC é aceita. */
export function imageFormatError(file: {
  name?: string;
  type?: string;
}): string | null {
  const type = (file.type ?? "").toLowerCase();
  if (UNSUPPORTED_IMAGE.test(type) || UNSUPPORTED_IMAGE.test(file.name ?? ""))
    return `Este formato de imagem não é aceito. Use ${IMAGE_FORMATS}.`;
  return null;
}
