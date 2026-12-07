/**
 * Quanto a publicação costuma levar, para a porcentagem do "Publicando…" do Novo post. O servidor não manda o
 * andamento: a barra anda pelo tempo, calibrada com as últimas publicações daquele site neste navegador (o tempo
 * cresce com o número de posts e páginas).
 */

/** Publicar no ar, a partir do "Criar post": o editor salva e publica o site. */
export interface PostPublish {
  /** Tempo esperado da publicação (ms), pelas últimas deste site. */
  expectedMs: number;
  /** Alterações pendentes que não são de posts (layout, blocos…): com elas, publicar só pelo botão. */
  others: number;
  run: () => Promise<{ ok: true } | { error: string; ok: false }>;
}

/** Sem histórico: as publicações de um portal com ~250 posts levam de 15 a 18 s. */
export const DEFAULT_PUBLISH_MS = 18_000;

const key = (domain: string) => `sbe-publish-ms:${domain}`;

export function expectedPublishTime(domain: string | null | undefined): number {
  if (!domain) return DEFAULT_PUBLISH_MS;
  try {
    const ms = Number(localStorage.getItem(key(domain)));
    return ms >= 2000 && ms <= 300_000 ? ms : DEFAULT_PUBLISH_MS;
  } catch {
    return DEFAULT_PUBLISH_MS;
  }
}

/** Guarda a média das últimas (a mais recente pesa mais). */
export function rememberPublishTime(
  domain: string | null | undefined,
  ms: number
): void {
  if (!domain || !(ms > 0)) return;
  try {
    const before = Number(localStorage.getItem(key(domain)));
    const next = before > 0 ? before * 0.6 + ms * 0.4 : ms;
    localStorage.setItem(key(domain), String(Math.round(next)));
  } catch {
    // Sem armazenamento (navegação privada): fica o padrão.
  }
}

/**
 * Porcentagem pelo tempo: sobe rápido no começo e vai desacelerando, ~86% no tempo esperado e nunca passa de 95%
 * (os 100% só quando o servidor responde).
 */
export function publishProgress(elapsedMs: number, expectedMs: number): number {
  if (!(elapsedMs > 0)) return 0;
  const p = 95 * (1 - Math.exp((-2.3 * elapsedMs) / Math.max(expectedMs, 1)));
  return Math.min(95, Math.max(1, Math.floor(p)));
}

/** O que está acontecendo, pela porcentagem. */
export function publishStage(progress: number): string {
  if (progress < 12) return "Salvando a matéria…";
  if (progress < 70) return "Gerando as páginas do site…";
  return "Enviando para o site…";
}
