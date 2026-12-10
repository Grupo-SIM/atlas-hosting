import { sql } from "drizzle-orm";
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { pgUser } from "./user";

/**
 * Cursores ao vivo no editor de sites e templates (como no Figma): só o admin master liga. Uma linha só (`id` =
 * `global`); sem linha, desligado. `mode`: `off`, `all` (todos que editam) ou `some` (só `user_ids`).
 */
export const pgBuilderLiveCursors = pgTable("builder_live_cursors", {
  id: text("id").primaryKey(),
  mode: text("mode", { enum: ["off", "all", "some"] })
    .notNull()
    .default("off"),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  updatedBy: uuid("updated_by").references(() => pgUser.id, {
    onDelete: "set null",
  }),
  userIds: uuid("user_ids").array().notNull().default(sql`'{}'::uuid[]`),
});
