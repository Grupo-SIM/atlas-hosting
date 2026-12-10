"use server";

import { and, ilike, inArray, isNull, or } from "drizzle-orm";
import { getRealUser } from "@/lib/auth/index";
import { db } from "@/lib/db";
import { pgUser } from "@/lib/db/schema";
import { isMasterAdmin } from "@/lib/permissions/master";
import { isUuid } from "@/lib/site-builder/delegation";
import {
  isLiveCursorsMode,
  LIVE_CURSORS_MAX_USERS,
  type LiveCursorsMode,
  readLiveCursors,
  writeLiveCursors,
} from "@/lib/site-builder/live-cursors";
import { presenceHub } from "@/lib/site-builder/presence-hub";

export interface LiveCursorUser {
  email: string;
  id: string;
  isAdmin: boolean;
  name: string;
}

interface Failure {
  error: string;
  ok: false;
}

const ONLY_MASTER = "Só o admin master mexe nos cursores ao vivo.";

async function master() {
  const user = await getRealUser();
  return isMasterAdmin(user) ? user : null;
}

const columns = {
  email: pgUser.email,
  id: pgUser.id,
  isAdmin: pgUser.isAdmin,
  name: pgUser.name,
};

const row = (u: {
  email: string;
  id: string;
  isAdmin: boolean | null;
  name: string;
}): LiveCursorUser => ({ ...u, isAdmin: u.isAdmin === true });

/** Configuração atual, com nome e e-mail de quem foi escolhido. */
export async function getLiveCursors(): Promise<
  { mode: LiveCursorsMode; ok: true; users: LiveCursorUser[] } | Failure
> {
  if (!(await master())) return { error: ONLY_MASTER, ok: false };
  const settings = await readLiveCursors();
  const users = settings.userIds.length
    ? await db
        .select(columns)
        .from(pgUser)
        .where(inArray(pgUser.id, settings.userIds))
        .orderBy(pgUser.name)
    : [];
  return { mode: settings.mode, ok: true, users: users.map(row) };
}

const likeTerm = (value: string) =>
  `%${value.replace(/[\\%_]/g, m => `\\${m}`)}%`;

/** Busca qualquer pessoa cadastrada (cliente, equipe ou admin) por nome ou e-mail. */
export async function searchLiveCursorUsers(
  query: string
): Promise<{ ok: true; rows: LiveCursorUser[] } | Failure> {
  if (!(await master())) return { error: ONLY_MASTER, ok: false };
  const term = String(query ?? "")
    .trim()
    .slice(0, 80);
  if (term.length < 2) return { ok: true, rows: [] };
  const rows = await db
    .select(columns)
    .from(pgUser)
    .where(
      and(
        isNull(pgUser.deletedAt),
        or(
          ilike(pgUser.email, likeTerm(term)),
          ilike(pgUser.name, likeTerm(term))
        )
      )
    )
    .orderBy(pgUser.name)
    .limit(12);
  return { ok: true, rows: rows.map(row) };
}

/** Liga para todos, só para os escolhidos, ou desliga. Vale na hora para quem está com o editor aberto. */
export async function saveLiveCursors(
  mode: LiveCursorsMode,
  userIds: string[]
): Promise<{ ok: true } | Failure> {
  const user = await master();
  if (!user) return { error: ONLY_MASTER, ok: false };
  if (!isLiveCursorsMode(mode) || !Array.isArray(userIds))
    return { error: "Dados inválidos.", ok: false };
  const ids = [
    ...new Set(userIds.filter(id => typeof id === "string" && isUuid(id))),
  ];
  if (ids.length > LIVE_CURSORS_MAX_USERS)
    return {
      error: `Escolha até ${LIVE_CURSORS_MAX_USERS} pessoas, ou ligue para todos.`,
      ok: false,
    };
  if (mode === "some" && !ids.length)
    return { error: "Escolha pelo menos uma pessoa.", ok: false };
  const settings = { mode, userIds: ids };
  try {
    await writeLiveCursors(settings, user.id);
  } catch (error) {
    console.error("[cursores ao vivo] não foi possível salvar:", error);
    return {
      error:
        "Não foi possível salvar. Se a tabela dos cursores ainda não existe, falta aplicar a migration 0023.",
      ok: false,
    };
  }
  presenceHub.setSettings(settings);
  return { ok: true };
}
