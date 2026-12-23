"use server";

import { editsEverything, getTemplate, type Site } from "@repo/site-builder";
import { getBuilderUser, getTemplateEditor } from "@/lib/site-builder/access";
import { resolveSiteActor } from "@/lib/site-builder/delegation";
import { getEffectiveTemplate } from "@/lib/site-builder/templates";
import { mayEditTemplate } from "@/lib/site-builder/wordpress-access";

/**
 * "Restaurar original" no editor de um site: o template como os usuários o veem (versão do master, se houver). Lido só
 * no clique — o template chega a ter mais de 1 MB e ia junto a cada abertura do editor. Mesmas regras da página: quem
 * pode abrir o site e edita ele inteiro. `null`: sem acesso ou sem template.
 */
export async function loadSiteOriginal(siteId: string): Promise<Site | null> {
  const user = await getBuilderUser();
  if (!user) return null;
  const actor = await resolveSiteActor(user, siteId);
  if (!actor?.site.templateId) return null;
  if (actor.member && !editsEverything(actor.member.permissions)) return null;
  return (await getEffectiveTemplate(actor.site.templateId))?.site ?? null;
}

/** "Restaurar original" no modo Dev: o template do código. Só quem pode editar este template. */
export async function loadTemplateOriginal(
  templateId: string
): Promise<Site | null> {
  const user = await getTemplateEditor();
  if (!(user && mayEditTemplate(user, templateId))) return null;
  return getTemplate(templateId)?.site ?? null;
}
