import "server-only";
import { parseTermPrices } from "@/lib/pricing/contabo-parse";
import {
  applyLiveCosts,
  currentLiveCosts,
  type LiveCategory,
  type LiveContaboCosts,
} from "@/lib/pricing/live-costs";
import { STORAGE_VPS_PLANS } from "@/lib/storage-vps-catalog";
import { VDS_PLANS } from "@/lib/vds-catalog";
import { CLOUD_VPS_PLANS } from "@/lib/vps-catalog";

/**
 * Custo atual da Contabo, lido da página de cada plano em contabo.com (a Contabo não tem API de preços). Cache de
 * 6 horas em memória; vencido, o valor antigo continua valendo enquanto outra leitura roda em segundo plano. Plano que
 * a Contabo não devolve ou que mudou de formato cai no valor fixo do catálogo, plano a plano.
 */
const TTL_MS = 6 * 60 * 60 * 1000;
const FIRST_LOAD_TIMEOUT_MS = 25_000;

const PLAN_PAGES: { category: LiveCategory; id: string; url: string }[] = [
  ...CLOUD_VPS_PLANS.map(p => ({
    category: "vps" as const,
    id: p.id,
    url: `https://contabo.com/en/vps/cloud-vps-core-${p.id}`,
  })),
  ...VDS_PLANS.map(p => ({
    category: "vds" as const,
    id: p.id,
    url: `https://contabo.com/en/vds/vds-${p.id}`,
  })),
  ...STORAGE_VPS_PLANS.map(p => ({
    category: "storage-vps" as const,
    id: p.id,
    url: `https://contabo.com/en/storage-vps/storage-vps-${p.id}`,
  })),
];

export interface ContaboLiveStatus {
  fetchedAt: Date | null;
  plansLive: number;
  plansTotal: number;
}

let cached: { at: number; costs: LiveContaboCosts; live: number } | null = null;
let inflight: Promise<void> | null = null;

async function fetchPlan(url: string) {
  try {
    const res = await fetch(url, {
      headers: {
        "Accept-Language": "en",
        "User-Agent": "AtlasHosting/1.0 (price sync)",
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    return parseTermPrices(await res.text());
  } catch {
    return null;
  }
}

function refresh(): Promise<void> {
  inflight ??= (async () => {
    const costs: LiveContaboCosts = { "storage-vps": {}, vds: {}, vps: {} };
    let live = 0;
    const results = await Promise.all(
      PLAN_PAGES.map(async p => ({ p, terms: await fetchPlan(p.url) }))
    );
    for (const { p, terms } of results) {
      if (!terms) continue;
      costs[p.category][p.id] = terms;
      live++;
    }
    if (live === 0) {
      console.warn(
        "[contabo-live] nenhum preço lido; mantendo o anterior ou o catálogo."
      );
      return;
    }
    // Plano que falhou agora mantém o último valor bom, se houver.
    for (const category of Object.keys(costs) as LiveCategory[]) {
      for (const [id, terms] of Object.entries(cached?.costs[category] ?? {})) {
        costs[category][id] ??= terms;
      }
    }
    cached = { at: Date.now(), costs, live };
  })()
    .catch(error =>
      console.error("[contabo-live] falha ao ler a Contabo", error)
    )
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/**
 * Garante o overlay de custos da Contabo no processo (catálogos passam a usar os preços do site) e o devolve.
 * Nunca lança: sem dados vivos, devolve `null` e vale o catálogo fixo.
 */
export async function ensureLiveCosts(): Promise<LiveContaboCosts | null> {
  if (!cached) {
    await Promise.race([
      refresh(),
      new Promise<void>(resolve => setTimeout(resolve, FIRST_LOAD_TIMEOUT_MS)),
    ]);
  } else if (Date.now() - cached.at > TTL_MS) {
    void refresh();
  }
  applyLiveCosts(cached?.costs ?? currentLiveCosts());
  return cached?.costs ?? null;
}

export async function contaboLiveStatus(): Promise<ContaboLiveStatus> {
  await ensureLiveCosts();
  return {
    fetchedAt: cached ? new Date(cached.at) : null,
    plansLive: cached?.live ?? 0,
    plansTotal: PLAN_PAGES.length,
  };
}
