"use server";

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
 * Define a margem de um fornecedor (`category = "*"`) ou de uma categoria dele. Remover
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

  // Toda margem é obrigatória: sem ela o preço não tem como ser calculado (não há valor de reserva em env nem no código).
  const marginPercent = parseMarginInput(rawPercent);
  if (marginPercent === null)
    return {
      error: `Informe uma margem entre 0 e ${MAX_MARGIN_PERCENT}%.`,
      ok: false,
    };

  try {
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
