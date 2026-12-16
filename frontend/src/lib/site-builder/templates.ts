import {
  getTemplate,
  type Site,
  type SiteTemplate,
  siteSchema,
  swapDeadPhotos,
} from "@repo/site-builder";
import { eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgBuilderTemplateOverride, pgUser } from "@/lib/db/schema";

/**
 * Versões dos templates editadas à mão pelo admin master (`builder_template_overrides`), por id.
 * Nunca derruba a tela: se a tabela ainda não existe (migration não aplicada) ou o conteúdo guardado
 * é inválido, o template do código vale — a galeria e a criação de sites continuam funcionando.
 */
export async function getTemplateOverrides(): Promise<Record<string, Site>> {
  let rows: { content: unknown; templateId: string }[];
  try {
    rows = await db
      .select({
        content: pgBuilderTemplateOverride.content,
        templateId: pgBuilderTemplateOverride.templateId,
      })
      .from(pgBuilderTemplateOverride);
  } catch (error) {
    console.error(
      "[templates] não foi possível ler as versões editadas:",
      error
    );
    return {};
  }
  const out: Record<string, Site> = {};
  for (const row of rows) {
    // Linha só com rascunho (nunca publicada): vale o template do código.
    if (row.content == null) continue;
    const parsed = siteSchema.safeParse(row.content);
    // Fotos de um site de origem que saiu do ar (`swapDeadPhotos`) já vêm trocadas pelas novas, sem regravar o banco.
    if (parsed.success)
      out[row.templateId] = swapDeadPhotos(parsed.data, row.templateId);
    else
      console.error(`[templates] versão editada inválida: ${row.templateId}`);
  }
  return out;
}

/**
 * Rascunhos do modo Dev por template (`draft_content`): só quem edita templates os vê. Consulta separada da dos
 * publicados de propósito: se as colunas do rascunho ainda não existem (migration pendente), falha só aqui e os
 * templates publicados seguem valendo.
 */
export async function getTemplateDrafts(): Promise<Record<string, Site>> {
  let rows: { draft: unknown; templateId: string }[];
  try {
    rows = await db
      .select({
        draft: pgBuilderTemplateOverride.draftContent,
        templateId: pgBuilderTemplateOverride.templateId,
      })
      .from(pgBuilderTemplateOverride)
      .where(isNotNull(pgBuilderTemplateOverride.draftContent));
  } catch (error) {
    console.error("[templates] não foi possível ler os rascunhos:", error);
    return {};
  }
  const out: Record<string, Site> = {};
  for (const row of rows) {
    const parsed = siteSchema.safeParse(row.draft);
    if (parsed.success)
      out[row.templateId] = swapDeadPhotos(parsed.data, row.templateId);
  }
  return out;
}

/**
 * Quando e por quem cada rascunho do modo Dev foi salvo por último (o cartão da galeria mostra: o trabalho está guardado,
 * só falta publicar). Falhou a leitura: vazio, a galeria segue sem a linha.
 */
export async function getTemplateDraftInfo(): Promise<
  Record<string, { at: number; by: string | null }>
> {
  try {
    const rows = await db
      .select({
        at: pgBuilderTemplateOverride.draftUpdatedAt,
        name: pgUser.name,
        templateId: pgBuilderTemplateOverride.templateId,
      })
      .from(pgBuilderTemplateOverride)
      .leftJoin(pgUser, eq(pgUser.id, pgBuilderTemplateOverride.draftUpdatedBy))
      .where(isNotNull(pgBuilderTemplateOverride.draftContent));
    return Object.fromEntries(
      rows.flatMap(r =>
        r.at ? [[r.templateId, { at: r.at.getTime(), by: r.name ?? null }]] : []
      )
    );
  } catch (error) {
    console.error(
      "[templates] não foi possível ler quem salvou os rascunhos:",
      error
    );
    return {};
  }
}

/** O template como os usuários o veem: a versão editada pelo master, se houver, senão a do código. */
export async function getEffectiveTemplate(
  id: string
): Promise<SiteTemplate | undefined> {
  const base = getTemplate(id);
  if (!base) return undefined;
  const override = (await getTemplateOverrides())[id];
  return override ? { ...base, site: override } : base;
}

/** Colunas do rascunho e da versão publicada de um template (ver `draftRev` e `latestTemplateSite`). */
export const DRAFT_COLUMNS = {
  at: pgBuilderTemplateOverride.draftUpdatedAt,
  content: pgBuilderTemplateOverride.content,
  draft: pgBuilderTemplateOverride.draftContent,
};

interface DraftRow {
  at: Date | null;
  content: unknown;
  draft: unknown;
}

/**
 * Versão do rascunho do modo Dev (`rev` do editor): o instante do último salvamento, em ms; `""` sem rascunho (nunca
 * editado, publicado ou descartado). Muda a cada salvamento, de qualquer pessoa.
 */
export const draftRev = (row: DraftRow | undefined) =>
  row?.draft != null && row.at ? String(row.at.getTime()) : "";

/**
 * O que o editor do template mostra: o rascunho; sem ele, a versão publicada; sem ela, o template do código. As fotos de
 * um site de origem que saiu do ar vêm trocadas (`swapDeadPhotos`): todo caminho do editor (abrir, buscar a versão nova,
 * conflito ao salvar) passa por aqui, então a junção entre pessoas nunca vê os links antigos como alteração de alguém.
 */
export function latestTemplateSite(
  templateId: string,
  row: DraftRow | undefined
): Site | null {
  for (const v of [row?.draft, row?.content]) {
    if (v == null) continue;
    const parsed = siteSchema.safeParse(v);
    if (parsed.success) return swapDeadPhotos(parsed.data, templateId);
  }
  return getTemplate(templateId)?.site ?? null;
}

/**
 * O site do editor do template e a versão dele, lidos juntos (uma leitura só: nunca um site de uma versão e a `rev` de
 * outra). `draft`/`published`: há rascunho / versão publicada guardados. Erro na leitura sobe: quem abre o editor
 * nunca deve cair no template do código achando que é o rascunho (o próximo salvamento gravaria por cima dele).
 */
export async function readTemplateDraftState(templateId: string): Promise<{
  draft: boolean;
  published: boolean;
  rev: string;
  site: Site | null;
}> {
  const [row] = await db
    .select(DRAFT_COLUMNS)
    .from(pgBuilderTemplateOverride)
    .where(eq(pgBuilderTemplateOverride.templateId, templateId));
  return {
    draft: row?.draft != null,
    published: row?.content != null,
    rev: draftRev(row),
    site: latestTemplateSite(templateId, row),
  };
}
