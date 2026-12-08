import {
  type AccessRole,
  clampGrant,
  isAccessRole,
  LEGACY_POSTS_PERMISSIONS,
  permissionsOf,
  type SitePermission,
} from "@repo/site-builder";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { hash } from "@/lib/auth/scrypt";
import { generateAffiliateCode, invalidateAllSessions } from "@/lib/auth/utils";
import { db } from "@/lib/db";
import {
  pgBuilderMemberAccess,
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
 * Usuários da conta (subcontas) do Criador de Sites, com nível de acesso. A conta principal (quem usa o Criador e é dona
 * dos sites) cria uma subconta — uma conta de equipe filha dela (`user_access.parent_user_id`), com só a área "Criador
 * de Sites" —, escolhe em quais sites ela entra (`builder_site_members`) e o nível (`builder_member_access`):
 * **Administrador** (tudo, inclusive gerenciar os outros usuários), **Editor** (só as funções marcadas: posts, cores,
 * textos, blocos, anúncios…) ou **Visualizador** (só vê). O servidor grava só o que as funções liberam (`restrictSite`
 * no `saveSite`). Quem tem "Usuários e acessos" (um Administrador da equipe, ou um Editor com a função) também
 * gerencia os usuários da conta principal, sem dar mais acesso do que tem nem mexer em quem tem mais (`TeamContext`).
 *
 * Tabelas ainda não criadas no banco: sem `builder_site_members`, ninguém é subconta de site nenhum; sem
 * `builder_member_access`, toda subconta é a de antes ("só posts": Posts + Publicar) e só esse nível pode ser dado.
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

// --- nível de acesso -------------------------------------------------------------------------------------------------

export interface MemberAccess {
  permissions: SitePermission[];
  role: AccessRole;
}

/** Subconta de antes dos níveis (sem linha em `builder_member_access`): cria, edita e publica posts. */
export const LEGACY_ACCESS: MemberAccess = {
  permissions: [...LEGACY_POSTS_PERMISSIONS],
  role: "editor",
};

const NOT_READY =
  "Os níveis de acesso ainda não estão ativos no servidor (falta aplicar a atualização do banco). Por enquanto só dá para criar usuários de posts (Editor com Posts e Publicar).";

const isLegacy = (a: MemberAccess) =>
  a.role === "editor" &&
  a.permissions.length === LEGACY_ACCESS.permissions.length &&
  LEGACY_ACCESS.permissions.every(p => a.permissions.includes(p));

const toAccess = (row: {
  permissions: string[];
  role: string;
}): MemberAccess => {
  const role = isAccessRole(row.role) ? row.role : "viewer";
  return { permissions: permissionsOf(role, row.permissions), role };
};

/** O nível de cada usuário (sem linha, ou sem a tabela: o de antes, "só posts"). */
export async function readAccessMany(
  userIds: string[]
): Promise<Map<string, MemberAccess>> {
  const out = new Map<string, MemberAccess>();
  if (userIds.length === 0) return out;
  try {
    const rows = await db
      .select({
        permissions: pgBuilderMemberAccess.permissions,
        role: pgBuilderMemberAccess.role,
        userId: pgBuilderMemberAccess.userId,
      })
      .from(pgBuilderMemberAccess)
      .where(inArray(pgBuilderMemberAccess.userId, userIds));
    for (const r of rows) out.set(r.userId, toAccess(r));
  } catch (error) {
    if (!missingTable(error)) console.error("[subcontas] níveis:", error);
  }
  for (const id of userIds) if (!out.has(id)) out.set(id, LEGACY_ACCESS);
  return out;
}

export async function readMemberAccess(userId: string): Promise<MemberAccess> {
  return (await readAccessMany([userId])).get(userId) ?? LEGACY_ACCESS;
}

let accessTable: boolean | null = null;

/** A tabela dos níveis já existe no banco? (Fica guardado quando sim; enquanto não, confere de novo.) */
async function accessTableReady(): Promise<boolean> {
  if (accessTable) return true;
  try {
    await db
      .select({ userId: pgBuilderMemberAccess.userId })
      .from(pgBuilderMemberAccess)
      .limit(1);
    accessTable = true;
  } catch (error) {
    if (!missingTable(error)) throw error;
    accessTable = false;
  }
  return accessTable;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Grava o nível (sem a tabela, só o de antes é aceito e nada é gravado: é o padrão). */
async function writeAccess(
  tx: Tx,
  userId: string,
  access: MemberAccess,
  by: string,
  ready: boolean
) {
  if (!ready) return;
  await tx
    .insert(pgBuilderMemberAccess)
    .values({
      permissions: access.permissions,
      role: access.role,
      updatedAt: new Date(),
      updatedBy: by,
      userId,
    })
    .onConflictDoUpdate({
      set: {
        permissions: access.permissions,
        role: access.role,
        updatedAt: new Date(),
        updatedBy: by,
      },
      target: pgBuilderMemberAccess.userId,
    });
}

async function deleteAccess(userId: string) {
  try {
    await db
      .delete(pgBuilderMemberAccess)
      .where(eq(pgBuilderMemberAccess.userId, userId));
  } catch (error) {
    if (!missingTable(error)) console.error("[subcontas] apagar nível:", error);
  }
}

// --- sites -----------------------------------------------------------------------------------------------------------

/** A conta é subconta deste site? (`null` = não é.) */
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

/** O nível da conta neste site, se ela é subconta dele (`null` = não é). */
export async function memberAccess(
  userId: string,
  siteId: string
): Promise<MemberAccess | null> {
  if (!(await memberRole(userId, siteId))) return null;
  return readMemberAccess(userId);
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

/** A conta principal de quem esta conta é subconta (`null` = não é subconta de ninguém). */
async function parentOf(userId: string): Promise<string | null> {
  const [access] = await db
    .select({ parent: pgUserAccess.parentUserId })
    .from(pgUserAccess)
    .innerJoin(pgUser, eq(pgUser.id, pgUserAccess.parentUserId))
    .where(and(eq(pgUserAccess.userId, userId), eq(pgUser.isAdmin, false)))
    .limit(1);
  return access?.parent ?? null;
}

/**
 * A conta é uma subconta **criada** por uma conta principal (conta nova, só para a equipe)? Ela não cria nem exclui
 * sites e o Criador mostra só os sites liberados. Conta que já existia e foi **vinculada** como subconta não é: segue
 * com os próprios sites e ganha, além deles, os sites liberados.
 */
export async function isSubaccount(userId: string): Promise<boolean> {
  return Boolean(await parentOf(userId)) && (await createdHere(userId));
}

// --- quem gerencia ---------------------------------------------------------------------------------------------------

/** Quem concede: a conta principal (dona de tudo) ou um usuário da equipe com o nível dele. */
export type Granter =
  | { permissions: SitePermission[]; role: "owner" }
  | { permissions: SitePermission[]; role: AccessRole };

/**
 * Uma equipe que o usuário gerencia: a dele (conta principal) ou a da conta principal de quem ele é Administrador /
 * tem "Usuários e acessos". `siteIds` = os sites que ele pode liberar (`null` = todos os da conta principal).
 */
export interface TeamContext {
  granter: Granter;
  principalId: string;
  principalName: string;
  selfId: string;
  siteIds: string[] | null;
}

/** As equipes que o usuário gerencia (vazio = nenhuma: a página de usuários não abre para ele). */
export async function teamContexts(user: {
  id: string;
  name?: string | null;
}): Promise<TeamContext[]> {
  const out: TeamContext[] = [];
  const parent = await parentOf(user.id);
  const created = parent ? await createdHere(user.id) : false;
  if (!created) {
    out.push({
      granter: { permissions: permissionsOf("admin"), role: "owner" },
      principalId: user.id,
      principalName: user.name ?? "",
      selfId: user.id,
      siteIds: null,
    });
  }
  if (parent) {
    const access = await readMemberAccess(user.id);
    if (access.permissions.includes("team")) {
      const [owner] = await db
        .select({ name: pgUser.name })
        .from(pgUser)
        .where(eq(pgUser.id, parent))
        .limit(1);
      const sites = (await memberSites(user.id)).map(s => s.id);
      out.push({
        granter: { permissions: access.permissions, role: access.role },
        principalId: parent,
        principalName: owner?.name ?? "",
        selfId: user.id,
        siteIds: await ownSiteIds(parent, sites),
      });
    }
  }
  return out;
}

/** O contexto de uma equipe que o usuário gerencia (refeito a cada ação: Server Actions são POSTs públicos). */
export async function teamContextFor(
  user: { id: string; name?: string | null },
  principalId: string
): Promise<TeamContext | null> {
  return (
    (await teamContexts(user)).find(c => c.principalId === principalId) ?? null
  );
}

/** Quem concede pode mexer neste usuário? (Não em si mesmo, nem em quem tem mais acesso que ele.) */
export function canManage(granter: Granter, target: MemberAccess): boolean {
  if (granter.role === "owner") return true;
  if (target.role === "admin" && granter.role !== "admin") return false;
  return target.permissions.every(p => granter.permissions.includes(p));
}

// --- lista -----------------------------------------------------------------------------------------------------------

export interface SubaccountRow {
  access: MemberAccess;
  email: string;
  /** Conta que já existia e foi vinculada: nome, e-mail e senha são dela (não se mexem); remover só desfaz o vínculo. */
  existing: boolean;
  id: string;
  /** Quem está vendo a lista pode editar e remover este usuário. */
  manageable: boolean;
  name: string;
  /** É quem está vendo a lista (um administrador da equipe não muda o próprio acesso). */
  self: boolean;
  siteIds: string[];
}

/** Os usuários de uma equipe, com os sites liberados e o nível de cada um. */
export async function listSubaccounts(
  ctx: TeamContext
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
      and(
        eq(pgUserAccess.parentUserId, ctx.principalId),
        isNull(pgUser.deletedAt)
      )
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
  const levels = await readAccessMany(users.map(u => u.id));
  return users.map(({ org, ...u }) => {
    const access = levels.get(u.id) ?? LEGACY_ACCESS;
    return {
      ...u,
      access,
      existing: !CREATED_ORG.test(org ?? ""),
      manageable: u.id !== ctx.selfId && canManage(ctx.granter, access),
      self: u.id === ctx.selfId,
      siteIds: links.filter(l => l.userId === u.id).map(l => l.siteId),
    };
  });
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

/** Os sites que este contexto libera, dentre os pedidos. */
async function allowedSites(
  ctx: TeamContext,
  siteIds: string[]
): Promise<string[]> {
  const own = await ownSiteIds(ctx.principalId, siteIds);
  return ctx.siteIds ? own.filter(id => ctx.siteIds?.includes(id)) : own;
}

/** Os sites que este contexto pode trocar num usuário (os outros vínculos dele ficam como estão). */
async function managedSites(tx: Tx, ctx: TeamContext): Promise<string[]> {
  if (ctx.siteIds) return ctx.siteIds;
  const mine = await tx
    .select({ id: pgBuilderSite.id })
    .from(pgBuilderSite)
    .where(eq(pgBuilderSite.userId, ctx.principalId));
  return mine.map(r => r.id);
}

/** Troca os sites do usuário dentro do que o contexto gerencia. */
async function replaceSites(
  tx: Tx,
  ctx: TeamContext,
  userId: string,
  sites: string[]
) {
  const managed = await managedSites(tx, ctx);
  if (managed.length > 0) {
    await tx
      .delete(pgBuilderSiteMember)
      .where(
        and(
          eq(pgBuilderSiteMember.userId, userId),
          inArray(pgBuilderSiteMember.siteId, managed)
        )
      );
  }
  if (sites.length > 0) {
    await tx
      .insert(pgBuilderSiteMember)
      .values(
        sites.map(siteId => ({
          createdBy: ctx.principalId,
          role: "posts" as const,
          siteId,
          userId,
        }))
      )
      .onConflictDoNothing();
  }
}

/** O usuário é desta equipe? */
async function inTeam(principalId: string, subId: string): Promise<boolean> {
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

/** Pode mexer neste usuário: é da equipe, não é quem está mexendo e não tem mais acesso que ele. */
async function checkTarget(
  ctx: TeamContext,
  subId: string
): Promise<string | null> {
  if (subId === ctx.selfId)
    return "Você não pode mudar o seu próprio acesso. Peça a quem administra a conta.";
  if (!(await inTeam(ctx.principalId, subId))) return "Usuário não encontrado.";
  if (!canManage(ctx.granter, await readMemberAccess(subId)))
    return "Este usuário tem mais acesso do que você: só quem tem esse acesso pode mudá-lo.";
  return null;
}

export interface SubaccountInput {
  email: string;
  name: string;
  password: string;
  /** Funções do Editor (as de `SITE_PERMISSIONS`); ignoradas nos outros níveis. */
  permissions: string[];
  role: string;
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

/** O nível pedido, dentro do que quem concede pode dar (e do que o banco já aceita). */
async function grantFor(
  ctx: TeamContext,
  input: SubaccountInput
): Promise<Result<{ access: MemberAccess; ready: boolean }>> {
  if (!isAccessRole(input.role))
    return { error: "Escolha o nível de acesso.", ok: false };
  const grant = clampGrant(ctx.granter, input.role, input.permissions);
  if ("error" in grant) return { error: grant.error, ok: false };
  const access = {
    permissions: permissionsOf(grant.role, grant.permissions),
    role: grant.role,
  };
  const ready = await accessTableReady();
  if (!ready && !isLegacy(access)) return { error: NOT_READY, ok: false };
  return { access, ok: true, ready };
}

/**
 * Cria o usuário: conta nova (e-mail já verificado; entra com a senha definida), organização própria vazia, acesso de
 * equipe filho da conta principal só com "Criador de Sites", o nível e os sites escolhidos (só os da conta principal
 * que quem cria pode liberar).
 */
export async function createSubaccount(
  ctx: TeamContext,
  input: SubaccountInput
): Promise<Result<{ id: string; linked: boolean }>> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200)
    return { error: "Informe um e-mail válido.", ok: false };
  const grant = await grantFor(ctx, input);
  if (!grant.ok) return grant;
  const [existing] = await db
    .select({ id: pgUser.id })
    .from(pgUser)
    .where(sql`lower(${pgUser.email}) = ${email}`)
    .limit(1);
  // Subconta removida antes (conta-casca suspensa, criada como subconta): volta a ser subconta, com nome e senha novos.
  if (existing && (await removedSubaccount(existing.id))) {
    const basics = checkSubaccountInput(input, true);
    if (basics) return { error: basics, ok: false };
    return reviveSubaccount(ctx, existing.id, input, grant);
  }
  // E-mail que já tem conta no Atlas: vincula a conta dela (sem mexer em nome nem senha).
  if (existing) return linkExisting(ctx, existing.id, input.siteIds, grant);
  const basics = checkSubaccountInput(input, true);
  if (basics) return { error: basics, ok: false };

  const sites = await allowedSites(ctx, input.siteIds);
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
        parentUserId: ctx.principalId,
        profile: "viewer",
        userId: user.id,
      });
      await tx
        .insert(pgUserAreaPermission)
        .values({ area: BUILDER_AREA, level: "view", userId: user.id });
      await replaceSites(tx, ctx, user.id, sites);
      await writeAccess(tx, user.id, grant.access, ctx.selfId, grant.ready);
    });
  } catch (error) {
    console.error("[subcontas] falha ao criar:", error);
    return {
      error: missingTable(error)
        ? "Subcontas ainda não estão ativas no servidor (falta aplicar a atualização do banco)."
        : "Não foi possível criar o usuário.",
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

/** Reativa a conta de uma subconta removida como usuário desta equipe (nome e senha novos). */
async function reviveSubaccount(
  ctx: TeamContext,
  userId: string,
  input: SubaccountInput,
  grant: { access: MemberAccess; ready: boolean }
): Promise<Result<{ id: string; linked: boolean }>> {
  const sites = await allowedSites(ctx, input.siteIds);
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
        parentUserId: ctx.principalId,
        profile: "viewer",
        userId,
      });
      await tx
        .insert(pgUserAreaPermission)
        .values({ area: BUILDER_AREA, level: "view", userId })
        .onConflictDoNothing();
      await replaceSites(tx, ctx, userId, sites);
      await writeAccess(tx, userId, grant.access, ctx.selfId, grant.ready);
    });
  } catch (error) {
    console.error("[subcontas] falha ao reativar:", error);
    return { error: "Não foi possível criar o usuário.", ok: false };
  }
  return { id: userId, linked: false, ok: true };
}

/**
 * Vincula uma conta que já existe como usuário da equipe: ela continua com tudo o que é dela (nome, senha, sites,
 * serviços) e ganha o nível escolhido nos sites liberados. Recusa admin, a própria conta principal, conta suspensa e
 * conta que já é de outra equipe.
 */
async function linkExisting(
  ctx: TeamContext,
  userId: string,
  siteIds: string[],
  grant: { access: MemberAccess; ready: boolean }
): Promise<Result<{ id: string; linked: boolean }>> {
  if (userId === ctx.principalId || userId === ctx.selfId)
    return {
      error: "Esse é o e-mail da conta principal (ou o seu).",
      ok: false,
    };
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
      error: "Esta conta é de administrador do Atlas e não pode ser subconta.",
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
        access.parent === ctx.principalId
          ? "Esta conta já é desta equipe: edite o acesso dela na lista."
          : "Esta conta já faz parte de outra equipe.",
      ok: false,
    };
  }
  const sites = await allowedSites(ctx, siteIds);
  try {
    await db.transaction(async tx => {
      await tx.insert(pgUserAccess).values({
        accessAll: null,
        parentUserId: ctx.principalId,
        profile: "viewer",
        userId,
      });
      await tx
        .insert(pgUserAreaPermission)
        .values({ area: BUILDER_AREA, level: "view", userId })
        .onConflictDoNothing();
      await replaceSites(tx, ctx, userId, sites);
      await writeAccess(tx, userId, grant.access, ctx.selfId, grant.ready);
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

/** Troca nome, e-mail, senha (opcional; derruba as sessões), o nível e os sites do usuário. */
export async function updateSubaccount(
  ctx: TeamContext,
  subId: string,
  input: SubaccountInput
): Promise<Result> {
  const denied = await checkTarget(ctx, subId);
  if (denied) return { error: denied, ok: false };
  const grant = await grantFor(ctx, input);
  if (!grant.ok) return grant;
  const sites = await allowedSites(ctx, input.siteIds);
  // Conta vinculada (já existia): só o nível e os sites mudam; nome, e-mail e senha são dela.
  if (!(await createdHere(subId))) {
    try {
      await db.transaction(async tx => {
        await replaceSites(tx, ctx, subId, sites);
        await writeAccess(tx, subId, grant.access, ctx.selfId, grant.ready);
      });
    } catch (error) {
      console.error("[subcontas] falha ao salvar vinculada:", error);
      return { error: "Não foi possível salvar o usuário.", ok: false };
    }
    return { ok: true };
  }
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
      await replaceSites(tx, ctx, subId, sites);
      await writeAccess(tx, subId, grant.access, ctx.selfId, grant.ready);
    });
    if (password) await invalidateAllSessions(subId);
  } catch (error) {
    console.error("[subcontas] falha ao salvar:", error);
    return { error: "Não foi possível salvar o usuário.", ok: false };
  }
  return { ok: true };
}

/**
 * Remove o usuário. Criado aqui: some dos sites, a conta é suspensa, a senha apagada e as sessões derrubadas.
 * Vinculado (já existia): só perde o vínculo e o acesso aos sites desta conta principal; a conta dele continua normal.
 */
export async function removeSubaccount(
  ctx: TeamContext,
  subId: string
): Promise<Result> {
  const denied = await checkTarget(ctx, subId);
  if (denied) return { error: denied, ok: false };
  // Quem gerencia só parte dos sites não remove quem também entra em outros (tiraria o acesso que não é dele dar).
  if (ctx.siteIds) {
    const theirs = (await memberSites(subId)).map(s => s.id);
    const mine = await ownSiteIds(ctx.principalId, theirs);
    if (mine.some(id => !ctx.siteIds?.includes(id)))
      return {
        error:
          "Este usuário entra em sites que você não gerencia: tire só os seus sites dele, editando.",
        ok: false,
      };
  }
  if (!(await createdHere(subId))) {
    try {
      await db.transaction(async tx => {
        const mine = await tx
          .select({ id: pgBuilderSite.id })
          .from(pgBuilderSite)
          .where(eq(pgBuilderSite.userId, ctx.principalId));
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
              eq(pgUserAccess.parentUserId, ctx.principalId)
            )
          );
      });
    } catch (error) {
      console.error("[subcontas] falha ao desvincular:", error);
      return { error: "Não foi possível remover o vínculo.", ok: false };
    }
    await deleteAccess(subId);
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
    return { error: "Não foi possível remover o usuário.", ok: false };
  }
  await deleteAccess(subId);
  return { ok: true };
}
