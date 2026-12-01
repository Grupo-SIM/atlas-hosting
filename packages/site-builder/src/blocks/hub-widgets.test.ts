import { describe, expect, test } from "bun:test";
import {
  chunkText,
  espnLogo,
  findSign,
  parseEconomy,
  parseHoroscope,
  parseIbovespa,
  parseScoreboard,
  pctLabel,
  splitMatch,
  widgetsStale,
} from "./hub-widgets.js";

describe("dados automáticos de Economia, Agenda e Horóscopo", () => {
  const awesome = {
    EURBRL: { bid: "6.0632" },
    USDBRL: { bid: "5.5685", pctChange: "-0.75", timestamp: "1796082175" },
  };
  const yahoo = {
    chart: {
      result: [
        {
          meta: {
            chartPreviousClose: 176573.34,
            regularMarketPrice: 178348.23,
            regularMarketTime: 1796073600,
          },
        },
      ],
    },
  };

  test("Yahoo + AwesomeAPI → Ibovespa em destaque, moedas com o valor de compra, hora e fontes", () => {
    const eco = parseEconomy(awesome, yahoo);
    expect(eco?.headline).toBe("Ibovespa");
    expect(eco?.sub).toBe("178.348 pts (+1.774,89)");
    expect(eco?.change).toBeCloseTo(1.005, 2);
    expect(eco?.rows).toEqual([
      { label: "Dólar Comercial", value: "R$ 5,569" },
      { label: "Euro Comercial", value: "R$ 6,063" },
    ]);
    // o mais recente dos dois: 30/11/2026 20:42:55 em Brasília
    expect(eco?.updated).toBe("atualizado 30/11/2026 20h42");
    expect(eco?.source).toBe("fonte: Yahoo Finance · AwesomeAPI");
  });

  test("sem o Yahoo, o dólar vai para o destaque; sem nada, não há card", () => {
    const eco = parseEconomy(awesome, { chart: { result: [] } });
    expect(eco?.headline).toBe("Dólar hoje");
    expect(eco?.sub).toBe("R$ 5,569");
    expect(eco?.change).toBe(-0.75);
    expect(eco?.source).toBe("fonte: AwesomeAPI");
    expect(parseEconomy({}, null)).toBeUndefined();
  });

  test("só o Yahoo: Ibovespa sem moedas", () => {
    const eco = parseEconomy(null, yahoo);
    expect(eco?.rows).toEqual([]);
    expect(eco?.source).toBe("fonte: Yahoo Finance");
    expect(parseIbovespa(yahoo)?.points).toBe(178348.23);
  });

  test("variação com seta", () => {
    expect(pctLabel(-0.75)).toBe("▼ 0,75%");
    expect(pctLabel(1.08)).toBe("▲ 1,08%");
  });

  test("placar da ESPN → jogos: antes do jogo com horário, depois com placar, ao vivo marcado", () => {
    const team = (abbreviation: string, homeAway: string, score = "0") => ({
      homeAway,
      score,
      team: {
        abbreviation,
        logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${abbreviation}.png`,
      },
    });
    const crest = (a: string) =>
      `https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/${a}.png&h=64&w=64`;
    const games = parseScoreboard(
      {
        events: [
          {
            competitions: [
              { competitors: [team("SAO", "home"), team("CAP", "away")] },
            ],
            date: "2026-12-01T22:00Z",
            status: { type: { state: "pre" } },
          },
          {
            competitions: [
              {
                competitors: [
                  team("CAM", "home", "2"),
                  team("BAH", "away", "1"),
                ],
              },
            ],
            status: { type: { state: "in" } },
          },
        ],
      },
      "Brasileirão Série A"
    );
    expect(games[0]).toEqual({
      away: { logo: crest("CAP"), name: "CAP" },
      center: "19:00",
      home: { logo: crest("SAO"), name: "SAO" },
      league: "Brasileirão Série A",
      live: false,
      match: "SAO × CAP · 19:00",
    });
    expect(games[1]).toMatchObject({
      center: "2 × 1",
      league: "Brasileirão Série A",
      live: true,
      match: "CAM 2 × 1 BAH",
    });
    expect(parseScoreboard(null, "x")).toEqual([]);
  });

  test("jogo digitado à mão vira mandante, meio e visitante", () => {
    expect(splitMatch("FOR 0 × 0 ACG")).toEqual({
      away: "ACG",
      center: "0 × 0",
      home: "FOR",
    });
    expect(splitMatch("Flamengo 2 x 1 Vasco da Gama")).toEqual({
      away: "Vasco da Gama",
      center: "2 × 1",
      home: "Flamengo",
    });
    expect(splitMatch("SAO × CAP · 19:00")).toEqual({
      away: "CAP",
      center: "19:00",
      home: "SAO",
    });
    expect(splitMatch("Final adiada")).toBeUndefined();
    expect(espnLogo("")).toBe("");
    expect(espnLogo("https://outro.cdn/x.png")).toBe("https://outro.cdn/x.png");
  });

  test("signo pelo valor ou pelo nome digitado", () => {
    expect(findSign("Leão")?.value).toBe("leao");
    expect(findSign(" CAPRICÓRNIO ")?.value).toBe("capricornio");
    expect(findSign("leao")?.symbol).toBe("♌\ufe0e");
    expect(findSign("Ofiúco")).toBeUndefined();
  });

  test("horóscopo: texto da API e pedaços para o tradutor (até 450 letras, nas frases)", () => {
    expect(parseHoroscope({ data: { horoscope: " Hello. " } })).toBe("Hello.");
    expect(parseHoroscope({})).toBe("");
    const long = "A sentence here. ".repeat(60);
    const parts = chunkText(long);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(450);
    expect(parts.join(" ").replace(/\s+/g, " ")).toBe(
      long.trim().replace(/\s+/g, " ")
    );
  });

  test("busca de novo com outro signo/ligas ou depois de 10 min", () => {
    const now = Date.parse("2026-12-01T12:00:00Z");
    const feed = { at: "2026-12-01T11:55:00Z", key: "aries|bra.1" };
    expect(widgetsStale(feed, "aries|bra.1", now)).toBe(false);
    expect(widgetsStale(feed, "leao|bra.1", now)).toBe(true);
    expect(
      widgetsStale({ ...feed, at: "2026-12-01T11:00:00Z" }, "aries|bra.1", now)
    ).toBe(true);
  });
});
