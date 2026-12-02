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

const CREATED_ORG = / \(subconta\)$/;

/** A organização da conta é a que a conta principal criou junto com a subconta ("Nome (subconta)")? */
async function createdHere(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ org: pgOrganization.name })
    .from(pgUser)
    .innerJoin(pgOrganization, eq(pgOrganization.id, pgUser.organizationId))
    .where(eq(pgUser.id, userId))
    .limit(1);
  return CREATED_ORG.test(row?.org ?? "");
}

/**
 * A conta é uma subconta **criada** por uma conta principal (conta nova, só para postar)? Ela não cria nem exclui sites
 * e o Criador mostra só os sites liberados. Conta que já existia e foi **vinculada** como subconta não é: segue com os
 * próprios sites e ganha, além deles, os sites em que pode postar.
 */
export async function isSubaccount(userId: string): Promise<boolean> {
  const [access] = await db
    .select({ parent: pgUserAccess.parentUserId })
    .from(pgUserAccess)
    .innerJoin(pgUser, eq(pgUser.id, pgUserAccess.parentUserId))
    .where(and(eq(pgUserAccess.userId, userId), eq(pgUser.isAdmin, false)))
    .limit(1);
  return Boolean(access?.parent) && (await createdHere(userId));
}

export interface SubaccountRow {
  email: string;
  /** Conta que já existia e foi vinculada: nome, e-mail e senha são dela (não se mexem); remover só desfaz o vínculo. */
  existing: boolean;
  id: string;
  name: string;
  siteIds: string[];
}

/** As subcontas de uma conta principal, com os sites liberados para cada uma. */
export async function listSubaccounts(
  principalId: string
): Promise<SubaccountRow[]> {
  const users = await db
    .select({
      email: pgUser.email,
      id: pgUser.id,
      name: pgUser.name,
      org: pgOrganization.name,
    })
    .from(pgUserAccess)
    .innerJoin(pgUser, eq(pgUser.id, pgUserAccess.userId))
    .leftJoin(pgOrganization, eq(pgOrganization.id, pgUser.organizationId))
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
  return users.map(({ org, ...u }) => ({
    ...u,
    existing: !CREATED_ORG.test(org ?? ""),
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
): Promise<Result<{ id: string; linked: boolean }>> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200)
    return { error: "Informe um e-mail válido.", ok: false };
  const [existing] = await db
    .select({ id: pgUser.id })
    .from(pgUser)
    .where(sql`lower(${pgUser.email}) = ${email}`)
    .limit(1);
  // Subconta removida antes (conta-casca suspensa, criada como subconta): volta a ser subconta, com nome e senha novos.
  if (existing && (await removedSubaccount(existing.id))) {
    const basics = checkSubaccountInput(input, true);
    if (basics) return { error: basics, ok: false };
    return reviveSubaccount(principalId, existing.id, input);
  }
  // E-mail que já tem conta no Atlas: vincula a conta dela (sem mexer em nome nem senha).
  if (existing) return linkExisting(principalId, existing.id, input.siteIds);
  const basics = checkSubaccountInput(input, true);
  if (basics) return { error: basics, ok: false };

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
  return { id, linked: false, ok: true };
}

/** Subconta criada e depois removida: suspensa e apagada, organização "(subconta)" e sem acesso de equipe. */
async function removedSubaccount(userId: string): Promise<boolean> {
  const [u] = await db
    .select({
      deletedAt: pgUser.deletedAt,
      isAdmin: pgUser.isAdmin,
      suspendedAt: pgUser.suspendedAt,
    })
    .from(pgUser)
    .where(eq(pgUser.id, userId))
    .limit(1);
  if (!u || u.isAdmin || !(u.deletedAt || u.suspendedAt)) return false;
  if (!(await createdHere(userId))) return false;
  const [access] = await db
    .select({ userId: pgUserAccess.userId })
    .from(pgUserAccess)
    .where(eq(pgUserAccess.userId, userId))
    .limit(1);
  return !access;
}

/** Reativa a conta de uma subconta removida como subconta desta conta principal (nome e senha novos). */
async function reviveSubaccount(
  principalId: string,
  userId: string,
  input: SubaccountInput
): Promise<Result<{ id: string; linked: boolean }>> {
  const sites = await ownSiteIds(principalId, input.siteIds);
  const password = await hash(input.password);
  const name = input.name.trim();
  try {
    await db.transaction(async tx => {
      await tx
        .update(pgUser)
        .set({
          deletedAt: null,
          name,
          password,
          suspendedAt: null,
          updatedAt: new Date(),
        })
        .where(and(eq(pgUser.id, userId), eq(pgUser.isAdmin, false)));
      await tx.insert(pgUserAccess).values({
        accessAll: null,
        parentUserId: principalId,
        profile: "viewer",
        userId,
      });
      await tx
        .insert(pgUserAreaPermission)
        .values({ area: BUILDER_AREA, level: "view", userId })
        .onConflictDoNothing();
      if (sites.length > 0) {
        await tx
          .insert(pgBuilderSiteMember)
          .values(
            sites.map(siteId => ({
              createdBy: principalId,
              role: "posts" as const,
              siteId,
              userId,
            }))
          )
          .onConflictDoNothing();
      }
    });
  } catch (error) {
    console.error("[subcontas] falha ao reativar:", error);
    return { error: "Não foi possível criar a subconta.", ok: false };
  }
  return { id: userId, linked: false, ok: true };
}

/**
 * Vincula uma conta que já existe como subconta "só posts": ela continua com tudo o que é dela (nome, senha, sites,
 * serviços) e ganha acesso de posts aos sites escolhidos. Recusa admin, a própria conta principal, conta suspensa e
 * conta que já é de outra equipe.
 */
async function linkExisting(
  principalId: string,
  userId: string,
  siteIds: string[]
): Promise<Result<{ id: string; linked: boolean }>> {
  if (userId === principalId)
    return { error: "Esse é o e-mail da sua própria conta.", ok: false };
  const [target] = await db
    .select({
      deletedAt: pgUser.deletedAt,
      isAdmin: pgUser.isAdmin,
      suspendedAt: pgUser.suspendedAt,
    })
    .from(pgUser)
    .where(eq(pgUser.id, userId))
    .limit(1);
  if (!target || target.deletedAt || target.suspendedAt)
    return { error: "Esta conta não está ativa.", ok: false };
  if (target.isAdmin)
    return {
      error: "Esta conta é de administrador e não pode ser subconta.",
      ok: false,
    };
  const [access] = await db
    .select({ parent: pgUserAccess.parentUserId })
    .from(pgUserAccess)
    .where(eq(pgUserAccess.userId, userId))
    .limit(1);
  if (access) {
    return {
      error:
        access.parent === principalId
          ? "Esta conta já é sua subconta: edite os sites dela na lista."
          : "Esta conta já faz parte de outra equipe.",
      ok: false,
    };
  }
  const sites = await ownSiteIds(principalId, siteIds);
  try {
    await db.transaction(async tx => {
      await tx.insert(pgUserAccess).values({
        accessAll: null,
        parentUserId: principalId,
        profile: "viewer",
        userId,
      });
      await tx
        .insert(pgUserAreaPermission)
        .values({ area: BUILDER_AREA, level: "view", userId })
        .onConflictDoNothing();
      if (sites.length > 0) {
        await tx
          .insert(pgBuilderSiteMember)
          .values(
            sites.map(siteId => ({
              createdBy: principalId,
              role: "posts" as const,
              siteId,
              userId,
            }))
          )
          .onConflictDoNothing();
      }
    });
  } catch (error) {
    console.error("[subcontas] falha ao vincular:", error);
    return {
      error: missingTable(error)
        ? "Subcontas ainda não estão ativas no servidor (falta aplicar a atualização do banco)."
        : "Não foi possível vincular a conta.",
      ok: false,
    };
  }
  return { id: userId, linked: true, ok: true };
}

/** Troca nome, e-mail, senha (opcional; derruba as sessões) e os sites da subconta. */
export async function updateSubaccount(
  principalId: string,
  subId: string,
  input: SubaccountInput
): Promise<Result> {
  if (!(await ownsSubaccount(principalId, subId)))
    return { error: "Subconta não encontrada.", ok: false };
  // Conta vinculada (já existia): só os sites mudam; nome, e-mail e senha são dela.
  const linked = !(await createdHere(subId));
  if (linked) return setSites(principalId, subId, input.siteIds);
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

/** Troca só os sites desta conta principal liberados para a subconta. */
async function setSites(
  principalId: string,
  subId: string,
  siteIds: string[]
): Promise<Result> {
  const sites = await ownSiteIds(principalId, siteIds);
  try {
    await db.transaction(async tx => {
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
  } catch (error) {
    console.error("[subcontas] falha ao salvar sites:", error);
    return { error: "Não foi possível salvar os sites.", ok: false };
  }
  return { ok: true };
}

/**
 * Remove a subconta. Criada aqui: some dos sites, a conta é suspensa, a senha apagada e as sessões derrubadas.
 * Vinculada (já existia): só perde o vínculo e o acesso aos sites desta conta principal; a conta dela continua normal.
 */
export async function removeSubaccount(
  principalId: string,
  subId: string
): Promise<Result> {
  if (!(await ownsSubaccount(principalId, subId)))
    return { error: "Subconta não encontrada.", ok: false };
  if (!(await createdHere(subId))) {
    try {
      await db.transaction(async tx => {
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
        await tx
          .delete(pgUserAreaPermission)
          .where(
            and(
              eq(pgUserAreaPermission.userId, subId),
              eq(pgUserAreaPermission.area, BUILDER_AREA)
            )
          );
        await tx
          .delete(pgUserAccess)
          .where(
            and(
              eq(pgUserAccess.userId, subId),
              eq(pgUserAccess.parentUserId, principalId)
            )
          );
      });
    } catch (error) {
      console.error("[subcontas] falha ao desvincular:", error);
      return { error: "Não foi possível remover o vínculo.", ok: false };
    }
    return { ok: true };
  }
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
