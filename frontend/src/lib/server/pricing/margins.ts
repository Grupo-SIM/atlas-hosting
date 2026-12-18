import "server-only";
import { db } from "@/lib/db";
import { pgPricingMargin } from "@/lib/db/schema";
import {
  type MarginCategory,
  type MarginRow,
  resolveMargin,
  supplierOfCategory,
  vpsScaleFor,
} from "@/lib/pricing/margins";

/**
 * Todas as margens configuradas. Se a tabela ainda não existe (migration pendente) ou a consulta falha, devolve vazio:
 * os preços seguem como antes, nunca quebram.
 */
export async function loadMargins(): Promise<MarginRow[]> {
  try {
    return await db
      .select({
        category: pgPricingMargin.category,
        marginPercent: pgPricingMargin.marginPercent,
        supplier: pgPricingMargin.supplier,
      })
      .from(pgPricingMargin);
  } catch {
    return [];
  }
}

/** Margem (%) configurada para a categoria, ou `null` se ninguém configurou (vale o comportamento de antes). */
export async function getMarginOverride(
  category: MarginCategory
): Promise<number | null> {
  const supplier = supplierOfCategory(category);
  if (!supplier) return null;
  return resolveMargin(await loadMargins(), supplier.key, category);
}

/** Fator sobre os preços de catálogo de VPS/VDS/Storage (1 = sem alteração). */
export async function getVpsScale(
  category: "storage-vps" | "vds" | "vps"
): Promise<number> {
  return vpsScaleFor(await getMarginOverride(category));
}
