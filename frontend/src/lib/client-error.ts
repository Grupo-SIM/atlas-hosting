/**
 * Erros do navegador que derrubam uma tela (ou uma parte dela) chegam ao log do servidor, para sabermos o que
 * aconteceu na máquina do cliente — sem isso, o erro só existe no console de quem viu.
 */
export function reportClientError(error: unknown, where: string) {
  if (typeof window === "undefined") return;
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    const body = JSON.stringify({
      digest: (err as Error & { digest?: string }).digest,
      message: err.message,
      name: err.name,
      stack: err.stack,
      url: window.location.href,
      where,
    });
    const sent = navigator.sendBeacon?.(
      "/api/client-error",
      new Blob([body], { type: "application/json" })
    );
    if (!sent)
      void fetch("/api/client-error", {
        body,
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        method: "POST",
      }).catch(() => undefined);
  } catch {
    // Reportar nunca pode virar um segundo erro.
  }
}

/** Arquivos do build anterior que sumiram com um deploy: a aba aberta antes dele precisa recarregar. */
export function isStaleBuildError(error: unknown) {
  const text =
    error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed|Failed to find Server Action/i.test(
    text
  );
}
