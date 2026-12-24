import {
  isAdminTemplate,
  isWordpressTemplate,
  SiteRenderer,
} from "@repo/site-builder";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExclusivityAction } from "@/app/(auth)/criador-de-sites/exclusividades/components/ExclusivityControls";
import UseTemplateButton from "@/app/(auth)/criador-de-sites/novo/components/UseTemplateButton";
import { hasAreaAccess } from "@/lib/permissions/access";
import { isTemplateMaster } from "@/lib/permissions/master";
import {
  canUseWordpressTemplates,
  requireBuilderUser,
} from "@/lib/site-builder/access";
import {
  getEffectiveTemplate,
  getTemplateDraft,
} from "@/lib/site-builder/templates";
import { blocksOthers } from "@/lib/template-exclusivity/rules";
import { getTemplateState } from "@/lib/template-exclusivity/status";

export const metadata: Metadata = {
  title: "Prévia do template - Atlas Hosting",
};

export default async function TemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[]; templateId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireBuilderUser();
  const { path = [], templateId } = await params;
  const template = await getEffectiveTemplate(templateId);
  if (!template || (isAdminTemplate(template.id) && !user.isAdmin)) notFound();
  if (
    isWordpressTemplate(template.id) &&
    !(await canUseWordpressTemplates(user))
  )
    notFound();
  const state = await getTemplateState(template.id, user.id);
  const locked = blocksOthers(state);

  const raw = await searchParams;
  // Modo Dev: quem edita templates vê o RASCUNHO na prévia (os clientes só veem a versão publicada). `?v=publicada`
  // mostra a versão que os clientes recebem, para comparar.
  const canEdit =
    isTemplateMaster(user) ||
    (await hasAreaAccess(user, "admin_templates", "edit"));
  // Só o rascunho deste template (não os de todos).
  const draft = canEdit ? await getTemplateDraft(template.id) : null;
  const showDraft = Boolean(draft) && raw.v !== "publicada";
  // `?embed=1`: o site sozinho, sem as barras, para o iframe do modo conversa do editor (`v` só força recarregar).
  const embed = raw.embed === "1";
  const query = Object.fromEntries(
    Object.entries(raw).flatMap(([k, v]) =>
      typeof v === "string" && k !== "embed" && k !== "v" ? [[k, v]] : []
    )
  );

  if (embed) {
    return (
      <SiteRenderer
        basePath={`/criador-de-sites/preview/${template.id}`}
        path={`/${path.join("/")}`}
        query={query}
        site={showDraft && draft ? draft : template.site}
      />
    );
  }

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-2">
        <div className="text-sm">
          <span className="text-muted-foreground">Prévia: </span>
          <strong>{template.name}</strong>
        </div>
        <div className="flex gap-2">
          <ExclusivityAction
            className="flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm disabled:opacity-60"
            state={state}
            templateId={template.id}
            templateName={template.name}
          />
          {!(locked || showDraft) && (
            <UseTemplateButton
              className="h-8 rounded-md bg-primary px-3 text-primary-foreground text-sm disabled:opacity-60"
              templateId={template.id}
              templateName={template.name}
            >
              Usar este template
            </UseTemplateButton>
          )}
        </div>
      </div>
      {draft ? (
        <div
          className="border-[color:var(--sbx-warn-line)] border-b bg-[color:var(--sbx-warn-bg)] px-4 py-2 text-[color:var(--sbx-warn-fg)] text-sm"
          role="status"
        >
          {showDraft ? (
            <>
              <strong>{"</>"} Rascunho do modo Dev.</strong> Só quem edita
              templates vê isto: os clientes ainda recebem a versão publicada.
              Para torná-lo fixo, abra o editor e clique em{" "}
              <em>Publicar no template</em>.{" "}
              <Link
                className="underline"
                href={`/criador-de-sites/preview/${template.id}?v=publicada`}
              >
                Ver a versão que os clientes veem
              </Link>
            </>
          ) : (
            <>
              Mostrando a versão <strong>publicada</strong> (a que os clientes
              recebem).{" "}
              <Link
                className="underline"
                href={`/criador-de-sites/preview/${template.id}`}
              >
                Ver o rascunho do modo Dev
              </Link>
            </>
          )}
        </div>
      ) : null}
      <SiteRenderer
        basePath={`/criador-de-sites/preview/${template.id}`}
        path={`/${path.join("/")}`}
        query={query}
        site={showDraft && draft ? draft : template.site}
      />
    </div>
  );
}
