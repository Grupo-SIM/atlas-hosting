"use server";

import { revalidatePath } from "next/cache";
import { FORBIDDEN_MESSAGE, getBuilderUser } from "@/lib/site-builder/access";
import {
  createSubaccount,
  removeSubaccount,
  type SubaccountInput,
  teamContextFor,
  updateSubaccount,
} from "@/lib/site-builder/members";

type Result = { ok: true } | { error: string; ok: false };

const PATH = "/criador-de-sites/subcontas";

/**
 * A equipe em que o usuário age: a dele (conta principal) ou a de uma conta principal em que ele tem "Usuários e
 * acessos". Server Actions são POSTs públicos: cada ação refaz a checagem, e as funções de `members.ts` só mexem nos
 * sites e usuários desta equipe, sem dar mais acesso do que quem pede tem.
 */
async function team(principalId: unknown) {
  const user = await getBuilderUser();
  if (!user) return null;
  return teamContextFor(user, String(principalId ?? ""));
}

const clean = (input: SubaccountInput): SubaccountInput => ({
  email: String(input?.email ?? ""),
  name: String(input?.name ?? ""),
  password: String(input?.password ?? ""),
  permissions: Array.isArray(input?.permissions)
    ? input.permissions.map(String).slice(0, 40)
    : [],
  role: String(input?.role ?? ""),
  siteIds: Array.isArray(input?.siteIds)
    ? input.siteIds.map(String).slice(0, 200)
    : [],
});

/** Cria o usuário; se o e-mail já tem conta no Atlas, vincula a conta existente (`linked: true`). */
export async function createSubaccountAction(
  principalId: string,
  input: SubaccountInput
): Promise<{ linked: boolean; ok: true } | { error: string; ok: false }> {
  const ctx = await team(principalId);
  if (!ctx) return { error: FORBIDDEN_MESSAGE, ok: false };
  const result = await createSubaccount(ctx, clean(input));
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { linked: result.linked, ok: true };
}

export async function updateSubaccountAction(
  principalId: string,
  subId: string,
  input: SubaccountInput
): Promise<Result> {
  const ctx = await team(principalId);
  if (!ctx) return { error: FORBIDDEN_MESSAGE, ok: false };
  const result = await updateSubaccount(ctx, String(subId), clean(input));
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { ok: true };
}

export async function removeSubaccountAction(
  principalId: string,
  subId: string
): Promise<Result> {
  const ctx = await team(principalId);
  if (!ctx) return { error: FORBIDDEN_MESSAGE, ok: false };
  const result = await removeSubaccount(ctx, String(subId));
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { ok: true };
}
