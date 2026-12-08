import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pgUser, pgWithdrawalRequests } from "@/lib/db/schema";
import { getWalletSnapshot } from "@/lib/wallet/balance";
import type { CommissionRow, WithdrawalRow } from "./components/AffiliateTabs";
import { AffiliateTabs } from "./components/AffiliateTabs";

export const metadata: Metadata = {
  description: "Gerencie suas indicações, comissões e solicite saques",
  title: "Afiliado - Atlas Hosting",
};

/** Estado da comissão na Simpay → rótulo do Atlas. */
const RECEIPT_STATUS: Record<string, string> = {
  AVAILABLE: "available",
  LOCKED: "pending",
  REVERSED: "cancelled",
};

export default async function AffiliatePage() {
  const user = await getUser();

  const baseUrl = process.env.NEXT_PUBLIC_URL || "https://atlashosting.com.br";
  const affiliateLink = `${baseUrl}/?ref=${user.affiliateCode}`;

  const minWithdrawal = Number(process.env.AFFILIATE_MIN_WITHDRAWAL) || 100;
  const fee = Number(process.env.AFFILIATE_WITHDRAWAL_FEE) || 2;

  // Comissões e saldo vêm da carteira Simpay da própria pessoa (nome e CPF dela).
  const wallet = await getWalletSnapshot(user.id);
  const { available, pendingWithdrawals } = wallet;
  const totalEarnedAllTime = wallet.commissions;

  const referredUsers = await db.query.pgUser.findMany({
    columns: { createdAt: true, email: true, id: true },
    orderBy: (t, { desc }) => [desc(t.createdAt)],
    where: eq(pgUser.referrerId, user.id),
  });

  const commissions: CommissionRow[] = wallet.commissionRows.map(c => ({
    commissionAmount: c.amount,
    createdAt: new Date(c.createdAt),
    description: c.description ?? (c.isRenewal ? "Renovação" : "Venda"),
    id: c.transactionId,
    status: RECEIPT_STATUS[c.state] ?? "pending",
  }));

  const rawWithdrawals = await db.query.pgWithdrawalRequests.findMany({
    orderBy: (t, { desc }) => [desc(t.createdAt)],
    where: eq(pgWithdrawalRequests.userId, user.id),
  });
  const withdrawals: WithdrawalRow[] = rawWithdrawals.map(w => ({
    amount: w.amount,
    createdAt: w.createdAt,
    fee: w.fee,
    id: w.id,
    rejectionReason: w.rejectionReason ?? null,
    simpayWithdrawalId: w.simpayWithdrawalId ?? null,
    status: w.status,
  }));

  return (
    <div className="space-y-6 p-6 pb-20">
      <div>
        <h1 className="font-bold text-2xl tracking-tight md:text-3xl">
          Programa de Afiliados
        </h1>
        <p className="mt-1 text-muted-foreground">
          Gerencie suas indicações, comissões e saques
        </p>
      </div>

      <AffiliateTabs
        affiliateLink={affiliateLink}
        availableBalance={available}
        commissions={commissions}
        fee={fee}
        minWithdrawal={minWithdrawal}
        pendingWithdrawals={pendingWithdrawals}
        referrals={referredUsers}
        totalEarnedAllTime={totalEarnedAllTime}
        withdrawals={withdrawals}
      />
    </div>
  );
}
