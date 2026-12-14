import { processUploadedImage } from "@/lib/image-process";
import { LIBRARY_ROOT, ownsKey } from "@/lib/site-builder/media-library";
import { getObjectBytes, getStorjUrl } from "@/lib/storj";
import type { ProviderImage } from "./provider";

const MAX_BYTES = 20 * 1024 * 1024;
/** Maior lado enviado à IA: dá para ler o texto de um print sem gastar tokens à toa. */
const MAX_SIDE = 1568;

/** Chave do arquivo, só se o endereço for da biblioteca desta conta: o servidor nunca busca outro endereço. */
export function attachmentKey(userId: string, url: string): string | null {
  const at = url.indexOf(LIBRARY_ROOT);
  if (at < 0) return null;
  const key = url.slice(at).split("?")[0] ?? "";
  return ownsKey(userId, key) && getStorjUrl(key) === url ? key : null;
}

/** Imagem anexada, pronta para a IA ver; `null` se não é desta conta, foi apagada ou não abre. */
export async function readAttachment(
  userId: string,
  url: string
): Promise<ProviderImage | null> {
  const key = attachmentKey(userId, url);
  const bytes = key && (await getObjectBytes(key, MAX_BYTES));
  if (!bytes) return null;
  try {
    const image = await processUploadedImage(bytes, source =>
      source
        .resize({
          fit: "inside",
          height: MAX_SIDE,
          width: MAX_SIDE,
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
    );
    return { data: image.toString("base64"), mediaType: "image/webp" };
  } catch (error) {
    console.error("[ATLAS-IA] não foi possível abrir a imagem anexada", error);
    return null;
  }
}
