"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { pgPricingMargin } from "@/lib/db/schema";
import { requireAreaAction } from "@/lib/permissions/access";
import {
  ALL_CATEGORIES,
  MAX_MARGIN_PERCENT,
  parseMarginInput,
  supplierDef,
} from "@/lib/pricing/margins";

type Result = { ok: true } | { error: string; ok: false };

/**
 * Define (ou, com valor vazio, remove) a margem de um fornecedor (`category = "*"`) ou de uma categoria dele. Remover
 * devolve a categoria ao comportamento de antes. Toda chamada refaz a checagem de área: Server Actions são POSTs públicos.
 */
export async function saveMarginAction(
  supplier: string,
  category: string,
  rawPercent: string
): Promise<Result> {
  const admin = await requireAreaAction("admin_finance", "edit");
  if (!admin)
    return { error: "Sem permissão para editar o Financeiro.", ok: false };

  const def = supplierDef(String(supplier));
  const validCategory =
    category === ALL_CATEGORIES ||
    def?.categories.some(c => c.key === category);
  if (!(def && validCategory))
    return { error: "Fornecedor ou categoria inválidos.", ok: false };

  const where = and(
    eq(pgPricingMargin.supplier, def.key),
    eq(pgPricingMargin.category, category)
  );

  if (
    def.key === "namecheap" &&
    category === "domains" &&
    String(rawPercent ?? "").trim() === ""
  )
    return { error: "A margem de domínios é obrigatória.", ok: false };

  try {
    if (String(rawPercent ?? "").trim() === "") {
      await db.delete(pgPricingMargin).where(where);
    } else {
      const marginPercent = parseMarginInput(rawPercent);
      if (marginPercent === null)
        return {
          error: `Informe uma margem entre 0 e ${MAX_MARGIN_PERCENT}%.`,
          ok: false,
        };
      await db
        .insert(pgPricingMargin)
        .values({
          category,
          marginPercent,
          supplier: def.key,
          updatedBy: admin.id,
        })
        .onConflictDoUpdate({
          set: { marginPercent, updatedAt: new Date(), updatedBy: admin.id },
          target: [pgPricingMargin.supplier, pgPricingMargin.category],
        });
    }
  } catch (error) {
    console.error("[financeiro] erro ao salvar margem", error);
    return {
      error:
        "Não foi possível salvar. Confirme se a migration 0025_pricing_margins.sql foi aplicada.",
      ok: false,
    };
  }

  revalidatePath("/admin/financeiro");
  revalidatePath("/vps-plans");
  return { ok: true };
}
