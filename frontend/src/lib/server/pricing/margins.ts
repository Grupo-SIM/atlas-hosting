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

/** Margem (%) salva em Administração → Financeiro para a categoria, ou `null` se não há linha. */
export async function getMargin(
  category: MarginCategory
): Promise<number | null> {
  const supplier = supplierOfCategory(category);
  if (!supplier) return null;
  return resolveMargin(await loadMargins(), supplier.key, category);
}

/**
 * Margem da categoria, obrigatória: não há valor de reserva em env nem no código. Sem a linha (migrations 0027 e 0028
 * pendentes ou margem apagada no banco), lança erro em vez de vender a custo.
 */
export async function requireMargin(category: MarginCategory): Promise<number> {
  const margin = await getMargin(category);
  if (margin === null) {
    throw new Error(
      `Margem de "${category}" não configurada (Administração → Financeiro). Aplique as migrations de margens.`
    );
  }
  return margin;
}

/** Fator sobre os preços de catálogo de VPS/VDS/Storage, que já vêm com custo × 2 (100%). */
export async function getVpsScale(
  category: "storage-vps" | "vds" | "vps"
): Promise<number> {
  return vpsScaleFor(await requireMargin(category));
}
