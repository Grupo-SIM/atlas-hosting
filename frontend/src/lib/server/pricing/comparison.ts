import "server-only";
import { db } from "@/lib/db";
import { pgDomainPricingCache } from "@/lib/db/schema";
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
import { resolveMargin } from "@/lib/pricing/margins";
import currencyConversion from "@/lib/server/apis/currency";
import { fixedFeePerYear } from "@/lib/server/domains/pricing";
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
import { loadMargins } from "./margins";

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
  const [margins, eurToBrl, usdToBrl, domainCache] = await Promise.all([
    loadMargins(),
    rate("eur", 5.86),
    rate("usd", 5.4),
    db.select().from(pgDomainPricingCache),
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
    scale: number
  ): ComparisonRow => ({
    atlasBrl: atlasEur * scale * eurToBrl,
    costBrl: costEur * eurToBrl,
    costLabel: eur(costEur),
    fixedBrl: 0,
    id,
    name,
  });

  const vpsScale = scaleFor("contabo", "vps");
  const vdsScale = scaleFor("contabo", "vds");
  const storageScale = scaleFor("contabo", "storage-vps");

  const vps: CategoryComparison = {
    baseMarginPercent: 100,
    key: "vps",
    label: "Cloud VPS (Linux e Windows)",
    period: "por mês, contrato de 24 meses, sem backup",
    rows: [
      ...CLOUD_VPS_PLANS.map(p =>
        vpsRow(
          `vps-${p.id}`,
          p.name,
          p.contaboMonthlyEuro,
          getCloudVpsMonthlyEuro(p.id, false, 24) ?? 0,
          vpsScale
        )
      ),
      ...CLOUD_VPS_PLANS.map(p =>
        vpsRow(
          `vps-windows-${p.id}`,
          `${p.name} Windows`,
          p.contaboMonthlyEuro + (WINDOWS_SERVER_EUR[p.id] ?? 0),
          getCloudVpsWindowsMonthlyEuro(p.id, 24) ?? 0,
          vpsScale
        )
      ),
    ],
    supplier: "contabo",
  };

  const vds: CategoryComparison = {
    baseMarginPercent: 100,
    key: "vds",
    label: "Cloud VDS",
    period: "por mês, contrato de 24 meses, sem backup",
    rows: VDS_PLANS.map(p =>
      vpsRow(
        `vds-${p.id}`,
        p.name,
        p.contaboMonthlyEuro,
        getVdsMonthlyEuro(p.id, false, 24) ?? 0,
        vdsScale
      )
    ),
    supplier: "contabo",
  };

  const storage: CategoryComparison = {
    baseMarginPercent: 100,
    key: "storage-vps",
    label: "Storage VPS",
    period: "por mês, contrato de 24 meses",
    rows: STORAGE_VPS_PLANS.map(p =>
      vpsRow(
        `storage-${p.id}`,
        p.name,
        p.contaboMonthlyEuro,
        getStorageVpsMonthlyEuro(p.id, 24) ?? 0,
        storageScale
      )
    ),
    supplier: "contabo",
  };

  // Domínios: o preço do Atlas é custo × (1 + margem) + taxa fixa por ano (mesma conta de `quoteDomainList`).
  const domainOverride = marginOf("namecheap", "domains");
  const legacyDomainPercent = Number.parseFloat(
    process.env.DOMAIN_PROFIT_FEE || process.env.NAMESILO_PROFIT_FEE || ""
  );
  const baseDomainPercent =
    process.env.DOMAIN_FEE_ENABLED === "false"
      ? 0
      : Number.isFinite(legacyDomainPercent)
        ? legacyDomainPercent > 0 && legacyDomainPercent < 1
          ? legacyDomainPercent * 100
          : legacyDomainPercent >= 1 && legacyDomainPercent < 5
            ? (legacyDomainPercent - 1) * 100
            : legacyDomainPercent
        : 30;
  const domainPercent = domainOverride ?? baseDomainPercent;
  const fixed = fixedFeePerYear();
  const domains: CategoryComparison = {
    baseMarginPercent: baseDomainPercent,
    key: "domains",
    label: "Domínios",
    period: "registro de 1 ano (taxa fixa por ano somada ao preço)",
    rows: domainCache
      .filter(d => (d.price ?? 0) > 0)
      .sort((a, b) => a.tld.localeCompare(b.tld))
      .map(d => {
        const costBrl = (d.price ?? 0) * usdToBrl;
        return {
          atlasBrl: costBrl * (1 + domainPercent / 100) + fixed,
          costBrl,
          costLabel: usd(d.price ?? 0),
          fixedBrl: fixed,
          id: `domain-${d.tld}`,
          name: `.${d.tld}`,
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
      };
    }),
    supplier: "purelymail",
  };

  return {
    categories: [vps, vds, storage, domains, email],
    eurToBrl,
    margins,
    usdToBrl,
  };
}
