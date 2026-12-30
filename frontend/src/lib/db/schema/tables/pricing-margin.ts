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
 * todas as categorias do fornecedor; uma linha da categoria vence a do fornecedor. Toda categoria vendida tem
 * linha (migrations 0027 e 0028 criam as iniciais); sem ela o preço falha em vez de cair em valor de reserva.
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
