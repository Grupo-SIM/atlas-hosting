export interface PurelymailLiveRates {
  /** US$ por GB por ano de armazenamento (a página cobra pelo tamanho comprimido). */
  storageUsdPerGbYear: number;
  /** US$ por caixa por ano de folga de tráfego (≈ 12.000 e-mails recebidos e 6.000 enviados por ano). */
  trafficUsdPerMailboxYear: number;
}

/** Volume de tráfego assumido por caixa: ~1.000 e-mails recebidos e ~500 enviados por mês. */
export const ASSUMED_RECEIVED_PER_YEAR = 12_000;
export const ASSUMED_SENT_PER_YEAR = 6_000;

const rate = (js: string, name: string) => {
  const m = new RegExp(
    `const ${name}\\s*=\\s*u\\w+\\s*\\*\\s*(?:u\\w+\\s*\\*\\s*)?([\\d.]+)`
  ).exec(js);
  const value = m ? Number.parseFloat(m[1]) : Number.NaN;
  return Number.isFinite(value) && value >= 0 ? value : null;
};

/**
 * Lê as tarifas da calculadora de https://purelymail.com/advancedpricing (o preço está no JavaScript da página, não
 * numa API). `null` se a página mudou de formato.
 */
export function parsePurelymailRates(html: string): PurelymailLiveRates | null {
  const storage = rate(html, "storageCost");
  const received = rate(html, "receivedCost");
  const sent = rate(html, "sentCost");
  if (storage === null || received === null || sent === null || storage <= 0)
    return null;
  return {
    storageUsdPerGbYear: Math.round(storage * 10_000) / 10_000,
    trafficUsdPerMailboxYear:
      Math.round(
        (received * ASSUMED_RECEIVED_PER_YEAR + sent * ASSUMED_SENT_PER_YEAR) *
          100
      ) / 100,
  };
}
