"use client";

import { CreditCard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  cancelHostingSubscription,
  payHostingSubscription,
  resumeHostingSubscription,
} from "./hosting-actions";

interface Props {
  /** Cancelada, valendo até o fim do mês pago. */
  ending: boolean;
  endsOn: string;
  id: string;
  siteName: string;
  status: "active" | "cancelled" | "past_due" | "suspended";
}

export function HostingCell({ ending, endsOn, id, siteName, status }: Props) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  if (status === "cancelled")
    return <span className="text-muted-foreground text-sm">—</span>;

  const pay = () =>
    startTransition(async () => {
      const result = await payHostingSubscription(id);
      if (result.ok) router.push(result.checkoutUrl);
      else toast.error(result.error);
    });

  const change = (
    action: (
      id: string
    ) => Promise<{ ok: true } | { error: string; ok: false }>,
    done: string
  ) =>
    startTransition(async () => {
      const result = await action(id);
      if (result.ok) toast.success(done);
      else toast.error(result.error);
    });

  if (ending)
    return (
      <Button
        disabled={pending}
        onClick={() =>
          change(resumeHostingSubscription, "A assinatura volta a renovar.")
        }
        size="sm"
        variant="outline"
      >
        Manter assinatura
      </Button>
    );

  return (
    <div className="flex justify-end gap-2">
      {status === "active" ? null : (
        <Button className="gap-1" disabled={pending} onClick={pay} size="sm">
          <CreditCard className="h-3.5 w-3.5" />
          Pagar agora
        </Button>
      )}
      <Button
        disabled={pending}
        onClick={() => setConfirming(true)}
        size="sm"
        variant="outline"
      >
        Cancelar
      </Button>
      <AlertDialog onOpenChange={setConfirming} open={confirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Cancelar a hospedagem de {siteName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {status === "active"
                ? `O site fica no ar até ${endsOn} e não há novas cobranças. O conteúdo continua salvo no editor.`
                : "O site sai do ar agora e a fatura em aberto é cancelada. O conteúdo continua salvo no editor."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                change(cancelHostingSubscription, "Assinatura cancelada.")
              }
            >
              Cancelar assinatura
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
