import { getTemplate, isWordpressTemplate } from "@repo/site-builder";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireTemplateEditor } from "@/lib/site-builder/access";
import { readTemplateDraftState } from "@/lib/site-builder/templates";
import { mayEditTemplate } from "@/lib/site-builder/wordpress-access";
import TemplateEditorClient from "./components/TemplateEditorClient";

export const metadata: Metadata = {
  title: "Editar template - Atlas Hosting",
};

/**
 * Editor do template em si (modo Dev; só quem pode editar templates). Abre no rascunho, se houver; senão na versão
 * publicada; senão no template do código. Só "Publicar no template" muda o que os clientes recebem.
 */
export default async function TemplateEditorPage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const user = await requireTemplateEditor();
  const { templateId } = await params;
  const template = getTemplate(templateId);
  // Templates do WordPress: só o admin master.
  if (!(template && mayEditTemplate(user, template.id))) notFound();
  // O site e a versão dele numa leitura só (várias pessoas editam o mesmo template). Se a leitura falhar, a página dá
  // erro (com "tentar de novo"): abrir no template do código, sem versão, fazia o primeiro salvamento automático gravar
  // o original por cima do rascunho — o trabalho de horas sumia.
  const state = await readTemplateDraftState(templateId);

  return (
    <TemplateEditorClient
      hasDraft={state.draft}
      hasPublished={state.published}
      initialRev={state.rev}
      initialSite={state.site ?? template.site}
      originalSite={template.site}
      templateId={template.id}
      templateName={template.name}
      wordpress={isWordpressTemplate(template.id)}
    />
  );
}
