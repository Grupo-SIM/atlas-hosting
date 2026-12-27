import { beforeEach, expect, mock, test } from "bun:test";

const calls = { granted: { count: 0, today: false }, locks: 0, tx: 0 };
let txError: unknown;
const execute = async () => ({ rows: [calls.granted] });

mock.module("@/lib/db", () => ({
  db: {
    execute,
    query: {
      pgAiBuilderSubscription: { findFirst: async () => ({ plan: "free" }) },
    },
    transaction: async (run: (tx: unknown) => Promise<unknown>) => {
      calls.tx++;
      if (txError) throw txError;
      return run({ execute });
    },
  },
}));
mock.module("@/lib/db/limits", () => ({
  isLockTimeout: (e: { code?: string }) => e.code === "55P03",
  limitTransaction: async () => {
    calls.locks++;
  },
}));
mock.module("./config", () => ({
  atlasCreditsConfig: () => ({ freeDaily: 5, freeMonthlyMax: 30 }),
}));
mock.module("./credits", () => ({
  addMonths: (d: Date) => d,
  CREDIT_SCALE: 100,
  creditBalance: async () => 0,
  grantCredits: async () => true,
}));

const { activeAiSubscription } = await import("./access");

beforeEach(() => {
  calls.granted = { count: 0, today: false };
  calls.locks = 0;
  calls.tx = 0;
  txError = undefined;
});

test("créditos de hoje já lançados: não trava o usuário", async () => {
  calls.granted = { count: 1, today: true };
  expect(await activeAiSubscription("u")).toBeDefined();
  expect(calls.tx).toBe(0);
});

test("limite do mês atingido: não trava o usuário", async () => {
  calls.granted = { count: 6, today: false };
  await activeAiSubscription("u");
  expect(calls.tx).toBe(0);
});

test("primeira página do dia: lança com limite de tempo", async () => {
  await activeAiSubscription("u");
  expect([calls.tx, calls.locks]).toEqual([1, 1]);
});

test("trava ocupada não derruba a página; outros erros aparecem", async () => {
  txError = { code: "55P03" };
  expect(await activeAiSubscription("u")).toBeDefined();
  txError = new Error("caiu");
  expect(activeAiSubscription("u")).rejects.toThrow("caiu");
});
