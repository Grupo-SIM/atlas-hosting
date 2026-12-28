import { addMonths } from "date-fns";
import type { Invoice } from "@/lib/db/schema";

/** Antecedência do aviso de renovação. */
export const REMINDER_LEAD_DAYS = 3;

/** Data civil do Brasil (`2026-12-28`): o cartão é tentado no máximo uma vez por dia. */
export const civilDay = (date: Date) =>
  date.toLocaleDateString("en-CA", { timeZone: "America/Recife" });

export type CycleStep = "apply" | "charge" | "reconcile" | "suspend" | "wait";

/**
 * O que fazer com o ciclo vencido de uma assinatura. A situação da fatura vem antes da carência: quem já pagou, ou está
 * pagando agora, nunca é suspenso.
 */
export function decideCycle(args: {
  graceUntil: Date | null;
  invoiceStatus: Invoice["status"];
  lastAttemptDay?: string | null;
  now: Date;
}): CycleStep {
  if (args.invoiceStatus === "paid") return "apply";
  if (args.invoiceStatus === "processing") return "reconcile";
  if (args.graceUntil && args.graceUntil.getTime() <= args.now.getTime())
    return "suspend";
  // O agendador roda a cada 15 minutos: sem isto, um cartão recusado seria cobrado dezenas de vezes por dia.
  return args.lastAttemptDay === civilDay(args.now) ? "wait" : "charge";
}

/**
 * Próximo vencimento depois de pagar. Conta do vencimento anterior (pagar atrasado não empurra a data, porque o site
 * ficou no ar na carência); suspenso, conta de hoje, porque o site estava fora do ar.
 */
export function nextHostingCharge(args: {
  dueDate: Date;
  now: Date;
  wasSuspended: boolean;
}): Date {
  const next = addMonths(args.wasSuspended ? args.now : args.dueDate, 1);
  return next.getTime() > args.now.getTime() ? next : addMonths(args.now, 1);
}
