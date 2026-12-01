import {
  imageFormatError,
  mediaKindOf,
  uploadLimitBytes,
} from "@repo/site-builder";
import { processUploadedImage } from "@/lib/image-process";
import { getBuilderUser } from "@/lib/site-builder/access";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

/**
 * Prévia de uma foto que o navegador não abre (HEIC fora do Safari) para o "Ajustar imagem" do Novo post: devolve a
 * imagem convertida (WebP, lado maior até 2400px, girada como no aparelho) **sem gravar nada**. O arquivo de verdade
 * sobe depois, já recortado, pela rota de envio.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await getBuilderUser())) return sessionExpired();
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Envio inválido. Tente de novo.");
  }
  const file = form.get("file");
  if (!(file instanceof File) || mediaKindOf(file) !== "image")
    return badRequest("Envie um arquivo de imagem.");
  const badFormat = imageFormatError(file);
  if (badFormat) return badRequest(badFormat);
  if (file.size > uploadLimitBytes("image"))
    return badRequest("Imagem grande demais para a prévia.");
  try {
    const out = await processUploadedImage(
      Buffer.from(await file.arrayBuffer()),
      image =>
        image
          .resize({
            fit: "inside",
            height: 2400,
            width: 2400,
            withoutEnlargement: true,
          })
          .webp({ quality: 88 })
    );
    return new Response(new Uint8Array(out), {
      headers: { "cache-control": "no-store", "content-type": "image/webp" },
    });
  } catch {
    return badRequest("Não foi possível abrir esta imagem para ajustar.");
  }
}
