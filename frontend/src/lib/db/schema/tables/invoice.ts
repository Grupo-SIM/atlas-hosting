import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  integer,
  json,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { DomainPageParams } from "@/app/(auth)/domain/types";
import { pgOrganization } from "./organization";
import { pgUser } from "./user";
import { pgVoucher } from "./voucher";

export const defaultDomainRegisterOptions: DomainRegisterInvoiceOptions = {
  whoisguard: "true",
  years: "1",
};

export const pgInvoice = pgTable("invoices", {
  amount: doublePrecision("amount").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  currency: text("currency").default("BRL").notNull(), // Added currency, defaulting to BRL
  description: text("description"), // Added description, optional
  dueDate: timestamp("due_date", { mode: "date" }).notNull(),
  id: uuid("id").primaryKey().defaultRandom(),
  metadata: json("metadata")
    .$type<
      | CartInvoiceOptions
      | DomainRegisterInvoiceOptions
      | EmailProInvoiceOptions
      | SitePublishInvoiceOptions
      | TemplateExclusivityInvoiceOptions
      | VpsInvoiceOptions
      | AiBuilderInvoiceOptions
    >()
    .default(defaultDomainRegisterOptions)
    .notNull(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => pgOrganization.id),
  originalAmount: doublePrecision("original_amount"),
  reference: text("reference").notNull(),
  status: text("status", {
    enum: ["pending", "paid", "failed", "processing", "expired"],
  }).notNull(),
  // "cart": pedido do carrinho. Coluna é text sem CHECK no banco — valor novo não exige migration.
  type: text("type", {
    enum: ["subscription", "domain", "vps", "cart"],
  }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  userId: uuid("user_id")
    .notNull()
    .references(() => pgUser.id),
  voucherConsumed: boolean("voucher_consumed").notNull().default(false),
  voucherDiscount: integer("voucher_discount").notNull().default(0),
  voucherId: uuid("voucher_id").references(() => pgVoucher.id),
});

export const invoiceRelations = relations(pgInvoice, ({ one }) => ({
  organization: one(pgOrganization, {
    fields: [pgInvoice.orgId],
    references: [pgOrganization.id],
  }),
  user: one(pgUser, {
    fields: [pgInvoice.userId],
    references: [pgUser.id],
  }),
}));

export type Invoice = typeof pgInvoice.$inferSelect;
export type InvoiceInsert = typeof pgInvoice.$inferInsert;
export type InvoiceSelect = typeof pgInvoice.$inferSelect;

export interface PixCheckoutSnapshot {
  firstName: string;
  lastName: string;
  document: string;
  phoneNumber: string;
  address: {
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    zipCode: string;
  };
}

export type DomainRegisterInvoiceOptions = Pick<
  DomainPageParams,
  "whoisguard" | "years"
> & {
  /** Gateway initiation claim retained until a definitive result or reconciliation. */
  paymentStartedAt?: string;
  simpayPaymentId?: string;
  pixTransactionId?: string;
  /** Momento em que a cobrança PIX foi criada; usado pela reconciliação após o polling inicial. */
  pixCreatedAt?: string;
  /** Reserva temporária da entrega PIX; evita tentativas paralelas de registro no registrador. */
  pixSettlementStartedAt?: string;
  pixCheckout?: PixCheckoutSnapshot;
  /** Cobrança real só para testar PIX/cartão; não chama Namecheap nem vincula domínio */
  testPaymentOnly?: boolean;
  /** Pacote "Amplie sua marca": uma fatura, vários `createDomain` após pagamento */
  bundleDomains?: string[];
  /** Senha temporária para contas criadas via guest checkout */
  guestPassword?: string;
  guestCheckout?: boolean;
  isRenewal?: boolean;
  /** Base cost in BRL paid to Namecheap before markup and fixed fee */
  namecheapCostBrl?: number;
  /** Exact Namecheap cost in USD quoted when the invoice was created */
  namecheapCostUsd?: number;
  /** Resultado da última tentativa de registro na Namecheap (persistido para auditoria/reprocesso) */
  domainRegistration?: DomainRegistrationOutcome;
  /** Item de um pedido do carrinho: só é pago pela fatura `cart` indicada aqui. */
  cartInvoiceId?: string;
};

/** Resumo de um item do carrinho, gravado na fatura `cart` para exibir no checkout e nas faturas. */
export interface CartInvoiceItemSummary {
  invoiceId: string;
  kind: "domain" | "vps";
  label: string;
  amount: number;
}

/**
 * Pedido do carrinho: uma fatura `cart` paga de uma vez as faturas-filhas
 * (`domain` / `vps`), que continuam sendo entregues pelos fluxos de sempre
 * (registro na Namecheap, assinatura + provisionamento da VPS).
 */
export interface CartInvoiceOptions
  extends Omit<DomainRegisterInvoiceOptions, "cartInvoiceId"> {
  cart: {
    childInvoiceIds: string[];
    items: CartInvoiceItemSummary[];
  };
  /** Reserva da entrega dos itens; evita que webhook, polling e cron entreguem em paralelo. */
  cartSettlementStartedAt?: string;
  /** Resultado da entrega, por fatura-filha. */
  cartFulfillment?: {
    delivered: string[];
    failed: string[];
    at: string;
  };
}

export interface DomainRegistrationOutcome {
  status: "success" | "partial" | "failed";
  /** Domínios que a organização passou a possuir (registrados agora ou já existentes) */
  registered: string[];
  /** Domínios que falharam nesta tentativa */
  failed: string[];
  /** Domínios que já estavam registrados/vinculados (sem nova cobrança) */
  skipped: string[];
  /** Mensagem de erro por domínio que falhou */
  errors: Record<string, string>;
  /** ISO timestamp da tentativa */
  at: string;
}

export interface DomainRenewInvoiceOptions {
  type: "renew";
  domain: string;
  namecheapCostUsd?: number;
  /** Gateway initiation claim retained until a definitive result or reconciliation. */
  paymentStartedAt?: string;
  simpayPaymentId?: string;
  pixTransactionId?: string;
  pixCheckout?: PixCheckoutSnapshot;
  guestCheckout?: boolean;
  guestPassword?: string;
  isRenewal?: boolean;
}

/**
 * Publicação paga de um site do Criador de Sites. Quando o cliente compra o
 * domínio no mesmo pedido, a fatura continua sendo `type: "domain"` — assim o
 * registro na Namecheap segue pelo `fulfillDomainInvoice` de sempre — e este
 * bloco diz o que publicar depois que o pagamento é confirmado. Sem domínio
 * novo (subdomínio grátis ou domínio que o cliente já tem) a fatura cobre só a
 * taxa de hospedagem e sai como `type: "subscription"`.
 */
export interface SitePublishInvoiceOptions
  extends DomainRegisterInvoiceOptions {
  siteHosting: SiteHostingInvoiceData;
}

export interface SiteHostingInvoiceData {
  /** Endereço escolhido: domínio completo (`kind: "domain"`). */
  domain?: string;
  /** Mensalidade da VM do Atlas congelada no momento do pedido; ausente = VPS do próprio cliente. */
  hostingAmountBrl?: number;
  kind: "domain" | "subdomain";
  /** Parte antes do domínio base do Atlas (`kind: "subdomain"`). */
  label?: string;
  /** Preço do domínio comprado neste pedido, quando houver. */
  domainAmountBrl?: number;
  siteId: string;
  target: "atlas_vm" | "user_vps";
  vpsNodeId?: string;
}

/**
 * Fatura de exclusividade de template: primeira compra, renovação anual ou
 * revenda (comprador paga o valor fechado; a taxa do Atlas sai do vendedor).
 */
export interface TemplateExclusivityInvoiceOptions
  extends DomainRegisterInvoiceOptions {
  templateExclusivity: TemplateExclusivityInvoiceData;
}

export interface TemplateExclusivityInvoiceData {
  kind: "purchase" | "renewal" | "resale";
  exclusivityId: string;
  templateId: string;
  /** Revenda: negociação que originou a fatura. */
  proposalId?: string;
  /** Renovação: ISO do `expires_at` que esta fatura cobre. */
  renewalCycle?: string;
}

/**
 * Fatura do e-mail profissional (Purelymail, `lib/email-pro`): compra de uma caixa pelo prazo escolhido, ou a
 * renovação do prazo. `type: "subscription"` com referência `EMAIL-…` — não é plano (veja `isEmailProInvoice`).
 */
export interface EmailProInvoiceOptions extends DomainRegisterInvoiceOptions {
  emailPro: EmailProInvoiceData;
}

export interface EmailProInvoiceData {
  kind: "purchase" | "renewal";
  mailboxId: string;
  /** Renovação: ISO do `expires_at` que esta fatura cobre. */
  renewalCycle?: string;
}

export interface VpsInvoiceOptions {
  /** Identifica a assinatura e o ciclo de renovação, evitando entrega duplicada. */
  subscriptionId?: string;
  renewalCycle?: string;
  /** Cobrança de cartão pendente: ID retornado pelo gateway para conciliação. */
  renewalCardPaymentId?: string;
  vpsId: string;
  config: any;
  /** Gateway initiation claim retained until a definitive result or reconciliation. */
  paymentStartedAt?: string;
  simpayPaymentId?: string;
  pixTransactionId?: string;
  pixCheckout?: PixCheckoutSnapshot;
  isRenewal?: boolean;
  guestCheckout?: boolean;
  guestPassword?: string;
  priceBreakdown?: Record<string, number>;
  /** Item de um pedido do carrinho: só é pago pela fatura `cart` indicada aqui. */
  cartInvoiceId?: string;
}

export interface AiBuilderInvoiceOptions extends DomainRegisterInvoiceOptions {
  aiBuilder?: {
    subscriptionId: string;
    plan: "starter" | "pro" | "business";
    credits?: number;
    cycle?: "monthly" | "annual";
    /** Início do período pago (ISO). Ausente na primeira fatura: o período começa na criação dela. */
    periodStart?: string;
    /** Cartão usado no pagamento: é nele que a recorrência cobra o próximo período. */
    cardToken?: string;
  };
  aiBuilderTopup?: { credits: number };
}
