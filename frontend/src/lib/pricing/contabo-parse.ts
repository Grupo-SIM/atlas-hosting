import type { TermCosts } from "./live-costs";

const text = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");

/**
 * Lê a seção "Select your term length" da página de um plano da Contabo. Cada prazo aparece como
 * `12 Months €6.40 / month €6.08 / month`: o primeiro valor é o preço cheio, o segundo (quando há desconto) o preço do
 * prazo. Devolve `null` se a página mudou de formato e não achou 1, 12 e 24 meses.
 */
export function parseTermPrices(html: string): TermCosts | null {
  const t = text(html);
  const start = t.indexOf("Select your term length");
  if (start < 0) return null;
  const section = t.slice(start, start + 1500);
  const end = section.search(/Region|Storage|Image/);
  const body = end > 0 ? section.slice(0, end) : section;

  const priceOf = (months: number): number | null => {
    const m = new RegExp(
      `(?:^|\\s)${months} Months?\\s+€\\s?([\\d.,]+)\\s*/\\s*month(?:\\s+€\\s?([\\d.,]+)\\s*/\\s*month)?`
    ).exec(body);
    if (!m) return null;
    const value = Number.parseFloat((m[2] ?? m[1]).replace(",", "."));
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const m1 = priceOf(1);
  const m12 = priceOf(12);
  const m24 = priceOf(24);
  if (m1 === null || m12 === null || m24 === null) return null;
  const setup = /€\s?([\d.,]+)\s*Setup fee/.exec(body);
  return {
    m1,
    m12,
    m24,
    setup: setup ? Number.parseFloat(setup[1].replace(",", ".")) : 0,
  };
}
