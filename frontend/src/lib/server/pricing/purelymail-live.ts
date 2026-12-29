import "server-only";
import { applyPurelymailRates } from "@/lib/email-pro/rules";
import {
  type PurelymailLiveRates,
  parsePurelymailRates,
} from "@/lib/pricing/purelymail-parse";

/**
 * Tarifas atuais do Purelymail, lidas de purelymail.com/advancedpricing (a API deles não tem preços). Cache de
 * 12 horas; vencido, o valor antigo vale enquanto outra leitura roda. Sem dados vivos, valem as tarifas fixas de
 * `rules.ts`.
 */
const TTL_MS = 12 * 60 * 60 * 1000;
let cached: { at: number; rates: PurelymailLiveRates } | null = null;
let inflight: Promise<void> | null = null;

function refresh(): Promise<void> {
  inflight ??= (async () => {
    const res = await fetch("https://purelymail.com/advancedpricing", {
      headers: { "User-Agent": "AtlasHosting/1.0 (price sync)" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rates = parsePurelymailRates(await res.text());
    if (!rates) throw new Error("formato da página mudou");
    cached = { at: Date.now(), rates };
  })()
    .catch(error =>
      console.error("[purelymail-live] falha ao ler as tarifas", error)
    )
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export async function ensurePurelymailRates(): Promise<{
  fetchedAt: Date | null;
  rates: PurelymailLiveRates | null;
}> {
  if (!cached) await refresh();
  else if (Date.now() - cached.at > TTL_MS) void refresh();
  applyPurelymailRates(cached?.rates ?? null);
  return {
    fetchedAt: cached ? new Date(cached.at) : null,
    rates: cached?.rates ?? null,
  };
}
