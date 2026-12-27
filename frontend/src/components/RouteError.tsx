"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { AtlasSymbol } from "@/components/ui/atlas-loader";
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
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-6 p-6 text-center"
      role="alert"
    >
      <AtlasSymbol className="w-24" />
      <p className="text-muted-foreground text-sm">
        Pode ter sido uma instabilidade momentânea. Tente de novo.
      </p>
      <Button onClick={retry}>Tentar novamente</Button>
    </div>
  );
}
