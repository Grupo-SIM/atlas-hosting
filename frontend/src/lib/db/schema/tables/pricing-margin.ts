import {
  doublePrecision,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { pgUser } from "./user";

/**
 * Margem (% sobre o custo do fornecedor) configurada em Administração → Financeiro. `category = '*'` vale para
 * todas as categorias do fornecedor; uma linha da categoria vence a do fornecedor. Sem linha, vale o comportamento
 * de antes (VPS: custo × 2, domínios: sempre tem linha (migration 0027), e-mail: `PURELYMAIL_PROFIT_FEE`).
 */
export const pgPricingMargin = pgTable(
  "pricing_margins",
  {
    category: text("category").notNull().default("*"),
    marginPercent: doublePrecision("margin_percent").notNull(),
    supplier: text("supplier").notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
    updatedBy: uuid("updated_by").references(() => pgUser.id, {
      onDelete: "set null",
    }),
  },
  table => [primaryKey({ columns: [table.supplier, table.category] })]
);

export type PricingMargin = typeof pgPricingMargin.$inferSelect;
