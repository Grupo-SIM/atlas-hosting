import "server-only";
import {
  EMAIL_PRO_PLANS,
  mailboxCostUsdPerMonth,
  parseProfitFee,
} from "@/lib/email-pro/rules";
import type {
  CategoryComparison,
  ComparisonRow,
  FinanceData,
} from "@/lib/pricing/comparison";
import { liveTermCosts } from "@/lib/pricing/live-costs";
import { resolveMargin } from "@/lib/pricing/margins";
import currencyConversion from "@/lib/server/apis/currency";
import { namecheapApi } from "@/lib/server/apis/namecheap";
import { getDomainBaseRules } from "@/lib/server/domains/pricing";
import {
  getStorageVpsMonthlyEuro,
  STORAGE_VPS_PLANS,
} from "@/lib/storage-vps-catalog";
import { getVdsMonthlyEuro, VDS_PLANS } from "@/lib/vds-catalog";
import {
  CLOUD_VPS_PLANS,
  getCloudVpsMonthlyEuro,
  getCloudVpsWindowsMonthlyEuro,
  WINDOWS_SERVER_EUR,
} from "@/lib/vps-catalog";
import { contaboLiveStatus } from "./contabo-live";
import { loadMargins } from "./margins";
import { ensurePurelymailRates } from "./purelymail-live";

const eur = (value: number) =>
  `€ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const usd = (value: number) =>
  `US$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

async function rate(from: "eur" | "usd", fallback: number) {
  try {
    return await currencyConversion.convert({ amount: 1, from, to: "brl" });
  } catch {
    return fallback;
  }
}

/** Comparativo custo do fornecedor × preço do Atlas de todas as categorias, e as margens configuradas. */
export async function loadFinanceData(): Promise<FinanceData> {
  const [margins, eurToBrl, usdToBrl, contaboStatus, tldPrices, purelymail] =
    await Promise.all([
      loadMargins(),
      rate("eur", 5.86),
      rate("usd", 5.4),
      // Também aplica o overlay: os catálogos abaixo passam a devolver os preços atuais da Contabo.
      contaboLiveStatus(),
      namecheapApi.getLiveTldPrices().catch(() => new Map()),
      ensurePurelymailRates(),
    ]);
  const marginOf = (supplier: string, category: string) =>
    resolveMargin(margins, supplier, category);

  // VPS/VDS/Storage: o catálogo já traz o preço do Atlas com a margem de antes (custo × 2); a configurada o reescala.
  const scaleFor = (supplier: string, category: string) => {
    const configured = marginOf(supplier, category);
    return configured === null ? 1 : (1 + configured / 100) / 2;
  };
  const vpsRow = (
    id: string,
    name: string,
    costEur: number,
    atlasEur: number,
    scale: number,
    live: boolean
  ): ComparisonRow => ({
    atlasBrl: atlasEur * scale * eurToBrl,
    costBrl: costEur * eurToBrl,
    costLabel: eur(costEur),
    fixedBrl: 0,
    id,
    name,
    source: live ? "live" : "fallback",
  });

  const vpsScale = scaleFor("contabo", "vps");
  const vdsScale = scaleFor("contabo", "vds");
  const storageScale = scaleFor("contabo", "storage-vps");

  const vps: CategoryComparison = {
    baseMarginPercent: 100,
    key: "vps",
    label: "Cloud VPS (Linux e Windows)",
    period:
      "por mês, contrato de 24 meses, sem backup (Windows soma a licença)",
    rows: [
      ...CLOUD_VPS_PLANS.map(p => {
        const live = liveTermCosts("vps", p.id);
        return vpsRow(
          `vps-${p.id}`,
          p.name,
          live?.m24 ?? p.contaboMonthlyEuro,
          getCloudVpsMonthlyEuro(p.id, false, 24) ?? 0,
          vpsScale,
          Boolean(live)
        );
      }),
      ...CLOUD_VPS_PLANS.map(p => {
        const live = liveTermCosts("vps", p.id);
        return vpsRow(
          `vps-windows-${p.id}`,
          `${p.name} Windows`,
          (live?.m24 ?? p.contaboMonthlyEuro) + (WINDOWS_SERVER_EUR[p.id] ?? 0),
          getCloudVpsWindowsMonthlyEuro(p.id, 24) ?? 0,
          vpsScale,
          Boolean(live)
        );
      }),
    ],
    supplier: "contabo",
  };

  const vds: CategoryComparison = {
    baseMarginPercent: 100,
    key: "vds",
    label: "Cloud VDS",
    period: "por mês, contrato de 24 meses, sem backup",
    rows: VDS_PLANS.map(p => {
      const live = liveTermCosts("vds", p.id);
      return vpsRow(
        `vds-${p.id}`,
        p.name,
        live?.m24 ?? p.contaboMonthlyEuro,
        getVdsMonthlyEuro(p.id, false, 24) ?? 0,
        vdsScale,
        Boolean(live)
      );
    }),
    supplier: "contabo",
  };

  const storage: CategoryComparison = {
    baseMarginPercent: 100,
    key: "storage-vps",
    label: "Storage VPS",
    period: "por mês, contrato de 24 meses",
    rows: STORAGE_VPS_PLANS.map(p => {
      const live = liveTermCosts("storage-vps", p.id);
      return vpsRow(
        `storage-${p.id}`,
        p.name,
        live?.m24 ?? p.contaboMonthlyEuro,
        getStorageVpsMonthlyEuro(p.id, 24) ?? 0,
        storageScale,
        Boolean(live)
      );
    }),
    supplier: "contabo",
  };

  // Domínios: o preço do Atlas é custo × (1 + margem) + taxa fixa por ano (mesma conta de `quoteDomainList`).
  const domainOverride = marginOf("namecheap", "domains");
  const baseDomain = await getDomainBaseRules();
  const baseDomainPercent = baseDomain.marginPercent;
  const domainPercent = domainOverride ?? baseDomainPercent;
  const fixed = baseDomain.fixedFeePerYear;
  const domains: CategoryComparison = {
    baseMarginPercent: baseDomainPercent,
    key: "domains",
    label: "Domínios",
    period: "registro de 1 ano (taxa fixa por ano somada ao preço)",
    rows: [...tldPrices.entries()]
      .filter(([, p]) => p.register > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([tld, p]) => {
        const costBrl = p.register * usdToBrl;
        return {
          atlasBrl: costBrl * (1 + domainPercent / 100) + fixed,
          costBrl,
          costLabel: usd(p.register),
          fixedBrl: fixed,
          id: `domain-${tld}`,
          name: `.${tld}`,
          source: "live" as const,
        };
      }),
    supplier: "namecheap",
  };

  // E-mail profissional: sem markup definido (nem aqui, nem no env) o produto não é vendido.
  const emailOverride = marginOf("purelymail", "email-pro");
  const baseEmailMultiplier = parseProfitFee(process.env.PURELYMAIL_PROFIT_FEE);
  const emailMultiplier =
    emailOverride === null ? baseEmailMultiplier : 1 + emailOverride / 100;
  const email: CategoryComparison = {
    baseMarginPercent: baseEmailMultiplier
      ? (baseEmailMultiplier - 1) * 100
      : null,
    key: "email-pro",
    label: "E-mail profissional",
    period: "por caixa, por mês, contrato de 1 mês",
    rows: EMAIL_PRO_PLANS.map(plan => {
      const costUsd = mailboxCostUsdPerMonth(plan);
      const costBrl = costUsd * usdToBrl;
      return {
        atlasBrl: emailMultiplier ? costBrl * emailMultiplier : null,
        costBrl,
        costLabel: usd(costUsd),
        fixedBrl: 0,
        id: `email-${plan.id}`,
        name: `${plan.label} (${plan.storageGb} GB)`,
        source: purelymail.rates ? ("live" as const) : ("fallback" as const),
      };
    }),
    supplier: "purelymail",
  };

  return {
    categories: [vps, vds, storage, domains, email],
    eurToBrl,
    margins,
    sources: {
      contabo: {
        fetchedAt: contaboStatus.fetchedAt?.toISOString() ?? null,
        live: contaboStatus.plansLive,
        total: contaboStatus.plansTotal,
      },
      namecheap: {
        fetchedAt: tldPrices.size > 0 ? new Date().toISOString() : null,
        live: tldPrices.size,
        total: tldPrices.size,
      },
      purelymail: {
        fetchedAt: purelymail.fetchedAt?.toISOString() ?? null,
        live: purelymail.rates ? 1 : 0,
        total: 1,
      },
    },
    usdToBrl,
  };
}
