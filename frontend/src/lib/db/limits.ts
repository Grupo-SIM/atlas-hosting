import { type SQL, sql } from "drizzle-orm";

/**
 * Primeira instrução de uma transação que trava linhas: se quem abriu a transação sumir (rede caiu, processo
 * reiniciou), o banco a desfaz sozinho em 30s e solta a trava, em vez de deixar todos na fila. Com `lockSeconds`,
 * também desiste de esperar pela trava de outro (erro `55P03`, ver `isLockTimeout`).
 */
export async function limitTransaction(
  tx: { execute: (query: SQL) => PromiseLike<unknown> },
  lockSeconds?: number
) {
  await tx.execute(
    sql`select set_config('idle_in_transaction_session_timeout', '30s', true), set_config('lock_timeout', ${lockSeconds ? `${lockSeconds}s` : "0"}, true)`
  );
}

/** Desistiu de esperar a trava de outra transação (`lock_timeout`). */
export function isLockTimeout(error: unknown) {
  const e = error as { cause?: { code?: string }; code?: string } | null;
  return e?.code === "55P03" || e?.cause?.code === "55P03";
}
