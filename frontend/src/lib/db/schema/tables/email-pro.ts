import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { pgOrganization } from "./organization";
import { pgUser } from "./user";

/**
 * E-mail profissional revendido pelo Purelymail (`lib/email-pro`). Separado do e-mail do Plesk
 * (`user_email_account_configs`), que continua como está.
 *
 * Um domínio de e-mail por domínio da internet, na organização que tem o domínio no Atlas. As caixas dele podem ser
 * de usuários diferentes.
 * `dns_auto` = a zona está no Cloudflare do Atlas e os registros foram criados por nós.
 */
export const pgEmailProDomain = pgTable(
  "email_pro_domains",
  {
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    dnsAuto: boolean("dns_auto").default(false).notNull(),
    /** Último resultado do Purelymail para MX/SPF/DKIM/DMARC (`listDomains`). */
    dnsStatus: jsonb("dns_status").$type<EmailProDnsStatus>(),
    domain: text("domain").notNull(),
    id: uuid("id").primaryKey().defaultRandom(),
    lastError: text("last_error"),
    orgId: uuid("org_id")
      .notNull()
      .references(() => pgOrganization.id),
    /** Quando o domínio entrou no Purelymail (`addDomain` deu certo). */
    providerAddedAt: timestamp("provider_added_at", { mode: "date" }),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
  },
  table => [
    uniqueIndex("email_pro_domains_domain_idx").on(table.domain),
    index("email_pro_domains_user_idx").on(table.userId),
  ]
);

export interface EmailProDnsStatus {
  checkedAt: string;
  dkim: boolean;
  dmarc: boolean;
  mx: boolean;
  spf: boolean;
}

/**
 * Situação de uma caixa:
 * - `pending`: aguardando o pagamento da primeira fatura;
 * - `provisioning`: paga, sendo criada no Purelymail (reserva da entrega);
 * - `waiting_dns`: paga, mas o domínio ainda não passou na verificação do Purelymail (o agendador tenta de novo);
 * - `active`: no ar até `expires_at`;
 * - `past_due`: venceu sem pagamento, ainda funciona até `grace_until`;
 * - `suspended`: passou da carência, a senha foi trocada no Purelymail (os e-mails continuam guardados);
 * - `cancelled`: encerrada (pedido não pago, excluída pela equipe, ou sem renovação e prazo vencido).
 */
export type EmailProMailboxStatus =
  | "pending"
  | "provisioning"
  | "waiting_dns"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled";

export interface EmailProMailboxConfig {
  /** Não renovar: no vencimento a caixa é encerrada. */
  cancelAtPeriodEnd?: boolean;
  /** O aviso de DNS pendente já foi enviado ao cliente. */
  dnsNotified?: boolean;
  lastFailure?: string;
  /** Ciclo (`expires_at` em ISO) da última renovação aplicada — evita aplicar duas vezes. */
  lastRenewalCycle?: string;
  /** Lembretes de vencimento já enviados neste ciclo (`<ciclo>:<dias>`). */
  remindersSent?: string[];
  /** Suspensa pela equipe (e não por falta de pagamento): pagar a renovação não devolve o acesso. */
  suspendedByAdmin?: boolean;
}

export const pgEmailProMailbox = pgTable(
  "email_pro_mailboxes",
  {
    /** Endereço completo, em minúsculas (`contato@empresa.com.br`). */
    address: text("address").notNull(),
    cancelledAt: timestamp("cancelled_at", { mode: "date" }),
    config: jsonb("config")
      .$type<EmailProMailboxConfig>()
      .default({})
      .notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    domainId: uuid("domain_id")
      .notNull()
      .references(() => pgEmailProDomain.id),
    /**
     * Senha atual da caixa (criptografada): recria a caixa e a reativa depois de uma suspensão. Vazia = caixa
     * importada do Purelymail sem trocar a senha (só cortesia).
     */
    encryptedPassword: text("encrypted_password").notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }),
    graceUntil: timestamp("grace_until", { mode: "date" }),
    id: uuid("id").primaryKey().defaultRandom(),
    initialInvoiceId: uuid("initial_invoice_id"),
    lastInvoiceId: uuid("last_invoice_id"),
    orgId: uuid("org_id")
      .notNull()
      .references(() => pgOrganization.id),
    planId: text("plan_id").notNull(),
    /** Valor do prazo inteiro na última fatura (BRL). */
    priceBrl: doublePrecision("price_brl").notNull(),
    status: text("status").$type<EmailProMailboxStatus>().notNull(),
    suspendedAt: timestamp("suspended_at", { mode: "date" }),
    /** `0` = cortesia: sem fatura nem vencimento (`isCourtesy`). */
    termMonths: integer("term_months").notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => pgUser.id, { onDelete: "cascade" }),
  },
  table => [
    // Um endereço só pode estar em uma caixa viva; cancelada libera o nome.
    uniqueIndex("email_pro_mailboxes_address_live_idx")
      .on(table.address)
      .where(sql`${table.status} <> 'cancelled'`),
    index("email_pro_mailboxes_user_idx").on(table.userId),
    index("email_pro_mailboxes_status_expires_idx").on(
      table.status,
      table.expiresAt
    ),
  ]
);

export type EmailProDomain = typeof pgEmailProDomain.$inferSelect;
export type EmailProMailbox = typeof pgEmailProMailbox.$inferSelect;
