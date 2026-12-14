import { replaceMediaUrls } from "../editor/media-sync.js";
import type { Site } from "../model/index.js";
import { MARKETING_RAIZ_SWAPS } from "./marketing-raiz/images.js";

/**
 * Fotos de templates cujo site de origem deixou de entregá-las aos navegadores (ex.: o marketingraiz.com, com o
 * certificado vencido), com a imagem que fica no lugar, por template. O template do código já usa as novas; isto
 * corrige o que foi salvo antes com os links antigos: o rascunho e a versão publicada do template no banco (ao ler) e
 * os sites já criados a partir dele (no "Sincronizar fotos" do editor).
 */
const BY_TEMPLATE: Readonly<
  Record<string, Readonly<Record<string, string>> | undefined>
> = {
  "marketing-raiz": MARKETING_RAIZ_SWAPS,
};

/** Todas as trocas, de todos os templates: link antigo → imagem nova. */
export const DEAD_PHOTO_SWAPS: Readonly<Record<string, string>> = Object.assign(
  {},
  ...Object.values(BY_TEMPLATE)
);

/**
 * O site com as fotos mortas trocadas pelas novas — só as do template `templateId`, ou as de todos sem ele. Sem nenhuma
 * para trocar, devolve o próprio `site`.
 */
export function swapDeadPhotos(site: Site, templateId?: string): Site {
  const map =
    templateId === undefined ? DEAD_PHOTO_SWAPS : BY_TEMPLATE[templateId];
  return map ? replaceMediaUrls(site, map) : site;
}
