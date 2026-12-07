import { beforeEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_PUBLISH_MS,
  expectedPublishTime,
  publishProgress,
  publishStage,
  rememberPublishTime,
} from "./publish-time.js";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
});

describe("porcentagem do Publicando… (Criar post)", () => {
  test("começa em 0, anda, ~86% no tempo esperado e nunca passa de 95% sem o servidor responder", () => {
    expect(publishProgress(0, 18_000)).toBe(0);
    const a = publishProgress(2_000, 18_000);
    const b = publishProgress(9_000, 18_000);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(publishProgress(18_000, 18_000)).toBeGreaterThanOrEqual(84);
    expect(publishProgress(18_000, 18_000)).toBeLessThanOrEqual(88);
    expect(publishProgress(10 * 60_000, 18_000)).toBe(95);
  });

  test("site que demora mais: a mesma etapa marca menos", () => {
    expect(publishProgress(9_000, 40_000)).toBeLessThan(
      publishProgress(9_000, 18_000)
    );
  });

  test("etapas pela porcentagem", () => {
    expect(publishStage(5)).toBe("Salvando a matéria…");
    expect(publishStage(40)).toBe("Gerando as páginas do site…");
    expect(publishStage(90)).toBe("Enviando para o site…");
  });
});

describe("tempo esperado por site", () => {
  test("sem histórico: o padrão", () => {
    expect(expectedPublishTime("a.com")).toBe(DEFAULT_PUBLISH_MS);
    expect(expectedPublishTime(null)).toBe(DEFAULT_PUBLISH_MS);
  });

  test("aprende com as publicações (média, a mais recente pesa mais) e separa por domínio", () => {
    rememberPublishTime("a.com", 10_000);
    expect(expectedPublishTime("a.com")).toBe(10_000);
    rememberPublishTime("a.com", 20_000);
    expect(expectedPublishTime("a.com")).toBe(14_000);
    expect(expectedPublishTime("b.com")).toBe(DEFAULT_PUBLISH_MS);
  });

  test("valor estranho guardado: volta ao padrão", () => {
    store.set("sbe-publish-ms:a.com", "50");
    expect(expectedPublishTime("a.com")).toBe(DEFAULT_PUBLISH_MS);
  });
});
