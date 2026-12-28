"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pgBuilderHostingSubscription } from "@/lib/db/schema";
import {
  cancelSiteHosting,
  ensureSiteHostingInvoice,
  resumeSiteHosting,
} from "@/lib/server/site-hosting/renewal";

type Result<T = object> = ({ ok: true } & T) | { error: string; ok: false };

const NOT_FOUND = "Assinatura não encontrada.";

async function ownSubscription(id: string) {
  const user = await getUser();
  return db.query.pgBuilderHostingSubscription.findFirst({
    where: and(
      eq(pgBuilderHostingSubscription.id, id),
      eq(pgBuilderHostingSubscription.userId, user.id)
    ),
  });
}

/** Cancela a hospedagem de um site: em dia, vale até o fim do mês pago; em atraso ou suspensa, encerra agora. */
export async function cancelHostingSubscription(id: string): Promise<Result> {
  const sub = await ownSubscription(id);
  if (!sub) return { error: NOT_FOUND, ok: false };
  const result = await cancelSiteHosting(sub);
  if (result.ok) revalidatePath("/minhas-assinaturas");
  return result;
}

/** Volta a renovar uma assinatura cancelada cujo mês pago ainda não terminou. */
export async function resumeHostingSubscription(id: string): Promise<Result> {
  const sub = await ownSubscription(id);
  if (sub?.status !== "active") return { error: NOT_FOUND, ok: false };
  await resumeSiteHosting(sub.id);
  revalidatePath("/minhas-assinaturas");
  return { ok: true };
}

/** Fatura em aberto de uma assinatura em atraso ou suspensa. */
export async function payHostingSubscription(
  id: string
): Promise<Result<{ checkoutUrl: string }>> {
  const sub = await ownSubscription(id);
  if (!sub || (sub.status !== "past_due" && sub.status !== "suspended"))
    return { error: NOT_FOUND, ok: false };
  const invoice = await ensureSiteHostingInvoice(sub);
  return { checkoutUrl: `/checkout/${invoice.id}`, ok: true };
}
