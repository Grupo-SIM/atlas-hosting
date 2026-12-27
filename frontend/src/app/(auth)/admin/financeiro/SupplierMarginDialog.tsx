"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CategoryComparison } from "@/lib/pricing/comparison";
import { MAX_MARGIN_PERCENT, parseMarginInput } from "@/lib/pricing/margins";
import { type MarginSource, marginText, pct, sameMargin } from "./format";

/** Margem geral do fornecedor: vale para as categorias sem margem própria. */
export function SupplierMarginDialog({
  categories,
  general,
  onSave,
  pending,
  supplierLabel,
}: {
  categories: {
    category: CategoryComparison;
    margin: { source: MarginSource; value: number | null };
  }[];
  general: number | null;
  onSave: (value: string, onSaved: () => void) => void;
  pending: boolean;
  supplierLabel: string;
}) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const typed = parseMarginInput(text);
  const invalid = text.trim() !== "" && typed === null;
  const canSave = typed !== null && !sameMargin(typed, general);
  const close = () => setOpen(false);

  return (
    <Dialog
      onOpenChange={value => {
        setOpen(value);
        if (value) setText(marginText(general));
      }}
      open={open}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {general === null
            ? "Definir margem geral"
            : `Margem geral: ${pct(general)}`}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="space-y-5"
          onSubmit={e => {
            e.preventDefault();
            if (canSave && !pending) onSave(text, close);
          }}
        >
          <DialogHeader>
            <DialogTitle>Margem geral da {supplierLabel}</DialogTitle>
            <DialogDescription>
              Vale para as categorias que não têm margem própria.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={inputId}>Margem sobre o custo</Label>
            <div className="relative w-32">
              <Input
                aria-invalid={invalid}
                autoComplete="off"
                className="pr-8 tabular-nums"
                disabled={pending}
                id={inputId}
                inputMode="decimal"
                onChange={e => setText(e.target.value)}
                value={text}
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
                %
              </span>
            </div>
            {invalid && (
              <p className="text-sm">
                Digite um número de 0 a {MAX_MARGIN_PERCENT}.
              </p>
            )}
          </div>
          <ul className="divide-y border-y text-sm">
            {categories.map(({ category, margin }) => (
              <li
                className="flex items-center justify-between gap-4 py-2.5"
                key={category.key}
              >
                <span>{category.label}</span>
                <span className="shrink-0 text-right tabular-nums">
                  {margin.source === "category" ? (
                    <span className="text-muted-foreground">
                      continua {pct(margin.value)} (própria)
                    </span>
                  ) : typed === null || sameMargin(typed, margin.value) ? (
                    pct(margin.value)
                  ) : (
                    `${pct(margin.value)} → ${pct(typed)}`
                  )}
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter className="gap-2">
            {general !== null && (
              <Button
                disabled={pending}
                onClick={() => onSave("", close)}
                type="button"
                variant="ghost"
              >
                Remover margem geral
              </Button>
            )}
            <Button disabled={pending || !canSave} type="submit">
              {pending ? "Salvando..." : "Salvar margem"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
