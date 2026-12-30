import { Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { hasAreaAccess, requireAreaPage } from "@/lib/permissions/access";
import { loadFinanceData } from "@/lib/server/pricing/comparison";
import { FinanceView } from "./FinanceView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Financeiro — Atlas Hosting" };

export default async function FinanceiroPage() {
  const admin = await requireAreaPage("admin_finance", "view");
  const [data, canEdit, canSeeBalances] = await Promise.all([
    loadFinanceData(),
    hasAreaAccess(admin, "admin_finance", "edit"),
    hasAreaAccess(admin, "admin_suppliers", "view"),
  ]);

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 space-y-8 p-4 md:p-8">
      <div className="space-y-1">
        <h1 className="font-bold text-3xl">Financeiro</h1>
        <p className="text-muted-foreground">
          Quanto você ganha em cada produto. Abra uma categoria para ver os
          preços{canEdit ? " e mudar a margem" : ""}.
        </p>
      </div>
      {canSeeBalances && (
        <Button asChild>
          <Link href="/admin/suppliers">
            <Wallet className="mr-2 h-4 w-4" /> Ver saldos
          </Link>
        </Button>
      )}
      <FinanceView canEdit={canEdit} data={data} />
    </div>
  );
}
