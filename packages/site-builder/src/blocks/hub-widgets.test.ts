import { describe, expect, test } from "bun:test";
import {
  brl,
  chunkText,
  parseEconomy,
  parseHoroscope,
  parseScoreboard,
  pctLabel,
  widgetsStale,
} from "./hub-widgets.js";

describe("dados automáticos de Economia, Agenda e Horóscopo", () => {
  test("AwesomeAPI → dólar do dia com a variação e as cotações", () => {
    const eco = parseEconomy({
      BTCBRL: { bid: "331200.5" },
      EURBRL: { bid: "6.0652" },
      USDBRL: { bid: "5.5685", pctChange: "-0.75" },
    });
    expect(eco?.headline).toBe("Dólar hoje");
    expect(eco?.sub).toBe(brl(5.5685));
    expect(eco?.change).toBe(-0.75);
    expect(eco?.rows.map(r => r.label)).toEqual([
      "Dólar comercial",
      "Euro",
      "Bitcoin",
    ]);
    expect(parseEconomy({})).toBeUndefined();
  });

  test("variação com seta e sinal", () => {
    expect(pctLabel(-0.75)).toBe("▼ −0,75%");
    expect(pctLabel(0.2)).toBe("▲ +0,20%");
  });

  test("placar da ESPN → jogos: antes do jogo com horário, depois com placar, ao vivo marcado", () => {
    const team = (abbreviation: string, homeAway: string, score = "0") => ({
      homeAway,
      score,
      team: { abbreviation },
    });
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
      league: "Brasileirão Série A",
      live: false,
      match: "SAO × CAP · 19:00",
    });
    expect(games[1]).toEqual({
      league: "Brasileirão Série A",
      live: true,
      match: "CAM 2 × 1 BAH",
    });
    expect(parseScoreboard(null, "x")).toEqual([]);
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
