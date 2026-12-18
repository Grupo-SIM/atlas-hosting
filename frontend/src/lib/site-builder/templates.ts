import {
  getTemplate,
  type Site,
  type SiteTemplate,
  siteSchema,
  swapDeadPhotos,
} from "@repo/site-builder";
import { eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  pgBuilderHiddenTemplate,
  pgBuilderTemplateOverride,
  pgUser,
} from "@/lib/db/schema";

/** Conteúdo publicado guardado → site (inválido: `null`, vale o template do código). */
function parseOverride(templateId: string, content: unknown): Site | null {
  const parsed = siteSchema.safeParse(content);
  // Fotos de um site de origem que saiu do ar (`swapDeadPhotos`) já vêm trocadas pelas novas, sem regravar o banco.
  if (parsed.success) return swapDeadPhotos(parsed.data, templateId);
  console.error(`[templates] versão editada inválida: ${templateId}`);
  return null;
}

/**
 * Versões publicadas já lidas, por template, com a data e o tamanho de quando foram lidas. A galeria abre a toda hora
 * e cada versão tem até alguns MB: ler e validar todas a cada abertura deixava a tela lenta (pior a cada template
 * publicado). Cada abertura só confere data e tamanho (consulta leve, sem abrir o conteúdo) e relê só o que mudou.
 * "Publicar no template" grava `updated_at` (`template-actions.ts`), então a versão nova aparece na abertura seguinte.
 * Os sites daqui são compartilhados entre requisições: só leitura.
 */
const overrideCache = new Map<string, { key: string; site: Site | null }>();
/** Data e tamanho guardado do conteúdo (lido sem abrir o conteúdo): muda se alguém regravar a versão, mesmo à mão. */
const HEAD_COLUMNS = {
  at: pgBuilderTemplateOverride.updatedAt,
  size: sql<number>`pg_column_size(${pgBuilderTemplateOverride.content})`,
  templateId: pgBuilderTemplateOverride.templateId,
};
const headKey = (h: { at: Date; size: number | string | null }) =>
  `${h.at.getTime()}:${h.size ?? 0}`;

/**
 * Versões dos templates editadas à mão pelo admin master (`builder_template_overrides`), por id.
 * Nunca derruba a tela: se a tabela ainda não existe (migration não aplicada) ou o conteúdo guardado
 * é inválido, o template do código vale — a galeria e a criação de sites continuam funcionando.
 */
export async function getTemplateOverrides(): Promise<Record<string, Site>> {
  try {
    const heads = await db
      .select(HEAD_COLUMNS)
      .from(pgBuilderTemplateOverride)
      .where(isNotNull(pgBuilderTemplateOverride.content));
    const stale = heads.filter(
      h => overrideCache.get(h.templateId)?.key !== headKey(h)
    );
    if (stale.length) {
      const rows = await db
        .select({ ...HEAD_COLUMNS, content: pgBuilderTemplateOverride.content })
        .from(pgBuilderTemplateOverride)
        .where(
          inArray(
            pgBuilderTemplateOverride.templateId,
            stale.map(h => h.templateId)
          )
        );
      for (const row of rows)
        overrideCache.set(row.templateId, {
          key: headKey(row),
          // Linha só com rascunho (nunca publicada): vale o template do código.
          site:
            row.content == null
              ? null
              : parseOverride(row.templateId, row.content),
        });
    }
    // Publicação desfeita (linha apagada ou sem conteúdo): sai do cache.
    const live = new Set(heads.map(h => h.templateId));
    for (const id of overrideCache.keys())
      if (!live.has(id)) overrideCache.delete(id);
    const out: Record<string, Site> = {};
    for (const h of heads) {
      const site = overrideCache.get(h.templateId)?.site;
      if (site) out[h.templateId] = site;
    }
    return out;
  } catch (error) {
    console.error(
      "[templates] não foi possível ler as versões editadas:",
      error
    );
    return {};
  }
}

/** A versão publicada de um template só (uma linha, sem ler as dos outros). Mesmas regras de `getTemplateOverrides`. */
export async function getTemplateOverride(
  templateId: string
): Promise<Site | null> {
  try {
    const [row] = await db
      .select({ content: pgBuilderTemplateOverride.content })
      .from(pgBuilderTemplateOverride)
      .where(eq(pgBuilderTemplateOverride.templateId, templateId));
    return row?.content == null ? null : parseOverride(templateId, row.content);
  } catch (error) {
    console.error("[templates] não foi possível ler a versão editada:", error);
    return null;
  }
}

/** O rascunho do modo Dev de um template só (a prévia do rascunho). Falhou a leitura ou não há: `null`. */
export async function getTemplateDraft(
  templateId: string
): Promise<Site | null> {
  try {
    const [row] = await db
      .select({ draft: pgBuilderTemplateOverride.draftContent })
      .from(pgBuilderTemplateOverride)
      .where(eq(pgBuilderTemplateOverride.templateId, templateId));
    if (row?.draft == null) return null;
    const parsed = siteSchema.safeParse(row.draft);
    return parsed.success ? swapDeadPhotos(parsed.data, templateId) : null;
  } catch (error) {
    console.error("[templates] não foi possível ler o rascunho:", error);
    return null;
  }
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
  Record<string, { at: number | null; by: string | null }>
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
    // Todo rascunho entra (é por aqui que a galeria sabe quais existem), mesmo sem a data (rascunho antigo).
    return Object.fromEntries(
      rows.map(r => [
        r.templateId,
        { at: r.at ? r.at.getTime() : null, by: r.name ?? null },
      ])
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
  // Só a linha deste template (abrir um site ou a prévia não lê as versões de todos).
  const override = await getTemplateOverride(id);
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
  // A versão publicada (até alguns MB) só vem se o rascunho não servir: na maioria das vezes ele existe e basta.
  const [head] = await db
    .select({
      at: DRAFT_COLUMNS.at,
      draft: DRAFT_COLUMNS.draft,
      published: sql<boolean>`${pgBuilderTemplateOverride.content} is not null`,
    })
    .from(pgBuilderTemplateOverride)
    .where(eq(pgBuilderTemplateOverride.templateId, templateId));
  const parsedDraft =
    head?.draft == null ? null : siteSchema.safeParse(head.draft);
  let site = parsedDraft?.success
    ? swapDeadPhotos(parsedDraft.data, templateId)
    : null;
  if (!site && head?.published) {
    const [row] = await db
      .select({ content: DRAFT_COLUMNS.content })
      .from(pgBuilderTemplateOverride)
      .where(eq(pgBuilderTemplateOverride.templateId, templateId));
    const parsed = siteSchema.safeParse(row?.content);
    if (parsed.success) site = swapDeadPhotos(parsed.data, templateId);
  }
  // Sem rascunho nem versão publicada válidos: o template do código (como `latestTemplateSite`).
  return {
    draft: head?.draft != null,
    published: Boolean(head?.published),
    rev: draftRev(
      head ? { at: head.at, content: null, draft: head.draft } : undefined
    ),
    site: site ?? getTemplate(templateId)?.site ?? null,
  };
}

/**
 * Templates tirados da lista da galeria (só visual, ver `pgBuilderHiddenTemplate`). Sem a tabela (migration
 * `0026_builder_hidden_templates.sql` ainda não aplicada) nenhum fica escondido.
 */
export async function getHiddenTemplateIds(): Promise<Set<string>> {
  try {
    const rows = await db
      .select({ id: pgBuilderHiddenTemplate.templateId })
      .from(pgBuilderHiddenTemplate);
    return new Set(rows.map(row => row.id));
  } catch (error) {
    console.warn("[templates] sem builder_hidden_templates:", error);
    return new Set();
  }
}
