import {
  listAdminTemplates,
  listTemplates,
  listWordpressTemplates,
  peekTemplate,
  thumbnailHash,
  wordpressSourceId,
} from "@repo/site-builder";
import { LayoutTemplate } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasAreaAccess } from "@/lib/permissions/access";
import { isTemplateMaster } from "@/lib/permissions/master";
import {
  canUseWordpressTemplates,
  requireBuilderUser,
} from "@/lib/site-builder/access";
import { canUseAiBuilder } from "@/lib/site-builder/ai/gate";
import { isSubaccount } from "@/lib/site-builder/members";
import { templateThumb } from "@/lib/site-builder/template-thumbs";
import {
  getHiddenTemplateIds,
  getTemplateDraftInfo,
  getTemplateOverrides,
} from "@/lib/site-builder/templates";
import { getPremiumTemplateIds } from "@/lib/template-exclusivity/categories";
import { getTemplateExclusivityMap } from "@/lib/template-exclusivity/status";
import { Frame } from "../components/Frame";
import { LiveThumb } from "./components/LiveThumb";
import TemplateGallery, {
  type GalleryTemplate,
} from "./components/TemplateGallery";
import { TemplateThumbImage } from "./components/TemplateThumbImage";

export const metadata: Metadata = {
  title: "Novo site - Atlas Hosting",
};

export default async function NewSitePage() {
  const user = await requireBuilderUser();
  // Subconta só escreve posts nos sites liberados; criar site é com a conta principal.
  if (await isSubaccount(user.id)) redirect("/criador-de-sites");
  // Admin master e quem ele liberou veem a chave do modo Dev (editar os templates de demonstração).
  const devAvailable =
    isTemplateMaster(user) ||
    (await hasAreaAccess(user, "admin_templates", "edit"));
  const [exclusivity, overrides, draftInfo, premium, hidden] =
    await Promise.all([
      getTemplateExclusivityMap(user.id),
      getTemplateOverrides(),
      // Rascunhos do modo Dev só importam para quem edita templates: quais existem, quando e por quem (sem ler o
      // conteúdo deles, que tem até alguns MB cada).
      devAvailable
        ? getTemplateDraftInfo()
        : Promise.resolve<Awaited<ReturnType<typeof getTemplateDraftInfo>>>({}),
      getPremiumTemplateIds(),
      getHiddenTemplateIds(),
    ]);

  // Templates do WordPress (cópias para sites importados): só o admin master. No modo Dev são o lado "WordPress".
  const wordpress = await canUseWordpressTemplates(user);
  const metas = [
    ...listTemplates().map(meta => ({ meta, wordpress: false })),
    ...(user.isAdmin
      ? listAdminTemplates().map(meta => ({ meta, wordpress: false }))
      : []),
    ...(wordpress
      ? listWordpressTemplates().map(meta => ({ meta, wordpress: true }))
      : []),
  ];

  const templates: GalleryTemplate[] = metas.flatMap(({ meta, wordpress }) => {
    // Só leitura (sem clonar o site inteiro de cada template a cada requisição).
    const full = peekTemplate(meta.id);
    if (!full) return [];
    // A versão editada pelo admin master vale para todos (galeria e sites novos).
    const edited = overrides[meta.id];
    const site = edited ?? full.site;
    // Imagem pré-gerada enquanto o template não foi editado nem mudou; senão a miniatura ao vivo.
    // A cópia do WordPress começa igual ao original, então reaproveita a imagem dele.
    const image = edited ? null : templateThumb(wordpressSourceId(meta.id));
    return [
      {
        exclusivity: exclusivity[meta.id],
        // Template do WordPress excluído da lista (só visual): vai para "Excluídos".
        hidden: (wordpress && hidden.has(meta.id)) || undefined,
        id: meta.id,
        master: devAvailable
          ? {
              draft: meta.id in draftInfo,
              draftAt: draftInfo[meta.id]?.at ?? undefined,
              draftBy: draftInfo[meta.id]?.by ?? undefined,
              edited: meta.id in overrides,
            }
          : undefined,
        name: meta.name,
        // Premium vale só para quem não tem exclusividade ligada (Exclusivo tem o selo dele).
        premium: premium.has(meta.id) || undefined,
        previewBackground: site.theme.bg ?? "#030712",
        tags: wordpress ? meta.tags.filter(t => t !== "WordPress") : meta.tags,
        thumb: image ? (
          <TemplateThumbImage
            alt={`Prévia do template ${meta.name}`}
            thumb={image}
          />
        ) : (
          // Template editado (ou imagem velha): a miniatura vem à parte, só quando o cartão aparece.
          <LiveThumb
            name={meta.name}
            templateId={meta.id}
            version={thumbnailHash(site)}
          />
        ),
        wordpress,
      },
    ];
  });

  return (
    <Frame
      back
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Novo site" },
      ]}
      icon={<LayoutTemplate className="size-[15px]" />}
      step={1}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-20 md:px-10">
        <TemplateGallery
          aiAvailable={canUseAiBuilder(user)}
          devAvailable={devAvailable}
          templates={templates}
        />
      </div>
    </Frame>
  );
}
