import { eq, inArray, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgUser, pgWalletEntry } from "@/lib/db/schema";
import simpayApi, {
  type SimpayAffiliateReceipt,
} from "@/lib/server/apis/simpay";
import { round2 } from "@/lib/template-exclusivity/rules";

export interface WalletBalance {
  /** Disponível para saque na carteira SimIntPay inteira (todas as plataformas da pessoa). */
  available: number;
  /** Saques pendentes da carteira inteira. */
  pendingWithdrawals: number;
  /** Parte do saldo que veio do Atlas: é o que o Atlas deve à pessoa (telas de admin). */
  platformAvailable: number;
  platformPending: number;
  /** Comissões de afiliado creditadas ou em liberação na carteira Simpay. */
  commissions: number;
  /** Vendas de exclusividade repassadas à carteira Simpay (registro do Atlas). */
  sales: number;
  /** `false` quando a Simpay não respondeu ou a pessoa não tem CPF cadastrado. */
  reachable: boolean;
}

export type WalletCommission = SimpayAffiliateReceipt;

export interface WalletSnapshot extends WalletBalance {
  commissionRows: WalletCommission[];
}

/**
 * Carteira da pessoa: fica na Simpay, numa conta com o nome e o CPF dela. O
 * Atlas não guarda saldo — só lê e exibe (comissões de afiliado e vendas de
 * exclusividade são creditadas direto lá).
 *
 * Não confere sessão: quem chama garante que `userId` é do usuário logado.
 * Nunca lança: Simpay fora do ar devolve zeros com `reachable: false`.
 */
export async function getWalletSnapshot(
  userId: string
): Promise<WalletSnapshot> {
  const user = await db.query.pgUser.findFirst({
    columns: { billingDocument: true, email: true },
    where: eq(pgUser.id, userId),
  });
  return user ? readWalletBalance(userId, user, true) : emptySnapshot();
}

function emptySnapshot(): WalletSnapshot {
  return {
    available: 0,
    commissionRows: [],
    commissions: 0,
    pendingWithdrawals: 0,
    platformAvailable: 0,
    platformPending: 0,
    reachable: false,
    sales: 0,
  };
}

/** Documento de conta Simpay: CPF (11) ou CNPJ (14), só dígitos. */
function walletDocument(raw: string | null | undefined): string | null {
  const digits = raw?.replace(/\D/g, "") ?? "";
  return digits.length === 11 || digits.length === 14 ? digits : null;
}

/**
 * Lê a carteira na Simpay. `details` traz também a lista de recibos de
 * comissão e o total de vendas do Atlas; telas de lista usam só os totais
 * (evita baixar até 100 recibos e a consulta em `pgWalletEntry` por pessoa).
 */
async function readWalletBalance(
  userId: string,
  user: { billingDocument: string | null; email: string },
  details: boolean
): Promise<WalletSnapshot> {
  const cpf = walletDocument(user.billingDocument);
  if (!cpf) return emptySnapshot();

  try {
    const owner = { cpf, email: user.email };
    const [summary, receipts, sales] = await Promise.all([
      simpayApi.getSummary(owner),
      simpayApi.getAffiliateReceipts(owner, 1, details ? 100 : 1),
      details
        ? db
            .select({ total: sum(pgWalletEntry.amountBrl) })
            .from(pgWalletEntry)
            .where(eq(pgWalletEntry.userId, userId))
            .then(([salesRow]) => Number(salesRow?.total ?? 0))
        : Promise.resolve(0),
    ]);

    return {
      available: round2(summary.availableBalance),
      commissionRows: details ? receipts.items : [],
      commissions: round2(receipts.summary.credited + receipts.summary.locked),
      pendingWithdrawals: round2(summary.pendingWithdraws),
      platformAvailable: round2(summary.atlas?.available ?? 0),
      platformPending: round2(summary.atlas?.pendingWithdraws ?? 0),
      reachable: true,
      sales: round2(sales),
    };
  } catch (err) {
    console.error(`[WALLET] Simpay indisponível para ${userId}:`, err);
    return emptySnapshot();
  }
}

/**
 * Carteiras de várias pessoas de uma vez (telas de admin), com poucas chamadas
 * simultâneas à Simpay. Quem não tem documento ou não responde fica zerado.
 * Devolve só os totais: sem recibos e sem consulta de vendas.
 */
export async function getWalletSnapshots(
  userIds: string[]
): Promise<Map<string, Omit<WalletBalance, "sales">>> {
  const result = new Map<string, Omit<WalletBalance, "sales">>();
  if (userIds.length === 0) return result;
  const users = await db.query.pgUser.findMany({
    columns: { billingDocument: true, email: true, id: true },
    where: inArray(pgUser.id, userIds),
  });
  // Quem não tem documento Simpay nem entra na fila: seria uma chamada perdida.
  const queue = users.filter(user => walletDocument(user.billingDocument));
  const worker = async () => {
    for (let user = queue.shift(); user; user = queue.shift()) {
      const {
        commissionRows: _rows,
        sales: _sales,
        ...balance
      } = await readWalletBalance(user.id, user, false);
      result.set(user.id, balance);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return result;
}

export async function getWalletBalance(userId: string): Promise<WalletBalance> {
  const { commissionRows: _rows, ...balance } = await getWalletSnapshot(userId);
  return balance;
}
