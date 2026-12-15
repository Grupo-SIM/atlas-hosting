import { writeFileSync } from "node:fs";
import "./load-env.mjs";
import pg from "pg";

/**
 * Exporta o saldo que cada pessoa tem hoje na carteira antiga do Atlas
 * (comissões de afiliado + vendas de exclusividade − saques pendentes/aprovados)
 * para o JSON que o script de migração da SimIntPay consome.
 *
 * SOMENTE LEITURA (um SELECT). Não escreve no banco.
 *
 * Uso: node scripts/export-affiliate-balances.mjs [saida.json]
 * Pessoas sem CPF válido (11 dígitos) ficam em `skipped` e precisam preencher o
 * CPF no faturamento antes de migrar.
 */
const out = process.argv[2] ?? "affiliate-balances.json";
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL não encontrada no .env");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  const { rows } = await client.query(`
    select u.id, u.name, u.email, u.billing_document as document,
      round((
        coalesce((select sum(commission_amount) from affiliate_commissions c
                  where c.affiliate_user_id = u.id and c.status <> 'cancelled'), 0)
        + coalesce((select sum(amount_brl) from wallet_entries e where e.user_id = u.id), 0)
        - coalesce((select sum(amount) from withdraw_requests w
                    where w.user_id = u.id and w.status in ('pending', 'approved')), 0)
      )::numeric, 2) as amount
    from users u
    where exists (select 1 from affiliate_commissions c where c.affiliate_user_id = u.id)
       or exists (select 1 from wallet_entries e where e.user_id = u.id)
  `);

  const items = [];
  const skipped = [];
  for (const row of rows) {
    const amount = Number(row.amount);
    if (amount <= 0) continue;
    const cpf = String(row.document ?? "").replace(/\D/g, "");
    if (cpf.length !== 11) {
      skipped.push({ amount, email: row.email, id: row.id, reason: "sem CPF" });
      continue;
    }
    items.push({ amount, cpf, email: row.email, name: row.name });
  }

  writeFileSync(out, JSON.stringify(items, null, 2));
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  console.log(
    `${items.length} saldo(s), total R$ ${total.toFixed(2)} → ${out}`
  );
  if (skipped.length) {
    console.warn(`${skipped.length} pessoa(s) sem CPF, fora do arquivo:`);
    console.table(skipped);
  }
} finally {
  await client.end();
}
