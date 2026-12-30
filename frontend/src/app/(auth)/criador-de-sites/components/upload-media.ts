"use client";

import { mediaKindOf, shrinkImage } from "@repo/site-builder";
import {
  deleteMedia,
  listMedia,
  type MediaItem,
  stockLibrary,
  uploadEditorFile,
} from "@/lib/site-builder/editor-client";
import { uploadFailureMessage } from "./upload-errors";

/**
 * Envia a imagem ou o vídeo escolhido no editor e devolve a URL pública. O tipo do arquivo escolhe o envio
 * (anúncios e posts aceitam vídeo); qualquer falha vira uma mensagem que a pessoa entende. Vai pela rota
 * `/api/site-builder/upload`, que não muda de endereço a cada deploy.
 */
export async function uploadSiteMedia(
  file: File,
  /** Site aberto no editor: o arquivo vai para a biblioteca do dono dele (sem isso, para a de quem envia). */
  siteId?: string
): Promise<string> {
  return (await sendMedia(file, siteId)).url;
}

async function sendMedia(
  file: File,
  siteId?: string
): Promise<{ item?: MediaItem; url: string }> {
  const kind = mediaKindOf(file) === "video" ? "video" : "image";
  // Foto grande do celular sobe já reduzida para a largura que o servidor grava: segundos em vez de minutos no 4G.
  const sent = kind === "image" ? await shrinkImage(file) : file;
  let result:
    | { error: string; ok: false }
    | { item?: MediaItem; ok: true; url: string };
  try {
    result = await uploadEditorFile<{
      item?: MediaItem;
      ok: true;
      url: string;
    }>(kind, sent, siteId);
  } catch (error) {
    throw new Error(uploadFailureMessage(error, kind));
  }
  if (!result.ok)
    throw new Error(uploadFailureMessage(new Error(result.error), kind));
  return result;
}

/** Biblioteca de mídias do editor (aba "Mídia"): a da conta dona do site, ou a de quem usa (templates). */
export function mediaLibrary(siteId?: string) {
  return {
    list: () => listMedia(siteId),
    remove: (key: string) => deleteMedia(key, siteId),
    stock: stockLibrary,
    upload: async (file: File): Promise<MediaItem> => {
      const sent = await sendMedia(file, siteId);
      if (sent.item) return sent.item;
      // Servidor antigo (sem a biblioteca): o arquivo subiu, mas não volta como item.
      return {
        at: new Date().toISOString(),
        key: sent.url,
        kind: mediaKindOf(file) === "video" ? "video" : "image",
        name: file.name.replace(/\.[^.]+$/, ""),
        size: file.size,
        url: sent.url,
      };
    },
  };
}

/** Fonte própria do editor (.woff2, .woff, .ttf, .otf), pela mesma rota de envio. */
export async function uploadSiteFontFile(
  file: File
): Promise<{ name: string; url: string }> {
  const result = await uploadEditorFile<{
    name: string;
    ok: true;
    url: string;
  }>("font", file);
  if (!result.ok) throw new Error(result.error);
  return { name: result.name, url: result.url };
}
