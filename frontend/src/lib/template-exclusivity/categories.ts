import { db } from "@/lib/db";
import { pgTemplateCategory } from "@/lib/db/schema";

/** Categoria de um template na galeria. Exclusivo vem da exclusividade; Premium, de `template_categories`. */
export type TemplateCategory = "normal" | "premium" | "exclusive";

/**
 * Ids dos templates Premium. Sem a tabela (migration `0025_template_categories.sql` ainda não aplicada) ou com o banco
 * fora, nenhum é Premium: a galeria e o admin seguem funcionando como antes.
 */
export async function getPremiumTemplateIds(): Promise<Set<string>> {
  try {
    const rows = await db
      .select({
        category: pgTemplateCategory.category,
        id: pgTemplateCategory.templateId,
      })
      .from(pgTemplateCategory);
    return new Set(
      rows.filter(row => row.category === "premium").map(row => row.id)
    );
  } catch (error) {
    console.warn("[CATEGORIAS] Sem template_categories:", error);
    return new Set();
  }
}
