"use server";

import { and, ilike, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getRealUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pgUser } from "@/lib/db/schema";
import { isMasterAdmin } from "@/lib/permissions/master";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import {
  addMonths,
  CREDIT_SCALE,
  creditBalance,
  grantCredits,
} from "@/lib/site-builder/ai/credits";
import { isUuid } from "@/lib/site-builder/delegation";
import { ADMIN_GRANT_MAX, ADMIN_GRANT_PREFIX } from "./limits";

export interface CreditUser {
  balance: number;
  email: string;
  id: string;
  name: string;
}

interface Failure {
  error: string;
  ok: false;
}

const ONLY_MASTER = "Só o admin master adiciona créditos.";

async function master() {
  const user = await getRealUser();
  return isMasterAdmin(user) ? user : null;
}

const likeTerm = (value: string) =>
  `%${value.replace(/[\\%_]/g, m => `\\${m}`)}%`;

/** Busca qualquer conta por nome ou e-mail, com o saldo de agora. */
export async function searchCreditUsers(
  query: string
): Promise<{ ok: true; rows: CreditUser[] } | Failure> {
  if (!(await master())) return { error: ONLY_MASTER, ok: false };
  const term = String(query ?? "")
    .trim()
    .slice(0, 80);
  if (term.length < 2) return { ok: true, rows: [] };
  const rows = await db
    .select({
      email: pgUser.email,
      id: pgUser.id,
      name: pgUser.name,
      units: sql<number>`(select coalesce(sum(l.remaining_units), 0)::int from ai_builder_credit_lots l where l.user_id = "users"."id" and l.expires_at > ${new Date().toISOString()}::timestamp)`,
    })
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
  return {
    ok: true,
    rows: rows.map(({ units, ...u }) => ({
      ...u,
      balance: Number(units) / CREDIT_SCALE,
    })),
  };
}

/**
 * Coloca créditos na conta escolhida, com a validade dos pacotes extras. `requestId` vem da tela: clique duplo ou
 * reenvio do mesmo pedido não credita duas vezes.
 */
export async function addUserCredits(input: {
  credits: number;
  requestId: string;
  userId: string;
}): Promise<{ balance: number; ok: true } | Failure> {
  const admin = await master();
  if (!admin) return { error: ONLY_MASTER, ok: false };
  const { credits, requestId, userId } = input;
  if (
    typeof userId !== "string" ||
    typeof requestId !== "string" ||
    !isUuid(userId) ||
    !isUuid(requestId)
  )
    return { error: "Escolha um usuário.", ok: false };
  if (
    !Number.isSafeInteger(credits) ||
    credits < 1 ||
    credits > ADMIN_GRANT_MAX
  )
    return {
      error: `Informe um número inteiro de 1 a ${ADMIN_GRANT_MAX.toLocaleString("pt-BR")}.`,
      ok: false,
    };
  const config = atlasCreditsConfigOrNull();
  if (!config)
    return {
      error: "Os créditos da Atlas IA não estão configurados no servidor.",
      ok: false,
    };
  const target = await db.query.pgUser.findFirst({
    columns: { deletedAt: true, id: true },
    where: (u, { eq }) => eq(u.id, userId),
  });
  if (!target || target.deletedAt)
    return { error: "Usuário não encontrado.", ok: false };
  try {
    await grantCredits({
      credits,
      creditType: "topup",
      expiresAt: addMonths(new Date(), config.topupValidityMonths),
      metadata: { adminId: admin.id },
      sourceReference: `${ADMIN_GRANT_PREFIX}${requestId}`,
      userId,
    });
  } catch (error) {
    console.error("[ATLAS-IA] falha ao adicionar créditos", error);
    return { error: "Não foi possível adicionar os créditos.", ok: false };
  }
  revalidatePath("/admin/creditos-ia");
  return { balance: await creditBalance(userId), ok: true };
}
