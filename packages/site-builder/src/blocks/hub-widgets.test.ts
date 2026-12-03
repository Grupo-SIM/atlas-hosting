import { describe, expect, test } from "bun:test";
import {
  agendaLeagues,
  chunkText,
  dayLabel,
  espnLogo,
  findSign,
  horoscopeDate,
  horoscopeLink,
  LEAGUES,
  parseEconomy,
  parseHoroscope,
  parseIbovespa,
  parseScoreboard,
  pctLabel,
  pickGames,
  splitMatch,
  widgetsKey,
  widgetsStale,
  yahooCurrencies,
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
      {
        change: -0.75,
        code: "US$",
        label: "Dólar Comercial",
        value: "R$ 5,569",
      },
      { code: "€", label: "Euro", value: "R$ 6,063" },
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
      start: "2026-12-01T22:00Z",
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

  test("moedas: libra e bitcoin (sem centavos), cada uma com a variação do dia", () => {
    const eco = parseEconomy({
      BTCBRL: { bid: "337782", pctChange: "0.151" },
      GBPBRL: { bid: "7.28065", pctChange: "-0.06" },
      USDBRL: { bid: "5.5922", pctChange: "0.4256" },
    });
    expect(eco?.rows.map(r => [r.code, r.value, r.change])).toEqual([
      ["US$", "R$ 5,592", 0.4256],
      ["£", "R$ 7,281", -0.06],
      ["BTC", "R$ 337.782", 0.151],
    ]);
  });

  test("gráfico do dia do Ibovespa: fechamentos de 5 em 5 min, no máximo 60 pontos", () => {
    const closes = Array.from({ length: 85 }, (_, i) => 170000 + i * 10);
    const eco = parseEconomy(null, {
      chart: {
        result: [
          {
            indicators: { quote: [{ close: [null, ...closes] }] },
            meta: {
              chartPreviousClose: 169000,
              regularMarketPrice: 170840,
              regularMarketTime: 1,
            },
          },
        ],
      },
    });
    expect(eco?.spark).toHaveLength(60);
    expect(eco?.spark?.[0]).toBe(170000);
    expect(eco?.spark?.[59]).toBe(170840);
  });

  test("jogos de outro dia levam a data; ao vivo, o minuto; ordem: ao vivo, depois por horário", () => {
    const ev = (state: string, date: string, extra: object = {}) => ({
      competitions: [
        {
          competitors: [
            { homeAway: "home", score: "1", team: { abbreviation: "AAA" } },
            { homeAway: "away", score: "0", team: { abbreviation: "BBB" } },
          ],
        },
      ],
      date,
      status: { type: { state }, ...extra },
    });
    const [later] = parseScoreboard(
      { events: [ev("pre", "2026-12-05T15:30Z")] },
      "Premier League",
      "2026-12-02"
    );
    expect(later?.when).toBe("sáb 05/12");
    const [live] = parseScoreboard(
      { events: [ev("in", "2026-12-02T22:00Z", { displayClock: "67'" })] },
      "Brasileirão",
      "2026-12-02"
    );
    expect(live?.when).toBeUndefined();
    expect(live?.clock).toBe("67'");
    const picked = pickGames([[later as never], [live as never]]);
    expect(picked.map(g => g.live)).toEqual([true, false]);
  });

  test("horóscopo: dia da previsão e link da página do signo", () => {
    expect(dayLabel("2026-12-02")).toBe("quarta, 02/12");
    expect(horoscopeDate({ data: { date: "2026-12-02" } })).toBe(
      "quarta, 02/12"
    );
    expect(horoscopeDate({})).toBe("");
    expect(horoscopeLink("escorpiao")).toBe(
      "https://www.personare.com.br/horoscopo-do-dia/escorpiao"
    );
  });
});

describe("moedas pelo Yahoo Finance (reserva da AwesomeAPI)", () => {
  const chart = (price: number, prev: number, time = 1796239993) => ({
    chart: {
      result: [
        {
          meta: {
            chartPreviousClose: prev,
            regularMarketPrice: price,
            regularMarketTime: time,
          },
        },
      ],
    },
  });

  test("dólar, euro, libra e bitcoin (em dólar × dólar) no formato da AwesomeAPI", () => {
    const out = yahooCurrencies({
      btcUsd: chart(60000, 59000),
      eur: chart(6.04, 6.07),
      gbp: chart(7.25, 7.27),
      usd: chart(5.5, 5.6),
    });
    expect(out?.USDBRL?.bid).toBe("5.5");
    expect(Number(out?.BTCBRL?.bid)).toBeCloseTo(330000, 0);
    expect(Number(out?.USDBRL?.pctChange)).toBeCloseTo(-1.7857, 3);
    const eco = parseEconomy(out, undefined, "Yahoo Finance");
    expect(eco?.rows.map(r => r.label)).toEqual([
      "Dólar Comercial",
      "Euro",
      "Libra",
      "Bitcoin",
    ]);
    expect(eco?.source).toBe("fonte: Yahoo Finance");
  });

  test("sem o dólar não há reserva; moeda que falhou fica de fora", () => {
    expect(yahooCurrencies({ eur: chart(6, 6) })).toBeNull();
    const out = yahooCurrencies({
      btcUsd: { chart: { result: null } },
      usd: chart(5.5, 5.6),
    });
    expect(Object.keys(out ?? {})).toEqual(["USDBRL"]);
  });
});

describe("ligas da agenda", () => {
  test("“Todas” (nenhuma marcada) = todos os campeonatos; inválidas são ignoradas", () => {
    expect(agendaLeagues([])).toEqual(LEAGUES.map(l => l.value));
    expect(agendaLeagues(["eng.1", "xxx"])).toEqual(["eng.1"]);
    expect(widgetsKey("aries", [])).toBe(
      `aries|${LEAGUES.map(l => l.value).join(",")}`
    );
  });
});
