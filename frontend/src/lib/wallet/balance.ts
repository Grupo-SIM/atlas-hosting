import { eq, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgUser, pgWalletEntry } from "@/lib/db/schema";
import simpayApi, {
  type SimpayAffiliateReceipt,
} from "@/lib/server/apis/simpay";
import { round2 } from "@/lib/template-exclusivity/rules";

export interface WalletBalance {
  available: number;
  pendingWithdrawals: number;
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
  const empty: WalletSnapshot = {
    available: 0,
    commissionRows: [],
    commissions: 0,
    pendingWithdrawals: 0,
    reachable: false,
    sales: 0,
  };

  const user = await db.query.pgUser.findFirst({
    columns: { billingDocument: true, email: true },
    where: eq(pgUser.id, userId),
  });
  const cpf = user?.billingDocument?.replace(/\D/g, "") ?? "";
  if (!user || cpf.length !== 11) return empty;

  try {
    const owner = { cpf, email: user.email };
    const [summary, receipts, [salesRow]] = await Promise.all([
      simpayApi.getSummary(owner),
      simpayApi.getAffiliateReceipts(owner),
      db
        .select({ total: sum(pgWalletEntry.amountBrl) })
        .from(pgWalletEntry)
        .where(eq(pgWalletEntry.userId, userId)),
    ]);

    return {
      available: round2(summary.availableBalance),
      commissionRows: receipts.items,
      commissions: round2(receipts.summary.credited + receipts.summary.locked),
      pendingWithdrawals: round2(summary.pendingWithdraws),
      reachable: true,
      sales: round2(Number(salesRow?.total ?? 0)),
    };
  } catch (err) {
    console.error(`[WALLET] Simpay indisponível para ${userId}:`, err);
    return empty;
  }
}

export async function getWalletBalance(userId: string): Promise<WalletBalance> {
  const { commissionRows: _rows, ...balance } = await getWalletSnapshot(userId);
  return balance;
}
