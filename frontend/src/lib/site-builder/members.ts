import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { hash } from "@/lib/auth/scrypt";
import { generateAffiliateCode, invalidateAllSessions } from "@/lib/auth/utils";
import { db } from "@/lib/db";
import {
  pgBuilderSite,
  pgBuilderSiteMember,
  pgOrganization,
  pgUser,
  pgUserAccess,
  pgUserAreaPermission,
  pgWallet,
  userSettings,
} from "@/lib/db/schema";

/**
 * Subcontas "só posts" do Criador de Sites. A conta principal (quem usa o Criador e é dona dos sites) cria uma subconta
 * — uma conta de equipe filha dela (`user_access.parent_user_id`), com só a área "Criador de Sites" — e escolhe em quais
 * sites ela cria, edita, exclui e publica posts (`builder_site_members`). Tudo o mais do site continua da conta
 * principal: o servidor grava só os posts que a subconta manda (`mergePostsOnly`).
 *
 * Se a tabela `builder_site_members` ainda não existe (migration 0019 pendente), ninguém é subconta de site nenhum:
 * as leituras devolvem vazio e o resto do Criador segue igual.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BUILDER_AREA = "client_site_builder";

type Result<T = object> = ({ ok: true } & T) | { error: string; ok: false };

const missingTable = (error: unknown) => {
  const code =
    (error as { code?: string }).code ??
    (error as { cause?: { code?: string } }).cause?.code;
  return code === "42P01";
};

/** O papel da conta neste site, se ela é subconta dele (`null` = não é). */
export async function memberRole(
  userId: string,
  siteId: string
): Promise<"posts" | null> {
  try {
    const [row] = await db
      .select({ role: pgBuilderSiteMember.role })
      .from(pgBuilderSiteMember)
      .where(
        and(
          eq(pgBuilderSiteMember.siteId, siteId),
          eq(pgBuilderSiteMember.userId, userId)
        )
      )
      .limit(1);
    return row?.role ?? null;
  } catch (error) {
    if (!missingTable(error)) console.error("[subcontas] leitura:", error);
    return null;
  }
}

export interface MemberSite {
  id: string;
  name: string;
  ownerName: string;
  templateId: string;
  updatedAt: Date;
}

/** Os sites em que a conta é subconta (para a lista "Meus sites" dela). */
export async function memberSites(userId: string): Promise<MemberSite[]> {
  try {
    return await db
      .select({
        id: pgBuilderSite.id,
        name: pgBuilderSite.name,
        ownerName: pgUser.name,
        templateId: pgBuilderSite.templateId,
        updatedAt: pgBuilderSite.updatedAt,
      })
      .from(pgBuilderSiteMember)
      .innerJoin(
        pgBuilderSite,
        eq(pgBuilderSite.id, pgBuilderSiteMember.siteId)
      )
      .innerJoin(pgUser, eq(pgUser.id, pgBuilderSite.userId))
      .where(eq(pgBuilderSiteMember.userId, userId))
      .orderBy(asc(pgBuilderSite.name));
  } catch (error) {
    if (!missingTable(error)) console.error("[subcontas] sites:", error);
    return [];
  }
}

/** A conta é subconta de alguém (tem conta principal no Criador)? Subconta não cria nem exclui sites. */
export async function isSubaccount(userId: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ userId: pgBuilderSiteMember.userId })
      .from(pgBuilderSiteMember)
      .where(eq(pgBuilderSiteMember.userId, userId))
      .limit(1);
    if (row) return true;
  } catch (error) {
    if (!missingTable(error)) console.error("[subcontas] leitura:", error);
  }
  // Subconta sem nenhum site liberado ainda continua sendo subconta.
  const [access] = await db
    .select({ parent: pgUserAccess.parentUserId })
    .from(pgUserAccess)
    .innerJoin(pgUser, eq(pgUser.id, pgUserAccess.parentUserId))
    .where(and(eq(pgUserAccess.userId, userId), eq(pgUser.isAdmin, false)))
    .limit(1);
  return Boolean(access?.parent);
}

export interface SubaccountRow {
  email: string;
  id: string;
  name: string;
  siteIds: string[];
}

/** As subcontas de uma conta principal, com os sites liberados para cada uma. */
export async function listSubaccounts(
  principalId: string
): Promise<SubaccountRow[]> {
  const users = await db
    .select({ email: pgUser.email, id: pgUser.id, name: pgUser.name })
    .from(pgUserAccess)
    .innerJoin(pgUser, eq(pgUser.id, pgUserAccess.userId))
    .where(
      and(eq(pgUserAccess.parentUserId, principalId), isNull(pgUser.deletedAt))
    )
    .orderBy(asc(pgUser.name));
  if (users.length === 0) return [];
  let links: { siteId: string; userId: string }[] = [];
  try {
    links = await db
      .select({
        siteId: pgBuilderSiteMember.siteId,
        userId: pgBuilderSiteMember.userId,
      })
      .from(pgBuilderSiteMember)
      .where(
        inArray(
          pgBuilderSiteMember.userId,
          users.map(u => u.id)
        )
      );
  } catch (error) {
    if (!missingTable(error)) console.error("[subcontas] lista:", error);
  }
  return users.map(u => ({
    ...u,
    siteIds: links.filter(l => l.userId === u.id).map(l => l.siteId),
  }));
}

/** Só os sites que são mesmo da conta principal (o que vier de outro dono é ignorado). */
async function ownSiteIds(
  principalId: string,
  siteIds: string[]
): Promise<string[]> {
  const ids = [...new Set(siteIds)].filter(Boolean);
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: pgBuilderSite.id })
    .from(pgBuilderSite)
    .where(
      and(eq(pgBuilderSite.userId, principalId), inArray(pgBuilderSite.id, ids))
    );
  return rows.map(r => r.id);
}

/** A subconta é desta conta principal? */
async function ownsSubaccount(
  principalId: string,
  subId: string
): Promise<boolean> {
  const [row] = await db
    .select({ userId: pgUserAccess.userId })
    .from(pgUserAccess)
    .where(
      and(
        eq(pgUserAccess.userId, subId),
        eq(pgUserAccess.parentUserId, principalId)
      )
    )
    .limit(1);
  return Boolean(row);
}

export interface SubaccountInput {
  email: string;
  name: string;
  password: string;
  siteIds: string[];
}

export function checkSubaccountInput(
  input: SubaccountInput,
  creating: boolean
): string | null {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120)
    return "Informe o nome (2 a 120 letras).";
  const email = input.email.trim();
  if (!EMAIL.test(email) || email.length > 200)
    return "Informe um e-mail válido.";
  if (creating || input.password) {
    if (input.password.length < 8 || input.password.length > 128)
      return "A senha precisa ter de 8 a 128 caracteres.";
  }
  if (input.siteIds.length > 200) return "Sites demais.";
  return null;
}

/**
 * Cria a subconta: conta nova (e-mail já verificado; entra com a senha definida), organização própria vazia, acesso de
 * equipe filho da conta principal só com "Criador de Sites", e os sites escolhidos (só os da conta principal).
 */
export async function createSubaccount(
  principalId: string,
  input: SubaccountInput
): Promise<Result<{ id: string }>> {
  const basics = checkSubaccountInput(input, true);
  if (basics) return { error: basics, ok: false };
  const email = input.email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: pgUser.id })
    .from(pgUser)
    .where(sql`lower(${pgUser.email}) = ${email}`)
    .limit(1);
  if (existing) return { error: "Este e-mail já está cadastrado.", ok: false };

  const sites = await ownSiteIds(principalId, input.siteIds);
  const name = input.name.trim();
  const password = await hash(input.password);
  let id = "";
  try {
    await db.transaction(async tx => {
      const [wallet] = await tx
        .insert(pgWallet)
        .values({ balance: 0, createdAt: new Date(), updatedAt: new Date() })
        .returning();
      const [org] = await tx
        .insert(pgOrganization)
        .values({ name: `${name} (subconta)`, walletId: wallet.id })
        .returning();
      const [user] = await tx
        .insert(pgUser)
        .values({
          affiliateCode: generateAffiliateCode(),
          createdAt: new Date(),
          email,
          emailVerified: new Date(),
          name,
          organizationId: org.id,
          organizationRole: "admin",
          password,
          updatedAt: new Date(),
        })
        .returning({ id: pgUser.id });
      id = user.id;
      await tx.insert(userSettings).values({
        createdAt: new Date(),
        emailNotifications: true,
        pushNotifications: true,
        smsNotifications: false,
        updatedAt: new Date(),
        userId: user.id,
      });
      await tx
        .update(pgOrganization)
        .set({ ownerId: user.id })
        .where(eq(pgOrganization.id, org.id));
      await tx.insert(pgUserAccess).values({
        accessAll: null,
        parentUserId: principalId,
        profile: "viewer",
        userId: user.id,
      });
      await tx
        .insert(pgUserAreaPermission)
        .values({ area: BUILDER_AREA, level: "view", userId: user.id });
      if (sites.length > 0) {
        await tx.insert(pgBuilderSiteMember).values(
          sites.map(siteId => ({
            createdBy: principalId,
            role: "posts" as const,
            siteId,
            userId: user.id,
          }))
        );
      }
    });
  } catch (error) {
    console.error("[subcontas] falha ao criar:", error);
    return {
      error: missingTable(error)
        ? "Subcontas ainda não estão ativas no servidor (falta aplicar a atualização do banco)."
        : "Não foi possível criar a subconta.",
      ok: false,
    };
  }
  return { id, ok: true };
}

/** Troca nome, e-mail, senha (opcional; derruba as sessões) e os sites da subconta. */
export async function updateSubaccount(
  principalId: string,
  subId: string,
  input: SubaccountInput
): Promise<Result> {
  if (!(await ownsSubaccount(principalId, subId)))
    return { error: "Subconta não encontrada.", ok: false };
  const basics = checkSubaccountInput(input, false);
  if (basics) return { error: basics, ok: false };
  const email = input.email.trim().toLowerCase();
  const [taken] = await db
    .select({ id: pgUser.id })
    .from(pgUser)
    .where(sql`lower(${pgUser.email}) = ${email}`)
    .limit(1);
  if (taken && taken.id !== subId)
    return { error: "Este e-mail já está cadastrado.", ok: false };

  const sites = await ownSiteIds(principalId, input.siteIds);
  const password = input.password ? await hash(input.password) : null;
  try {
    await db.transaction(async tx => {
      await tx
        .update(pgUser)
        .set({
          email,
          name: input.name.trim(),
          updatedAt: new Date(),
          ...(password ? { password } : {}),
        })
        .where(and(eq(pgUser.id, subId), eq(pgUser.isAdmin, false)));
      // Os sites desta conta principal são trocados; vínculos com sites de outro dono (se houver) ficam.
      const mine = await tx
        .select({ id: pgBuilderSite.id })
        .from(pgBuilderSite)
        .where(eq(pgBuilderSite.userId, principalId));
      const mineIds = mine.map(r => r.id);
      if (mineIds.length > 0) {
        await tx
          .delete(pgBuilderSiteMember)
          .where(
            and(
              eq(pgBuilderSiteMember.userId, subId),
              inArray(pgBuilderSiteMember.siteId, mineIds)
            )
          );
      }
      if (sites.length > 0) {
        await tx.insert(pgBuilderSiteMember).values(
          sites.map(siteId => ({
            createdBy: principalId,
            role: "posts" as const,
            siteId,
            userId: subId,
          }))
        );
      }
    });
    if (password) await invalidateAllSessions(subId);
  } catch (error) {
    console.error("[subcontas] falha ao salvar:", error);
    return { error: "Não foi possível salvar a subconta.", ok: false };
  }
  return { ok: true };
}

/** Remove a subconta: some dos sites, a conta é suspensa, a senha apagada e as sessões derrubadas. */
export async function removeSubaccount(
  principalId: string,
  subId: string
): Promise<Result> {
  if (!(await ownsSubaccount(principalId, subId)))
    return { error: "Subconta não encontrada.", ok: false };
  try {
    await db.transaction(async tx => {
      await tx
        .delete(pgBuilderSiteMember)
        .where(eq(pgBuilderSiteMember.userId, subId));
      await tx
        .delete(pgUserAreaPermission)
        .where(eq(pgUserAreaPermission.userId, subId));
      await tx.delete(pgUserAccess).where(eq(pgUserAccess.userId, subId));
      await tx
        .update(pgUser)
        .set({
          deletedAt: new Date(),
          password: null,
          suspendedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(pgUser.id, subId), eq(pgUser.isAdmin, false)));
    });
    await invalidateAllSessions(subId);
  } catch (error) {
    console.error("[subcontas] falha ao remover:", error);
    return { error: "Não foi possível remover a subconta.", ok: false };
  }
  return { ok: true };
}
