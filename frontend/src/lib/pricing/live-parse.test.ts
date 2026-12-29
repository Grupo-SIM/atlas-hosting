import { describe, expect, test } from "bun:test";
import { parseTermPrices } from "./contabo-parse";
import { parsePurelymailRates } from "./purelymail-parse";

const VPS = `<h2>Select your term length</h2>
 <div>1 Month</div><span>€6.40 / month</span><div>€2.00 Setup fee</div>
 <div>3 Months €6.40 / month No Setup Fee</div>
 <div>12 Months</div><s>€6.40 / month</s> <b>€6.08 / month</b>
 <div>24 Months</div><s>€6.40 / month</s> <b>€5.76 / month</b> <p>Region Best</p>`;

describe("parseTermPrices", () => {
  test("lê 1, 12 e 24 meses e a taxa de instalação", () => {
    expect(parseTermPrices(VPS)).toEqual({
      m1: 6.4,
      m12: 6.08,
      m24: 5.76,
      setup: 2,
    });
  });
  test("prazo sem desconto fica com o preço cheio", () => {
    const html =
      "Select your term length 1 Month €54.00 / month No Setup Fee 12 Months €54.00 / month 24 Months €54.00 / month Region";
    expect(parseTermPrices(html)).toEqual({
      m1: 54,
      m12: 54,
      m24: 54,
      setup: 0,
    });
  });
  test("página sem a seção ou sem os prazos devolve null", () => {
    expect(parseTermPrices("<p>outra coisa</p>")).toBeNull();
    expect(
      parseTermPrices("Select your term length 1 Month €6.40 / month Region")
    ).toBeNull();
  });
});

describe("parsePurelymailRates", () => {
  const js = `const storageCost = uCompressed * uYears * 0.5596666666;
    const receivedCost = uReceived * 0.0000338679;
    const receivedGbCost = uReceivedGb * 0.0415;
    const sentCost = uSent * 0.0002326697;`;
  test("lê armazenamento e estima o tráfego por caixa", () => {
    const r = parsePurelymailRates(js);
    expect(r?.storageUsdPerGbYear).toBe(0.5597);
    expect(r?.trafficUsdPerMailboxYear).toBeCloseTo(1.8, 1);
  });
  test("formato desconhecido devolve null", () => {
    expect(parsePurelymailRates("nada")).toBeNull();
  });
});
