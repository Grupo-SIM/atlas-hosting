"use server";

import {
  adBlocksOf,
  getTemplate,
  isWordpressTemplate,
  keepAdSpaces,
  type Site,
  siteSchema,
} from "@repo/site-builder";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import {
  pgBuilderHiddenTemplate,
  pgBuilderTemplateOverride,
} from "@/lib/db/schema";
import {
  FORBIDDEN_MESSAGE,
  getTemplateEditor,
} from "@/lib/site-builder/access";
import { adPlacingFor } from "@/lib/site-builder/ad-placing";
import { checkSiteContent } from "@/lib/site-builder/site-content";
import {
  DRAFT_COLUMNS,
  draftRev,
  latestTemplateSite,
  readTemplateDraftState,
} from "@/lib/site-builder/templates";
import { mayEditTemplate } from "@/lib/site-builder/wordpress-access";

type ActionResult = { aviso?: string; ok: true } | { error: string; ok: false };

/** Quem pode mexer neste template: "Editar templates", e as cópias do WordPress só o admin master (`mayEditTemplate`). */
async function editorFor(templateId: string) {
  const user = await getTemplateEditor();
  return user && mayEditTemplate(user, templateId) ? user : null;
}

const refresh = (templateId: string) => {
  revalidatePath("/criador-de-sites/novo");
  revalidatePath(`/criador-de-sites/preview/${templateId}`);
};

export type TemplateDraftSave =
  | { aviso?: string; ok: true; rev: string }
  | {
      /** Outra pessoa salvou depois da versão `rev` que o editor mandou: nada foi gravado; o editor junta e salva. */
      conflito?: { rev: string; site: Site };
      error: string;
      ok: false;
    };

/**
 * Salva o **rascunho** do modo Dev (o editor chama sozinho a cada alteração). Clientes não veem: só
 * `publishTemplateDraft` torna a versão fixa. Só quem pode editar templates.
 *
 * Várias pessoas editam o mesmo template ao mesmo tempo: o editor manda a versão (`rev`) em que se baseou. Se outra
 * pessoa salvou depois dela, nada é gravado e a resposta traz o rascunho de agora (`conflito`) para o editor juntar
 * com o que fez e salvar de novo — sem isso, cada salvamento apagava o que os outros tinham feito. Sem `rev` (editor
 * aberto antes desta regra), grava como antes.
 */
export async function saveTemplateDraft(
  templateId: string,
  content: unknown,
  rev?: string
): Promise<TemplateDraftSave> {
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  if (!getTemplate(templateId)) {
    return { error: "Template não encontrado.", ok: false };
  }
  const parsed = checkSiteContent(content);
  if (!parsed.ok) return { error: parsed.error, ok: false };
  const placing = await adPlacingFor();
  try {
    return await db.transaction(async (tx): Promise<TemplateDraftSave> => {
      // A linha existe antes do FOR UPDATE: dois primeiros salvamentos ao mesmo tempo esperam um pelo outro.
      await tx
        .insert(pgBuilderTemplateOverride)
        .values({ templateId })
        .onConflictDoNothing();
      const [row] = await tx
        .select(DRAFT_COLUMNS)
        .from(pgBuilderTemplateOverride)
        .where(eq(pgBuilderTemplateOverride.templateId, templateId))
        .for("update");
      const now = draftRev(row);
      const latest = latestTemplateSite(templateId, row);
      if (typeof rev === "string" && rev !== now) {
        const site = latest;
        if (site)
          return {
            conflito: { rev: now, site },
            error: "Outra pessoa salvou este template antes.",
            ok: false,
          };
      }
      // Espaço de anúncio novo só entra pelo admin master ("Restaurar original" traz os do template do código).
      const code = getTemplate(templateId)?.site;
      const draft =
        placing === "user" && latest
          ? keepAdSpaces(latest, parsed.site, code && adBlocksOf(code).keys())
              .site
          : parsed.site;
      // Sempre depois da versão anterior, mesmo com dois salvamentos no mesmo milissegundo.
      const at = new Date(Math.max(Date.now(), (row?.at?.getTime() ?? 0) + 1));
      await tx
        .update(pgBuilderTemplateOverride)
        .set({
          draftContent: draft,
          draftUpdatedAt: at,
          draftUpdatedBy: user.id,
        })
        .where(eq(pgBuilderTemplateOverride.templateId, templateId));
      // Rastro de cada salvamento nos logs do servidor: quem, quando e o tamanho — para conferir que o trabalho chegou.
      console.info(
        `[templates] rascunho salvo: ${templateId} por ${user.email} (${JSON.stringify(draft).length} bytes, rev ${at.getTime()})`
      );
      return { aviso: parsed.aviso, ok: true, rev: String(at.getTime()) };
    });
  } catch (error) {
    console.error("[templates] falha ao salvar o rascunho:", error);
    return { error: "Não foi possível salvar o rascunho.", ok: false };
  }
}

/**
 * O editor pergunta de tempos em tempos (e ao voltar para a aba) se há versão mais nova que a `rev` dele. Sem
 * mudança, responde só a versão; com mudança, também o site, que o editor junta com o que tem.
 */
export async function latestTemplateDraft(
  templateId: string,
  rev: string
): Promise<
  { ok: true; rev: string; site?: Site } | { error: string; ok: false }
> {
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  if (!getTemplate(templateId)) {
    return { error: "Template não encontrado.", ok: false };
  }
  try {
    // Só a data primeiro: na maioria das vezes nada mudou e o site (grande) não precisa vir.
    const [head] = await db
      .select({ at: pgBuilderTemplateOverride.draftUpdatedAt })
      .from(pgBuilderTemplateOverride)
      .where(eq(pgBuilderTemplateOverride.templateId, templateId));
    if (head?.at && String(head.at.getTime()) === rev) return { ok: true, rev };
    const state = await readTemplateDraftState(templateId);
    if (state.rev === rev || !state.site) return { ok: true, rev };
    return { ok: true, rev: state.rev, site: state.site };
  } catch (error) {
    console.error("[templates] falha ao ler o rascunho:", error);
    return { error: "Não foi possível ler o rascunho.", ok: false };
  }
}

/**
 * "Publicar no template": o rascunho vira a versão fixa. A partir daqui galeria, prévia e "Usar este template" entregam
 * esta versão (sites já criados não mudam). O rascunho é limpo.
 */
export async function publishTemplateDraft(
  templateId: string
): Promise<ActionResult> {
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    const published = await db.transaction(async tx => {
      const [row] = await tx
        .select({ draft: pgBuilderTemplateOverride.draftContent })
        .from(pgBuilderTemplateOverride)
        .where(eq(pgBuilderTemplateOverride.templateId, templateId))
        .for("update");
      const parsed = siteSchema.safeParse(row?.draft);
      if (!parsed.success) return false;
      await tx
        .update(pgBuilderTemplateOverride)
        .set({
          content: parsed.data,
          draftContent: null,
          draftUpdatedAt: null,
          draftUpdatedBy: null,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(eq(pgBuilderTemplateOverride.templateId, templateId));
      return true;
    });
    if (!published) {
      return { error: "Não há alterações salvas para publicar.", ok: false };
    }
  } catch (error) {
    console.error("[templates] falha ao publicar o rascunho:", error);
    return { error: "Não foi possível publicar o template.", ok: false };
  }
  refresh(templateId);
  return { ok: true };
}

/** Joga fora o rascunho: o editor volta a mostrar a versão fixa (ou a do código, se nunca foi publicada). */
export async function discardTemplateDraft(
  templateId: string
): Promise<ActionResult> {
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    await db
      .update(pgBuilderTemplateOverride)
      .set({ draftContent: null, draftUpdatedAt: null, draftUpdatedBy: null })
      .where(eq(pgBuilderTemplateOverride.templateId, templateId));
    // Linha que só tinha rascunho (nunca publicada) não serve para nada: sai.
    await db
      .delete(pgBuilderTemplateOverride)
      .where(
        and(
          eq(pgBuilderTemplateOverride.templateId, templateId),
          isNull(pgBuilderTemplateOverride.content)
        )
      );
  } catch (error) {
    console.error("[templates] falha ao descartar o rascunho:", error);
    return { error: "Não foi possível descartar o rascunho.", ok: false };
  }
  refresh(templateId);
  return { ok: true };
}

/** "Descartar edições": apaga a versão fixa **e** o rascunho; o template volta a ser o do código. */
export async function resetTemplateOverride(
  templateId: string
): Promise<ActionResult> {
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    await db
      .delete(pgBuilderTemplateOverride)
      .where(eq(pgBuilderTemplateOverride.templateId, templateId));
  } catch (error) {
    console.error("[templates] falha ao descartar a versão editada:", error);
    return { error: "Não foi possível restaurar o template.", ok: false };
  }
  refresh(templateId);
  return { ok: true };
}

/**
 * "Excluir" um template do WordPress: só tira da lista (Templates do WordPress e Importados do WordPress). Nada é
 * apagado: os sites que usam o template continuam abrindo e editando em Meus sites, e as edições dele ficam
 * guardadas. Volta pela lista "Excluídos".
 */
export async function hideWordpressTemplate(
  templateId: string
): Promise<ActionResult> {
  if (!(isWordpressTemplate(templateId) && getTemplate(templateId)))
    return {
      error: "Só os templates do WordPress podem sair da lista.",
      ok: false,
    };
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    await db
      .insert(pgBuilderHiddenTemplate)
      .values({ hiddenBy: user.id, templateId })
      .onConflictDoNothing();
  } catch (error) {
    console.error("[templates] falha ao tirar o template da lista:", error);
    return {
      error: "Não foi possível excluir o template da lista.",
      ok: false,
    };
  }
  refresh(templateId);
  return { ok: true };
}

/** Traz de volta para a lista um template do WordPress excluído. */
export async function unhideWordpressTemplate(
  templateId: string
): Promise<ActionResult> {
  if (!isWordpressTemplate(templateId))
    return { error: "Template não encontrado.", ok: false };
  const user = await editorFor(templateId);
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    await db
      .delete(pgBuilderHiddenTemplate)
      .where(eq(pgBuilderHiddenTemplate.templateId, templateId));
  } catch (error) {
    console.error(
      "[templates] falha ao voltar o template para a lista:",
      error
    );
    return {
      error: "Não foi possível voltar o template para a lista.",
      ok: false,
    };
  }
  refresh(templateId);
  return { ok: true };
}
