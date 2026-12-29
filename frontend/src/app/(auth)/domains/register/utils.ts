import { cache } from "react";
import type { DomainData } from "@/app/(auth)/domains/register/types";
import { db } from "@/lib/db";
import type { DomainPricing } from "@/lib/db/schema";
import currencyConversion from "@/lib/server/apis/currency";
import { getDomainPricing, namecheapApi } from "@/lib/server/apis/namecheap";
import type {
  DomainsCheckCleanedResponse,
  DomainsCheckUserParams,
} from "@/lib/server/apis/namecheap/types";
import { getDomainPricingRules } from "@/lib/server/domains/pricing";

export const getDomainData = cache(async function getDomainData(
  searchQuery: string
): Promise<DomainData> {
  if (!searchQuery || searchQuery.trim() === "") {
    return null;
  }

  const domainNameOnly = searchQuery.includes(".")
    ? searchQuery.split(".")[0]
    : searchQuery;
  let domainsToSearch = recommendedTlds.map(tld => `${domainNameOnly}${tld}`);
  if (searchQuery.includes(".") && !domainsToSearch.includes(searchQuery)) {
    domainsToSearch.unshift(searchQuery);
  }
  domainsToSearch = [...new Set(domainsToSearch)];
  const [checkResult, pricings]: [
    DomainsCheckCleanedResponse | null,
    DomainPricing[],
  ] = await Promise.all([
    domainsToSearch.length > 0
      ? check({ DomainList: domainsToSearch.join(",") })
      : Promise.resolve(null),
    db.query.pgDomainPricingCache.findMany(),
  ]);

  if (!checkResult?.Results || checkResult.Results.length === 0) {
    return null;
  }

  const pricingRecord = Object.fromEntries(pricings.map(p => [p.tld, p]));

  const domainRules = await getDomainPricingRules();
  const fee = domainRules.multiplier;
  const fixedFee = domainRules.fixedFeePerYear;

  const [usdToBrlRate] = await currencyConversion.convertMultiple({
    amounts: [1],
    from: "usd",
    to: "brl",
  });

  const domainDataMapped = await Promise.all(
    checkResult.Results.map(async domainDetail => {
      const fullDomainName = domainDetail.Domain;
      let tldForLookup = "";
      const parts = fullDomainName.split(".");
      if (parts.length > 1) {
        let bestMatch = "";
        for (const knownTld of Object.keys(pricingRecord)) {
          if (fullDomainName.toLowerCase().endsWith(`.${knownTld}`)) {
            if (knownTld.length > bestMatch.length) {
              bestMatch = knownTld;
            }
          }
        }
        tldForLookup =
          bestMatch ||
          parts
            .slice(parts.length > 2 ? -2 : -1)
            .join(".")
            .toLowerCase();
      }

      const standardBrlPrices = pricingRecord[tldForLookup];
      const toPrice = (amount: number) => amount * usdToBrlRate;

      let priceBRL = 0;
      let renewBRL = 0;
      let transferBRL = 0;

      if (
        domainDetail.IsPremiumName &&
        (domainDetail.PremiumRegistrationPrice ?? 0) > 0
      ) {
        priceBRL =
          (domainDetail.PremiumRegistrationPrice ?? 0) * fee + fixedFee;
        renewBRL = (domainDetail.PremiumRenewalPrice ?? 0) * fee + fixedFee;
        transferBRL = (domainDetail.PremiumTransferPrice ?? 0) * fee + fixedFee;
      } else if (standardBrlPrices?.price) {
        priceBRL = toPrice(standardBrlPrices.price ?? 0) * fee + fixedFee;
        renewBRL = toPrice(standardBrlPrices.renew ?? 0) * fee + fixedFee;
        transferBRL = toPrice(standardBrlPrices.transfer ?? 0) * fee + fixedFee;
      }

      let multiYearPricesBRL: Record<number, number> | undefined;

      // Se for o domínio principal (ou o primeiro resultado relevante), buscamos os preços de múltiplos anos
      const isMainResult =
        fullDomainName.toLowerCase() === searchQuery.toLowerCase() ||
        fullDomainName
          .toLowerCase()
          .startsWith(`${searchQuery.toLowerCase()}.`);

      if (isMainResult && !multiYearPricesBRL) {
        try {
          const product = await getDomainPricing(tldForLookup);
          if (product?.Prices) {
            multiYearPricesBRL = {};
            for (const p of product.Prices) {
              if (
                p.DurationType === "YEAR" &&
                p.Duration >= 1 &&
                p.Duration <= 10
              ) {
                const priceInBrl =
                  p.Currency.toUpperCase() === "BRL"
                    ? p.Price
                    : p.Price * usdToBrlRate;
                multiYearPricesBRL[p.Duration] =
                  priceInBrl * fee + fixedFee * p.Duration;
              }
            }
          }
        } catch (e) {
          console.error("Failed to fetch multi-year pricing", e);
        }
      }

      return {
        available:
          (domainDetail.Available ||
            (domainDetail.IsPremiumName && priceBRL > 0)) &&
          priceBRL > 0,
        domain: fullDomainName,
        isPremium: domainDetail.IsPremiumName,
        multiYearPricesBRL,
        priceBRL,
        renewBRL,
        transferBRL,
      };
    })
  );

  let mainDomainData = domainDataMapped.find(
    item => item.domain.toLowerCase() === searchQuery.toLowerCase()
  );
  if (!mainDomainData) {
    mainDomainData =
      domainDataMapped.length > 0
        ? domainDataMapped[0]
        : {
            available: false,
            domain: searchQuery,
            isPremium: false,
            multiYearPricesBRL: undefined,
            priceBRL: 0,
            renewBRL: 0,
            transferBRL: 0,
          };
  }
  return {
    available: mainDomainData.available,
    domain: mainDomainData,
    extraDomains: domainDataMapped.filter(
      item => item.domain.toLowerCase() !== mainDomainData?.domain.toLowerCase()
    ),
  };
});

// Get popular domain extensions for the grid
export const popularExtensions = [".com", ".net", ".org", ".io", ".dev", ".co"];

export const recommendedTlds: `.${string}`[] = [
  ".com",
  ".net",
  ".org",
  ".io",
  ".dev",
  ".co",
  ".app",
  ".online",
];

const check = cache(async (params: DomainsCheckUserParams) =>
  namecheapApi.check(params)
);
