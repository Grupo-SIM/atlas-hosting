"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DISPLAY_CURRENCY_CHANGE_EVENT,
  readDisplayCurrency,
} from "@/lib/display-currency";
import {
  CLOUD_VPS_PLANS,
  getCloudVpsMonthlyEuro,
  getCloudVpsOldMonthlyEuro,
} from "@/lib/vps-catalog";
import {
  convertVpsPriceFromEuro,
  type VpsDisplayCurrency,
} from "@/lib/vps-price-display";

/** Uma linha da tabela de planos, com o preço já na moeda de exibição (24 meses, como a página /vps). */
export interface LandingPlan {
  id: string;
  /** "Cloud VPS 4". */
  name: string;
  /** "VPS 4" (celular). */
  short: string;
  popular: boolean;
  /** "4 vCPU · 8 GB RAM · 100 GB SSD · 1 snapshot · 200 Mbit/s". */
  specs: string;
  price: PriceParts;
  old: PriceParts | null;
}

export interface PriceParts {
  /** "R$", "€", "US$". */
  symbol: string;
  /** "54,14". */
  value: string;
  /** "R$ 54,14". */
  full: string;
}

const SPEC = (p: (typeof CLOUD_VPS_PLANS)[number]) =>
  [
    p.vcpu.replace(/\s*Cores?$/i, ""),
    p.ram,
    p.storage,
    p.snapshots.replace(/Snapshots?/i, m => m.toLowerCase()),
    p.port.replace(/\s*Port$/i, ""),
  ].join(" · ");

/**
 * Preços dos Cloud VPS para a landing: a mesma conta da página de planos (catálogo em euro, cotação de
 * `/api/currency/euro`, moeda escolhida pela pessoa), com ou sem backup automático.
 */
export function useVpsPrices(backup: boolean) {
  const [currency, setCurrency] = useState<VpsDisplayCurrency>("BRL");
  const [rates, setRates] = useState({ eurToBrl: 5.86, eurToUsd: 1.08 });

  useEffect(() => {
    let alive = true;
    fetch("/api/currency/euro")
      .then(res => res.json())
      .then((data: { rate?: number; usdRate?: number }) => {
        if (!alive || !(data.rate || data.usdRate)) return;
        setRates(r => ({
          eurToBrl: data.rate || r.eurToBrl,
          eurToUsd: data.usdRate || r.eurToUsd,
        }));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sync = () => setCurrency(readDisplayCurrency());
    sync();
    window.addEventListener(DISPLAY_CURRENCY_CHANGE_EVENT, sync);
    return () =>
      window.removeEventListener(DISPLAY_CURRENCY_CHANGE_EVENT, sync);
  }, []);

  return useMemo(() => {
    const locale = currency === "BRL" ? "pt-BR" : "en-US";
    const symbol = currency === "BRL" ? "R$" : currency === "EUR" ? "€" : "US$";
    const parts = (eur: number): PriceParts => {
      const value = convertVpsPriceFromEuro(
        eur,
        currency,
        rates
      ).toLocaleString(locale, {
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      });
      return { full: `${symbol} ${value}`, symbol, value };
    };
    const plans: LandingPlan[] = CLOUD_VPS_PLANS.map(p => {
      const now = getCloudVpsMonthlyEuro(p.id, backup, 24) ?? 0;
      const old = getCloudVpsOldMonthlyEuro(p.id, backup);
      return {
        id: p.id,
        name: p.name,
        old: old && old > now ? parts(old) : null,
        popular: p.id === "6",
        price: parts(now),
        short: p.name.replace(/^Cloud\s+/i, ""),
        specs: SPEC(p),
      };
    });
    // O catálogo já vem do menor para o maior.
    const cheapest: LandingPlan | null = plans[0] ?? null;
    return { cheapest, plans };
  }, [backup, currency, rates]);
}
