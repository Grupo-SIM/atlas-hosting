"use server";

import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import {
  cancelPendingOrder,
  changeMailboxPassword,
  type OrderInput,
  orderMailbox,
  type Result,
  recheckDomain,
  setCancelAtPeriodEnd,
} from "@/lib/email-pro/service";
import { clientAreaAllowed } from "@/lib/permissions/client";

const PATH = "/email-profissional";
const FORBIDDEN = {
  error: "Sem acesso ao e-mail desta conta.",
  ok: false,
} as const;

/** Server actions são POSTs públicos: a checagem da área vai em cada uma. */
async function actor() {
  const user = await getUser();
  return (await clientAreaAllowed(user, "client_email")) ? user : null;
}

export async function orderMailboxAction(
  input: OrderInput
): Promise<Result<{ checkoutUrl: string }>> {
  const user = await actor();
  if (!user) return FORBIDDEN;
  const result = await orderMailbox(
    { id: user.id, organizationId: user.organizationId },
    {
      domain: String(input.domain ?? ""),
      localPart: String(input.localPart ?? ""),
      months: Number(input.months),
      password: String(input.password ?? ""),
      planId: String(input.planId ?? ""),
    }
  );
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { checkoutUrl: `/checkout/${result.invoiceId}`, ok: true };
}

export async function changePasswordAction(
  mailboxId: string,
  password: string
): Promise<Result> {
  const user = await actor();
  if (!user) return FORBIDDEN;
  const result = await changeMailboxPassword(
    user.id,
    String(mailboxId),
    String(password)
  );
  revalidatePath(PATH);
  return result;
}

export async function setRenewalAction(
  mailboxId: string,
  renew: boolean
): Promise<Result> {
  const user = await actor();
  if (!user) return FORBIDDEN;
  const result = await setCancelAtPeriodEnd(user.id, String(mailboxId), !renew);
  revalidatePath(PATH);
  return result;
}

export async function cancelOrderAction(mailboxId: string): Promise<Result> {
  const user = await actor();
  if (!user) return FORBIDDEN;
  const result = await cancelPendingOrder(user.id, String(mailboxId));
  revalidatePath(PATH);
  return result;
}

export async function recheckDomainAction(domainId: string): Promise<Result> {
  const user = await actor();
  if (!user) return FORBIDDEN;
  const result = await recheckDomain(user.id, String(domainId));
  revalidatePath(PATH);
  return result;
}
