import {
  isAdminTemplate,
  isWordpressTemplate,
  SiteRenderer,
} from "@repo/site-builder";
import type { Metadata } from "next";
import { headers } from "next/headers";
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
import PreviewFrame from "../../../components/PreviewFrame";
import PreviewStage from "../../../components/PreviewStage";
import {
  frameSrc,
  isEmbedded,
  previewScreen,
  previewVersion,
  siteQuery,
} from "../../../components/preview-screen";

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
  const from = await headers();
  const showDraft = Boolean(draft) && previewVersion(raw, from) !== "publicada";
  const base = `/criador-de-sites/preview/${template.id}`;
  const site = (
    <SiteRenderer
      basePath={base}
      path={`/${path.join("/")}`}
      query={siteQuery(raw)}
      site={showDraft && draft ? draft : template.site}
    />
  );
  // Dentro de um iframe (`?embed=1` do modo conversa, ou o celular e o tablet da prévia): o site sozinho, sem as barras.
  if (isEmbedded(raw, from)) return <PreviewFrame>{site}</PreviewFrame>;

  return (
    <PreviewStage
      {...previewScreen(raw)}
      actions={
        <>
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
        </>
      }
      frameSrc={frameSrc(base, path, raw)}
      notice={
        draft ? (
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
        ) : null
      }
      title={
        <>
          <span className="text-muted-foreground">Prévia: </span>
          <strong>{template.name}</strong>
        </>
      }
    >
      {site}
    </PreviewStage>
  );
}
