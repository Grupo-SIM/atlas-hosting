"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Accordion } from "@/components/ui/accordion";
import type { FinanceData } from "@/lib/pricing/comparison";
import { ALL_CATEGORIES, SUPPLIERS } from "@/lib/pricing/margins";
import { saveMarginAction } from "./actions";
import { CategoryItem } from "./CategoryItem";
import { brl, marginInForce, supplierMargin } from "./format";
import { SupplierMarginDialog } from "./SupplierMarginDialog";

export function FinanceView({
  canEdit,
  data,
}: {
  canEdit: boolean;
  data: FinanceData;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  /** Margens digitadas e ainda não salvas, por categoria. Ficam aqui para sobreviver ao fechar da linha. */
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const setDraft = (category: string, value: string | null) =>
    setDrafts(({ [category]: _, ...rest }) =>
      value === null ? rest : { ...rest, [category]: value }
    );

  /** Salva cada alvo em sequência (valor vazio remove a margem) e recarrega os preços. */
  const save = (
    supplier: string,
    targets: string[],
    value: string,
    onSaved: () => void
  ) =>
    startTransition(async () => {
      for (const category of targets) {
        const result = await saveMarginAction(supplier, category, value);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      }
      toast.success(
        value === "" ? "Margem removida." : "Margem salva. Os preços já valem."
      );
      startTransition(() => {
        router.refresh();
        onSaved();
      });
    });

  return (
    <div className="space-y-8">
      {!canEdit && (
        <p className="rounded-md border bg-card px-4 py-3 text-sm">
          Seu acesso é só de consulta. Para mudar margens, peça permissão de
          edição no Financeiro.
        </p>
      )}

      {SUPPLIERS.map(supplier => {
        const categories = data.categories
          .filter(c => c.supplier === supplier.key)
          .map(category => ({
            category,
            margin: marginInForce(
              data.margins,
              supplier.key,
              category.key,
              category.baseMarginPercent
            ),
          }));
        const general = supplierMargin(data.margins, supplier.key);
        const single = categories.length === 1;

        return (
          <section className="space-y-3" key={supplier.key}>
            <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-lg">{supplier.label}</h2>
              {canEdit && !single && (
                <SupplierMarginDialog
                  categories={categories}
                  general={general}
                  onSave={(value, onSaved) =>
                    save(supplier.key, [ALL_CATEGORIES], value, onSaved)
                  }
                  pending={pending}
                  supplierLabel={supplier.label}
                />
              )}
            </div>
            <Accordion
              className="overflow-hidden rounded-lg border bg-card"
              collapsible
              type="single"
            >
              {categories.map(({ category, margin }) => (
                <CategoryItem
                  canEdit={canEdit}
                  category={category}
                  draft={drafts[category.key]}
                  fallback={
                    single
                      ? category.baseMarginPercent
                      : (general ?? category.baseMarginPercent)
                  }
                  key={category.key}
                  margin={margin}
                  onDraft={value => setDraft(category.key, value)}
                  onRestore={() =>
                    // Fornecedor de uma categoria só não mostra a margem geral: restaurar limpa as duas.
                    save(
                      supplier.key,
                      single && general !== null
                        ? [ALL_CATEGORIES, category.key]
                        : [category.key],
                      "",
                      () => setDraft(category.key, null)
                    )
                  }
                  onSave={value =>
                    save(supplier.key, [category.key], value, () =>
                      setDraft(category.key, null)
                    )
                  }
                  pending={pending}
                  restorable={
                    margin.source === "category" ||
                    (single && margin.source === "supplier")
                  }
                  supplierLabel={supplier.label}
                />
              ))}
            </Accordion>
          </section>
        );
      })}

      <p className="text-muted-foreground text-sm">
        Câmbio de hoje: € 1 = {brl(data.eurToBrl)} e US$ 1 ={" "}
        {brl(data.usdToBrl)}. O lucro é o preço menos o custo no fornecedor, sem
        descontar impostos e taxas de pagamento.{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/admin/suppliers"
        >
          Ver saldo nos fornecedores
        </Link>
      </p>
    </div>
  );
}
