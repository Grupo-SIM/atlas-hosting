import {
  CODE_LANGUAGES,
  codeLanguage,
  siteCode,
  zipFiles,
} from "@repo/site-builder";
import { getBuilderUser } from "@/lib/site-builder/access";
import { resolveSiteActor } from "@/lib/site-builder/delegation";

export const dynamic = "force-dynamic";

/**
 * Código de um site do "Criar com Atlas IA" em .zip. `?linguagem=react` escolhe a linguagem; sem ela, vale a que está
 * guardada no projeto. Gerado na hora a partir do conteúdo salvo: não usa IA nem créditos.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const user = await getBuilderUser();
  if (!user) return Response.json({ error: "Sem permissão." }, { status: 403 });
  const { siteId } = await params;
  const actor = /^[\da-f-]{36}$/i.test(siteId)
    ? await resolveSiteActor(user, siteId)
    : null;
  if (!actor)
    return Response.json({ error: "Site não encontrado." }, { status: 404 });
  const site = actor.site.content;
  const wanted = new URL(request.url).searchParams.get("linguagem");
  const language =
    CODE_LANGUAGES.find(l => l.id === wanted) ?? codeLanguage(site);
  const folder =
    site.name
      .normalize("NFD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase() || "site";
  return new Response(
    zipFiles(siteCode(site, language.id).files, folder) as BodyInit,
    {
      headers: {
        "cache-control": "private, no-store",
        "content-disposition": `attachment; filename="${folder}-${language.id}.zip"`,
        "content-type": "application/zip",
      },
    }
  );
}
