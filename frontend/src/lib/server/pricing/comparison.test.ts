import { beforeEach, expect, mock, test } from "bun:test";
import type { MarginRow } from "@/lib/pricing/margins";

let rows: MarginRow[] | null = null;

mock.module("server-only", () => ({}));
mock.module("@/lib/db", () => ({
  db: {
    select: () => ({
      from: async () => {
        if (!rows) throw new Error('relation "pricing_margins" does not exist');
        return rows;
      },
    }),
  },
}));
mock.module("@/lib/server/apis/currency", () => ({
  default: { convert: async () => 5 },
}));
const namecheapApi = {
  getLiveTldPrices: async () => new Map([["com", { register: 10, renew: 12 }]]),
};
mock.module("@/lib/server/apis/namecheap", () => ({
  default: namecheapApi,
  namecheapApi,
}));
mock.module("./contabo-live", () => ({
  contaboLiveStatus: async () => ({
    fetchedAt: null,
    plansLive: 0,
    plansTotal: 1,
  }),
}));
mock.module("./purelymail-live", () => ({
  ensurePurelymailRates: async () => ({ fetchedAt: null, rates: null }),
}));

const { loadFinanceData } = await import("./comparison");

beforeEach(() => {
  rows = null;
});

test("sem a tabela de margens, a tela abre com todos os produtos sem preço", async () => {
  const data = await loadFinanceData();
  expect(data.categories).toHaveLength(5);
  for (const category of data.categories) {
    expect(category.rows.length).toBeGreaterThan(0);
    expect(category.rows.every(r => r.atlasBrl === null)).toBe(true);
  }
});

test("com margem salva, o preço do domínio é custo × (1 + margem)", async () => {
  rows = [{ category: "domains", marginPercent: 30, supplier: "namecheap" }];
  const data = await loadFinanceData();
  const row = data.categories.find(c => c.key === "domains")?.rows[0];
  expect(row?.costBrl).toBe(50);
  expect(row?.atlasBrl).toBeCloseTo(65);
});
