import type { Site } from "@repo/site-builder";
import { relations, sql } from "drizzle-orm";
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { pgUser } from "./user";
import { pgVpsServers } from "./vps";

/**
 * Site do Criador de Sites. Páginas, posts, categorias, menu e tema vivem juntos em
 * `content` (formato `Site` do @repo/site-builder) — o editor salva o site inteiro.
 */
export const pgBuilderSite = pgTable(
  "builder_sites",
  {
    content: jsonb("content").$type<Site>().notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    /** Quando o site foi bloqueado porque outra pessoa tem a exclusividade do template. */
    exclusivityBlockedAt: timestamp("exclusivity_blocked_at", { mode: "date" }),
    /** Prazo para o site sair do ar por causa da exclusividade de outra pessoa. */
    exclusivityDeadlineAt: timestamp("exclusivity_deadline_at", {
      mode: "date",
    }),
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    templateId: text("template_id").notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
  },
  table => [index("builder_sites_user_id_idx").on(table.userId)]
);

export const builderSiteRelations = relations(pgBuilderSite, ({ one }) => ({
  user: one(pgUser, {
    fields: [pgBuilderSite.userId],
    references: [pgUser.id],
  }),
}));

/**
 * Subcontas "só posts": a conta principal (dona do site) cria uma subconta e escolhe em quais sites ela pode criar,
 * editar, excluir e publicar posts — e mais nada (o servidor grava só os posts; ver `mergePostsOnly`).
 */
export const pgBuilderSiteMember = pgTable(
  "builder_site_members",
  {
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    /** Conta principal que liberou o site (o dono do site). */
    createdBy: uuid("created_by").references(() => pgUser.id, {
      onDelete: "set null",
    }),
    role: text("role", { enum: ["posts"] })
      .default("posts")
      .notNull(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => pgBuilderSite.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
  },
  table => [
    primaryKey({ columns: [table.siteId, table.userId] }),
    index("builder_site_members_user_idx").on(table.userId),
  ]
);

export type BuilderSiteMember = typeof pgBuilderSiteMember.$inferSelect;

/**
 * Nível de acesso de cada usuário da conta (subconta) no Criador de Sites: `admin` (tudo, inclusive gerenciar os
 * outros usuários), `editor` (só as funções de `permissions`) ou `viewer` (só vê). As funções são as de
 * `SITE_PERMISSIONS` (`@repo/site-builder`); quais sites ele abre continua em `builder_site_members`. Subconta sem
 * linha aqui é a de antes dos níveis ("só posts": Posts + Publicar). Ver `lib/site-builder/members.ts`.
 */
export const pgBuilderMemberAccess = pgTable("builder_member_access", {
  permissions: text("permissions").array().default(sql`'{}'::text[]`).notNull(),
  role: text("role", { enum: ["admin", "editor", "viewer"] })
    .default("editor")
    .notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  /** Quem definiu o acesso por último (a conta principal ou um administrador da equipe). */
  updatedBy: uuid("updated_by").references(() => pgUser.id, {
    onDelete: "set null",
  }),
  userId: uuid("user_id")
    .primaryKey()
    .references(() => pgUser.id, { onDelete: "cascade" }),
});

export type BuilderMemberAccess = typeof pgBuilderMemberAccess.$inferSelect;

/**
 * Visualizações de cada post de um site publicado, por dia (fuso de São Paulo). O script do site avisa a visita
 * (uma por sessão do navegador); os blocos "Mais lidos" somam o período escolhido. Sem dado pessoal: só a contagem.
 */
export const pgBuilderPostView = pgTable(
  "builder_post_views",
  {
    day: date("day", { mode: "string" }).notNull(),
    postId: text("post_id").notNull(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => pgBuilderSite.id, { onDelete: "cascade" }),
    views: integer("views").default(0).notNull(),
  },
  table => [
    primaryKey({ columns: [table.siteId, table.postId, table.day] }),
    index("builder_post_views_site_day_idx").on(table.siteId, table.day),
  ]
);

/**
 * Histórico dos posts de cada site, gravado a cada salvamento do editor e a cada publicação: quem criou, excluiu,
 * trocou título ou endereço, e os posts que o servidor manteve porque o editor que salvou não os conhecia. Serve para
 * entender um post que "sumiu" do ar. Gravar aqui nunca impede o salvamento (sem a tabela, só vai para o log).
 */
export const pgBuilderPostEvent = pgTable(
  "builder_post_events",
  {
    action: text("action").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    id: uuid("id").primaryKey().defaultRandom(),
    postId: text("post_id"),
    siteId: uuid("site_id")
      .notNull()
      .references(() => pgBuilderSite.id, { onDelete: "cascade" }),
    slug: text("slug"),
    title: text("title"),
    userId: uuid("user_id").references(() => pgUser.id, {
      onDelete: "set null",
    }),
  },
  table => [
    index("builder_post_events_site_idx").on(table.siteId, table.createdAt),
  ]
);

export type BuilderSite = typeof pgBuilderSite.$inferSelect;
export type BuilderSiteInsert = typeof pgBuilderSite.$inferInsert;

/** Onde cada site está no ar. Um site tem no máximo uma publicação ativa. */
export const pgBuilderPublication = pgTable(
  "builder_publications",
  {
    domain: text("domain").notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    /** `subdomain` = subdomínio grátis do Atlas; `domain` = domínio da conta do usuário. */
    kind: text("kind", { enum: ["domain", "subdomain"] }).notNull(),
    lastError: text("last_error"),
    publishedAt: timestamp("published_at", { mode: "date" }),
    serverIp: text("server_ip").notNull(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => pgBuilderSite.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["failed", "published", "suspended"],
    }).notNull(),
    /** Quando a hospedagem foi suspensa por falta de pagamento (arquivos e DNS ficam). */
    suspendedAt: timestamp("suspended_at", { mode: "date" }),
    /** `atlas_vm` = servidor do Atlas; `user_vps` = VPS do próprio usuário. */
    target: text("target", { enum: ["atlas_vm", "user_vps"] }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
    vpsNodeId: uuid("vps_node_id").references(() => pgVpsServers.id, {
      onDelete: "set null",
    }),
  },
  table => [
    uniqueIndex("builder_publications_site_id_unique").on(table.siteId),
    uniqueIndex("builder_publications_domain_unique").on(table.domain),
  ]
);

export type BuilderPublication = typeof pgBuilderPublication.$inferSelect;

/**
 * Como as alterações de cada admin liberado pelo master em sites de clientes são validadas. Sem linha = **automática**
 * (vale na hora, é o padrão). `owner` = o dono do site revisa; `master` = o admin master revisa.
 */
export const pgBuilderAdminValidation = pgTable("builder_admin_validation", {
  mode: text("mode", { enum: ["master", "owner"] }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  updatedBy: uuid("updated_by").references(() => pgUser.id, {
    onDelete: "set null",
  }),
  userId: uuid("user_id")
    .primaryKey()
    .references(() => pgUser.id, { onDelete: "cascade" }),
});

/**
 * Proposta de alteração de um admin num site de cliente (como um PR). Guarda o site inteiro como a pessoa o deixou;
 * o site real só muda quando o revisor aprova. Ciclo: `draft` (o admin ainda edita) → `pending` (enviada, o revisor
 * precisa olhar) → `approved`, ou `changes_requested` (o revisor comentou o que mudar; o admin ajusta e reenvia).
 * No máximo uma proposta aberta (draft, pending ou changes_requested) por site e por autor.
 */
export const pgBuilderChangeRequest = pgTable(
  "builder_change_requests",
  {
    content: jsonb("content").$type<Site>().notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    decidedAt: timestamp("decided_at", { mode: "date" }),
    id: uuid("id").primaryKey().defaultRandom(),
    requestedBy: uuid("requested_by")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
    /** Quem revisa: o dono do site ou o admin master (valor do modo do admin quando a proposta foi criada). */
    reviewer: text("reviewer", { enum: ["master", "owner"] })
      .default("owner")
      .notNull(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => pgBuilderSite.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["approved", "changes_requested", "draft", "pending", "rejected"],
    })
      .default("draft")
      .notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  },
  table => [
    index("builder_change_requests_site_idx").on(table.siteId),
    uniqueIndex("builder_change_requests_open_unique")
      .on(table.siteId, table.requestedBy)
      .where(sql`${table.status} in ('draft', 'pending', 'changes_requested')`),
  ]
);

export type BuilderChangeRequest = typeof pgBuilderChangeRequest.$inferSelect;

/** Conversa da revisão: comentários do revisor e do admin, e os marcos (enviado, alterações pedidas, aprovado). */
export const pgBuilderChangeComment = pgTable(
  "builder_change_comments",
  {
    authorId: uuid("author_id").references(() => pgUser.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind", {
      enum: ["approved", "changes_requested", "comment", "submitted"],
    })
      .default("comment")
      .notNull(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => pgBuilderChangeRequest.id, { onDelete: "cascade" }),
  },
  table => [index("builder_change_comments_request_idx").on(table.requestId)]
);

export type BuilderChangeComment = typeof pgBuilderChangeComment.$inferSelect;
