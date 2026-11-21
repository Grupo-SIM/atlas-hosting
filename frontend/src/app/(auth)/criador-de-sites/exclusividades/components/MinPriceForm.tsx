"use client";

import { Loader } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/MoneyInput";
import { Label } from "@/components/ui/label";
import { formatBrl, sellerNet } from "@/lib/template-exclusivity/rules";
import { updateMinAskingPrice } from "../actions";

/**
 * Faixa do rodapé do cartão: o dono escolhe o menor valor que aceita em
 * propostas e vê, enquanto digita, quanto recebe na carteira depois da taxa do
 * Atlas. O comprador nunca vê essa conta.
 */
export function MinPriceForm({
  current,
  exclusivityId,
  feePercent,
  floor,
}: {
  current: number | null;
  exclusivityId: string;
  feePercent: number;
  floor: number;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(current ?? floor);
  const [busy, setBusy] = useState(false);
  const tooLow = amount < floor;
  const same = amount === current;
  const fee = String(feePercent).replace(".", ",");
  const inputId = `min-${exclusivityId}`;

  return (
    <div className="flex flex-wrap items-center gap-3 border-[color:var(--sbx-line-soft)] border-t bg-[color:var(--sbx-bg-alt)] px-5 py-3">
      <div className="flex min-w-[200px] flex-1 flex-col gap-0.5">
        <Label className="font-medium text-[13px]" htmlFor={inputId}>
          Valor mínimo de venda
        </Label>
        <span
          className={`text-[12px] leading-[1.4] ${
            tooLow
              ? "text-[color:var(--sbx-err-fg)]"
              : "text-[color:var(--sbx-mute)]"
          }`}
        >
          {tooLow
            ? `Não pode ser menor que ${formatBrl(floor)}.`
            : `Vendendo por ${formatBrl(amount)}, você recebe ${formatBrl(sellerNet(amount, feePercent))} (taxa do Atlas de ${fee}%). Propostas abaixo disso são bloqueadas.`}
        </span>
      </div>
      <div className="w-[150px]">
        <MoneyInput
          className="h-9 border-[color:var(--sbx-line-strong)] bg-[color:var(--sbx-card)] text-sm"
          id={inputId}
          onChange={setAmount}
          value={amount}
        />
      </div>
      <button
        className="flex h-9 items-center rounded-lg bg-[color:var(--sbx-ink)] px-3.5 font-medium text-[13px] text-[color:var(--sbx-on-ink)] disabled:opacity-40"
        disabled={busy || tooLow || same}
        onClick={async () => {
          setBusy(true);
          const result = await updateMinAskingPrice(exclusivityId, amount);
          setBusy(false);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success("Valor mínimo atualizado.");
          router.refresh();
        }}
        type="button"
      >
        {busy && <Loader className="mr-2 size-4 animate-spin" />}
        {same ? "Salvo" : "Salvar"}
      </button>
    </div>
  );
}
