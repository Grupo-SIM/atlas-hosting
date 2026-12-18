import type { Metadata } from "next";
import { hasAreaAccess, requireAreaPage } from "@/lib/permissions/access";
import { loadFinanceData } from "@/lib/server/pricing/comparison";
import { FinanceView } from "./FinanceView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Financeiro — Atlas Hosting" };

export default async function FinanceiroPage() {
  const admin = await requireAreaPage("admin_finance", "view");
  const [data, canEdit] = await Promise.all([
    loadFinanceData(),
    hasAreaAccess(admin, "admin_finance", "edit"),
  ]);

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8">
      <div>
        <h1 className="font-bold text-3xl">Financeiro</h1>
        <p className="text-muted-foreground">
          Fornecedores, o custo de cada produto e o preço cobrado pelo Atlas. A
          margem é um percentual sobre o custo e vale para a cobrança real:
          preço = custo × (1 + margem).
        </p>
      </div>
      <FinanceView canEdit={canEdit} data={data} />
    </div>
  );
}
