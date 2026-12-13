import { relations } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { pgBuilderSite } from "./site-builder";
import { pgUser } from "./user";

export const pgAiBuilderSubscription = pgTable("ai_builder_subscriptions", {
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  currentPeriodEnd: timestamp("current_period_end", { mode: "date" }),
  id: uuid("id").primaryKey().defaultRandom(),
  plan: text("plan").notNull().default("starter"),
  status: text("status", {
    enum: ["pending", "active", "canceled", "past_due"],
  })
    .notNull()
    .default("pending"),
  userId: uuid("user_id")
    .notNull()
    .references(() => pgUser.id, { onDelete: "cascade" }),
});

export const pgAiBuilderUsage = pgTable("ai_builder_usage", {
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  id: uuid("id").primaryKey().defaultRandom(),
  inputTokens: integer("input_tokens").notNull().default(0),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  model: text("model").notNull(),
  outputTokens: integer("output_tokens").notNull().default(0),
  userId: uuid("user_id")
    .notNull()
    .references(() => pgUser.id, { onDelete: "cascade" }),
});

/** 1 crédito visual = 100 unidades, para permitir custos como 0,5. */
export const pgAiBuilderCreditLot = pgTable(
  "ai_builder_credit_lots",
  {
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    creditType: text("credit_type", {
      enum: ["monthly", "topup", "refund"],
    }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    grantedUnits: integer("granted_units").notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    remainingUnits: integer("remaining_units").notNull(),
    sourceReference: text("source_reference").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
  },
  table => [
    index("ai_builder_credit_lots_user_expiry_idx").on(
      table.userId,
      table.expiresAt
    ),
  ]
);

export const pgAiBuilderCreditLedger = pgTable(
  "ai_builder_credit_ledger",
  {
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    deltaUnits: integer("delta_units").notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    reason: text("reason").notNull(),
    requestId: text("request_id").unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
  },
  table => [
    index("ai_builder_credit_ledger_user_created_idx").on(
      table.userId,
      table.createdAt
    ),
  ]
);

/** Mensagens das conversas do "Criar com Atlas IA". A conversa é o próprio site: excluí-lo apaga as mensagens. */
export const pgAiBuilderMessage = pgTable(
  "ai_builder_messages",
  {
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    role: text("role", { enum: ["assistant", "user"] }).notNull(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => pgBuilderSite.id, { onDelete: "cascade" }),
    /** O que a IA alterou no site nesta resposta. */
    steps: jsonb("steps").$type<string[]>(),
  },
  table => [
    index("ai_builder_messages_site_created_idx").on(
      table.siteId,
      table.createdAt
    ),
  ]
);

export const aiBuilderSubscriptionRelations = relations(
  pgAiBuilderSubscription,
  ({ one }) => ({
    user: one(pgUser, {
      fields: [pgAiBuilderSubscription.userId],
      references: [pgUser.id],
    }),
  })
);

export const aiBuilderUsageRelations = relations(
  pgAiBuilderUsage,
  ({ one }) => ({
    user: one(pgUser, {
      fields: [pgAiBuilderUsage.userId],
      references: [pgUser.id],
    }),
  })
);

export const aiBuilderCreditLotRelations = relations(
  pgAiBuilderCreditLot,
  ({ one }) => ({
    user: one(pgUser, {
      fields: [pgAiBuilderCreditLot.userId],
      references: [pgUser.id],
    }),
  })
);

export const aiBuilderCreditLedgerRelations = relations(
  pgAiBuilderCreditLedger,
  ({ one }) => ({
    user: one(pgUser, {
      fields: [pgAiBuilderCreditLedger.userId],
      references: [pgUser.id],
    }),
  })
);

export type AiBuilderSubscription = typeof pgAiBuilderSubscription.$inferSelect;
