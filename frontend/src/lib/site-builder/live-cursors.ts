import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgBuilderLiveCursors, type User } from "@/lib/db/schema";
import { isMasterAdmin } from "@/lib/permissions/master";

/**
 * Cursores ao vivo no editor (sites e templates): quem está editando junto vê o cursor dos outros, com nome e cor.
 * Só o admin master liga, para todos ou só para algumas pessoas.
 */
export type LiveCursorsMode = "all" | "off" | "some";

export interface LiveCursorsSettings {
  mode: LiveCursorsMode;
  /** Com `some`: quem participa (o admin master participa sempre que estiver ligado). */
  userIds: string[];
}

export const LIVE_CURSORS_OFF: LiveCursorsSettings = {
  mode: "off",
  userIds: [],
};
const ROW_ID = "global";
export const LIVE_CURSORS_MAX_USERS = 200;

export const isLiveCursorsMode = (v: unknown): v is LiveCursorsMode =>
  v === "all" || v === "off" || v === "some";

/** Lê a configuração. Sem a tabela (migration ainda não aplicada) ou com erro, fica desligado. */
export async function readLiveCursors(): Promise<LiveCursorsSettings> {
  try {
    const [row] = await db
      .select({
        mode: pgBuilderLiveCursors.mode,
        userIds: pgBuilderLiveCursors.userIds,
      })
      .from(pgBuilderLiveCursors)
      .where(eq(pgBuilderLiveCursors.id, ROW_ID))
      .limit(1);
    if (!row || !isLiveCursorsMode(row.mode)) return LIVE_CURSORS_OFF;
    return { mode: row.mode, userIds: row.userIds ?? [] };
  } catch {
    return LIVE_CURSORS_OFF;
  }
}

export async function writeLiveCursors(
  settings: LiveCursorsSettings,
  by: string
): Promise<void> {
  const values = {
    mode: settings.mode,
    updatedAt: new Date(),
    updatedBy: by,
    userIds: settings.userIds,
  };
  await db
    .insert(pgBuilderLiveCursors)
    .values({ id: ROW_ID, ...values })
    .onConflictDoUpdate({ set: values, target: pgBuilderLiveCursors.id });
}

/** Esta pessoa (usuário real da sessão) participa dos cursores ao vivo? */
export function liveCursorsFor(
  settings: LiveCursorsSettings,
  user: Pick<User, "email" | "id" | "isAdmin">
): boolean {
  if (settings.mode === "all") return true;
  if (settings.mode === "off") return false;
  return isMasterAdmin(user) || settings.userIds.includes(user.id);
}

/** Nome no cursor: admins do Atlas (o mesmo nível do master) aparecem como "Anônimo"; os demais, com o nome. */
export function presenceName(user: Pick<User, "isAdmin" | "name">): string {
  if (user.isAdmin === true) return "Anônimo";
  return user.name?.trim().slice(0, 40) || "Usuário";
}
