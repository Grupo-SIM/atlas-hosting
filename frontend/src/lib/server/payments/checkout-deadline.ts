import { and, eq, isNull, or, sql } from "drizzle-orm";
import { pgInvoice } from "@/lib/db/schema/tables/invoice";

/** Vencimento de renovação (VPS ou hospedagem de site) não invalida a dívida nem o checkout do ciclo. */
export function checkoutDeadlineCondition() {
  return or(
    sql`${pgInvoice.dueDate} > now()`,
    and(
      eq(pgInvoice.type, "vps"),
      isNull(pgInvoice.voucherId),
      sql`${pgInvoice.metadata}->>'isRenewal' = 'true'`,
      sql`nullif(${pgInvoice.metadata}->>'subscriptionId', '') is not null`,
      sql`nullif(${pgInvoice.metadata}->>'renewalCycle', '') is not null`
    ),
    and(
      eq(pgInvoice.type, "subscription"),
      isNull(pgInvoice.voucherId),
      sql`${pgInvoice.metadata}->>'isRenewal' = 'true'`,
      sql`nullif(${pgInvoice.metadata}->>'siteHostingSubscriptionId', '') is not null`,
      sql`nullif(${pgInvoice.metadata}->>'renewalCycle', '') is not null`
    )
  );
}
