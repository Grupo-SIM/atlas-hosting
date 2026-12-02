"use server";

import { revalidatePath } from "next/cache";
import { FORBIDDEN_MESSAGE, getBuilderUser } from "@/lib/site-builder/access";
import {
  createSubaccount,
  isSubaccount,
  removeSubaccount,
  type SubaccountInput,
  updateSubaccount,
} from "@/lib/site-builder/members";

type Result = { ok: true } | { error: string; ok: false };

const PATH = "/criador-de-sites/subcontas";

/**
 * Quem gerencia subcontas: quem usa o Criador de Sites e não é, ela mesma, subconta. Server Actions são POSTs públicos:
 * cada ação refaz a checagem, e as funções de `members.ts` só mexem nos sites e subcontas desta conta.
 */
async function principal() {
  const user = await getBuilderUser();
  if (!user || (await isSubaccount(user.id))) return null;
  return user;
}

const clean = (input: SubaccountInput): SubaccountInput => ({
  email: String(input?.email ?? ""),
  name: String(input?.name ?? ""),
  password: String(input?.password ?? ""),
  siteIds: Array.isArray(input?.siteIds)
    ? input.siteIds.map(String).slice(0, 200)
    : [],
});

/** Cria a subconta; se o e-mail já tem conta no Atlas, vincula a conta existente (`linked: true`). */
export async function createSubaccountAction(
  input: SubaccountInput
): Promise<{ linked: boolean; ok: true } | { error: string; ok: false }> {
  const user = await principal();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const result = await createSubaccount(user.id, clean(input));
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { linked: result.linked, ok: true };
}

export async function updateSubaccountAction(
  subId: string,
  input: SubaccountInput
): Promise<Result> {
  const user = await principal();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const result = await updateSubaccount(user.id, String(subId), clean(input));
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { ok: true };
}

export async function removeSubaccountAction(subId: string): Promise<Result> {
  const user = await principal();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const result = await removeSubaccount(user.id, String(subId));
  if (!result.ok) return result;
  revalidatePath(PATH);
  return { ok: true };
}
