import { beforeEach, describe, expect, test } from "bun:test";
import {
  readPendingPrompt,
  savePendingPrompt,
  takePendingPrompt,
} from "./pending-prompt";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    removeItem: (key: string) => store.delete(key),
    setItem: (key: string, value: string) => store.set(key, value),
  } as unknown as Storage;
});

describe("pedido escrito antes do login", () => {
  test("é entregue uma vez só", () => {
    savePendingPrompt("Site para padaria");
    expect(readPendingPrompt()).toBe("Site para padaria");
    expect(takePendingPrompt()).toBe("Site para padaria");
    expect(takePendingPrompt()).toBeNull();
  });

  test("vence depois de 2 horas", () => {
    savePendingPrompt("Site para padaria");
    const [[key, value]] = [...store];
    const saved = JSON.parse(value);
    store.set(key, JSON.stringify({ ...saved, at: saved.at - 7_200_001 }));
    expect(takePendingPrompt()).toBeNull();
    expect(store.size).toBe(0);
  });

  test("ignora conteúdo inválido", () => {
    savePendingPrompt("x");
    store.set([...store.keys()][0], "{quebrado");
    expect(readPendingPrompt()).toBeNull();
  });
});
