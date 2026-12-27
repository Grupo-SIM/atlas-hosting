import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema/index";

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL ?? "",
    // Com o banco lotado ou fora do ar, a página falha em 30s em vez de ficar esperando para sempre.
    connectionTimeoutMillis: 30_000,
    // Percebe a conexão que caiu no caminho, em vez de esperar uma resposta que não vem.
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });
  // Sem estes ouvintes, uma conexão que cai vira erro não tratado no processo; a consulta em curso já recebe a falha.
  pool.on("error", error =>
    console.error("[DB] conexão ociosa caiu:", error.message)
  );
  pool.on("connect", client => {
    client.on("error", error =>
      console.error("[DB] conexão caiu:", error.message)
    );
  });
  return pool;
}

// Em desenvolvimento, cada recompilação recarrega este arquivo: sem reaproveitar, cada uma abria mais um pool.
const store = globalThis as typeof globalThis & { atlasDbPool?: Pool };
const pool = store.atlasDbPool ?? createPool();
if (process.env.NODE_ENV !== "production") store.atlasDbPool = pool;

export const db = drizzle(pool, { schema });
