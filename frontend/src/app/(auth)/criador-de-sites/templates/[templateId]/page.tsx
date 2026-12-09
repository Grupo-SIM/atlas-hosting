import { getTemplate } from "@repo/site-builder";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireTemplateEditor } from "@/lib/site-builder/access";
import {
  getTemplateDrafts,
  getTemplateOverrides,
  readTemplateDraftState,
} from "@/lib/site-builder/templates";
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
  await requireTemplateEditor();
  const { templateId } = await params;
  const template = getTemplate(templateId);
  if (!template) notFound();
  const [overrides, drafts, state] = await Promise.all([
    getTemplateOverrides(),
    getTemplateDrafts(),
    // O site e a versão dele numa leitura só (várias pessoas editam o mesmo template). Falhou: abre sem versão, e o
    // editor salva como antes.
    readTemplateDraftState(templateId).catch(() => null),
  ]);
  const published = overrides[templateId];
  const draft = drafts[templateId];

  return (
    <TemplateEditorClient
      hasDraft={Boolean(draft)}
      hasPublished={Boolean(published)}
      initialRev={state?.site ? state.rev : undefined}
      initialSite={state?.site ?? draft ?? published ?? template.site}
      originalSite={template.site}
      templateId={template.id}
      templateName={template.name}
    />
  );
}
