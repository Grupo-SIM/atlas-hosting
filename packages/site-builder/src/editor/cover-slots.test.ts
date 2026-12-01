import { describe, expect, test } from "bun:test";
import { groupSlots, ratioName } from "./cover-slots.js";

describe("proporções dos cartões do site", () => {
  test("nomes das proporções conhecidas e das outras", () => {
    expect(ratioName(1.7777)).toBe("16:9");
    expect(ratioName(1.25)).toBe("5:4");
    expect(ratioName(1.667)).toBe("5:3");
    expect(ratioName(1.6)).toBe("16:10");
    expect(ratioName(1.9)).toBe("1,9:1");
  });

  test("junta proporções parecidas, sem repetir páginas; o maior lugar vem primeiro", () => {
    const slots = groupSlots([
      { area: 10_000, ratio: 1.778, where: "Economia" },
      { area: 12_000, ratio: 1.77, where: "Página do post" },
      { area: 9_000, ratio: 1.778, where: "Economia" },
      { area: 400_000, ratio: 1.25, where: "Início" },
    ]);
    expect(slots.map(s => ratioName(s.ratio as number))).toEqual([
      "5:4",
      "16:9",
    ]);
    expect(slots[1]?.where).toEqual(["Economia", "Página do post"]);
    expect(slots[1]?.count).toBe(3);
  });

  test("cartão que acompanha a imagem (o marcador 3:1 sai 3:1) vira 'livre'", () => {
    const slots = groupSlots([{ area: 1, ratio: 3, where: "Blog" }]);
    expect(slots[0]?.ratio).toBeNull();
  });
});
