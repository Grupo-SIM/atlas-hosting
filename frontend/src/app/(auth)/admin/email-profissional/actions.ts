"use server";

import { revalidatePath } from "next/cache";
import {
  assignMailbox,
  changeMailboxPassword,
  deleteMailbox,
  importMailbox,
  reactivateMailbox,
  reassignMailbox,
  recheckDomain,
  setCancelAtPeriodEnd,
  suspendMailboxByAdmin,
} from "@/lib/email-pro/admin";
import { parseBillingForm } from "@/lib/email-pro/admin-input";
import type { Result } from "@/lib/email-pro/service";
import { requireAreaAction } from "@/lib/permissions/access";

const PATH = "/admin/email-profissional";
const FORBIDDEN = {
  error: "Sem permissão para gerenciar o e-mail profissional.",
  ok: false,
} as const;

/** Toda chamada refaz a checagem: Server Actions são POSTs públicos. Só quem edita a área muda algo. */
async function editor() {
  return requireAreaAction("admin_email", "edit");
}

async function run(fn: () => Promise<Result>): Promise<Result> {
  if (!(await editor())) return FORBIDDEN;
  const result = await fn();
  revalidatePath(PATH);
  return result;
}

const text = (value: unknown) => String(value ?? "");

export async function assignMailboxAction(
  input: Record<string, unknown>
): Promise<Result<{ status: string }>> {
  if (!(await editor())) return FORBIDDEN;
  const result = await assignMailbox({
    billing: parseBillingForm(input.billing),
    domain: text(input.domain),
    localPart: text(input.localPart),
    password: text(input.password),
    userId: text(input.userId),
  });
  revalidatePath(PATH);
  return result;
}

export async function importMailboxAction(
  input: Record<string, unknown>
): Promise<Result> {
  return run(() =>
    importMailbox({
      address: text(input.address),
      billing: parseBillingForm(input.billing),
      password: text(input.password),
      userId: text(input.userId),
    })
  );
}

export async function changePasswordAction(
  mailboxId: string,
  password: string
): Promise<Result> {
  return run(() => changeMailboxPassword(text(mailboxId), text(password)));
}

export async function reassignMailboxAction(
  input: Record<string, unknown>
): Promise<Result> {
  return run(() =>
    reassignMailbox({
      billing: input.billing == null ? null : parseBillingForm(input.billing),
      mailboxId: text(input.mailboxId),
      userId: input.userId ? text(input.userId) : undefined,
    })
  );
}

/** `renew: false` = não renovar (no vencimento a caixa é encerrada). */
export async function setRenewalAction(
  mailboxId: string,
  renew: boolean
): Promise<Result> {
  return run(() => setCancelAtPeriodEnd(text(mailboxId), !renew));
}

export async function suspendMailboxAction(mailboxId: string): Promise<Result> {
  return run(() => suspendMailboxByAdmin(text(mailboxId)));
}

export async function reactivateMailboxAction(
  mailboxId: string
): Promise<Result> {
  return run(() => reactivateMailbox(text(mailboxId)));
}

export async function deleteMailboxAction(mailboxId: string): Promise<Result> {
  return run(() => deleteMailbox(text(mailboxId)));
}

export async function recheckDomainAction(domainId: string): Promise<Result> {
  return run(() => recheckDomain(text(domainId)));
}
