"use client";

import { AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { isStaleBuildError, reportClientError } from "@/lib/client-error";

const RELOAD_KEY = "atlas:stale-reload";

/**
 * Aba aberta antes de uma atualização do sistema: recarrega uma vez sozinha (no máximo a cada 30s, para nunca
 * entrar em ciclo). Devolve `true` quando vai recarregar.
 */
export function reloadIfStale(error: unknown) {
  if (!isStaleBuildError(error)) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** Erro numa página: aparece no lugar dela (o menu continua), vai para o log e dá para tentar de novo. */
export function RouteError({
  error,
  reset,
  where,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  where: string;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    if (reloadIfStale(error)) return;
    reportClientError(error, where);
  }, [error, where]);

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
        </div>
        <h2 className="mb-2 font-semibold text-lg">
          Não foi possível carregar esta página
        </h2>
        <p className="mb-6 text-muted-foreground text-sm">
          Pode ter sido uma instabilidade momentânea. Tente de novo; se
          continuar, recarregue a página.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={retry}>Tentar novamente</Button>
          <Button onClick={() => window.location.reload()} variant="outline">
            Recarregar página
          </Button>
        </div>
        {error.digest && (
          <p className="mt-4 text-muted-foreground text-xs">
            Código: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
