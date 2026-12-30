import { afterEach, describe, expect, test } from "bun:test";
import { getStorageVpsMonthlyEuro } from "@/lib/storage-vps-catalog";
import { getVdsMonthlyEuro } from "@/lib/vds-catalog";
import {
  getCloudVpsMonthlyEuro,
  getCloudVpsOldMonthlyEuro,
} from "@/lib/vps-catalog";
import { applyLiveCosts, liveSetupEuro } from "./live-costs";

const term = { m1: 6.4, m12: 6.08, m24: 5.76, setup: 2 };

afterEach(() => applyLiveCosts(null));

describe("catálogos com custo ao vivo", () => {
  test("sem overlay valem os valores fixos do código", () => {
    expect(getCloudVpsMonthlyEuro("4", false, 24)).toBe(8.8);
  });
  test("com overlay o preço é o custo do site × 2, por prazo", () => {
    applyLiveCosts({ "storage-vps": {}, vds: {}, vps: { "4": term } });
    expect(getCloudVpsMonthlyEuro("4", false, 1)).toBe(12.8);
    expect(getCloudVpsMonthlyEuro("4", false, 12)).toBe(12.16);
    expect(getCloudVpsMonthlyEuro("4", false, 24)).toBe(11.52);
    expect(getCloudVpsOldMonthlyEuro("4", false)).toBe(12.8);
  });
  test("plano sem preço ao vivo cai no valor fixo, categoria a categoria", () => {
    applyLiveCosts({ "storage-vps": {}, vds: {}, vps: { "4": term } });
    expect(getCloudVpsMonthlyEuro("6", false, 24)).toBe(12);
    expect(getVdsMonthlyEuro("s", false, 24)).toBe(62.4);
    expect(getStorageVpsMonthlyEuro("10", 24)).toBe(8.8);
  });
  test("VDS e Storage também usam o overlay", () => {
    applyLiveCosts({
      "storage-vps": { "10": term },
      vds: { s: { m1: 54, m12: 45.9, m24: 43.2, setup: 0 } },
      vps: {},
    });
    expect(getVdsMonthlyEuro("s", false, 24)).toBe(86.4);
    expect(getStorageVpsMonthlyEuro("10", 24)).toBe(11.52);
  });
});

describe("taxa de instalação", () => {
  test("só o contrato de 1 mês paga a taxa, no preço do Atlas (custo × 2)", () => {
    applyLiveCosts({ "storage-vps": {}, vds: {}, vps: { "4": term } });
    expect(liveSetupEuro("vps", "4", 1)).toBe(4);
    expect(liveSetupEuro("vps", "4", 12)).toBe(0);
    expect(liveSetupEuro("vps", "4", 24)).toBe(0);
  });
  test("sem custo ao vivo ou sem taxa no plano não cobra", () => {
    expect(liveSetupEuro("vps", "4", 1)).toBe(0);
    applyLiveCosts({
      "storage-vps": {},
      vds: { s: { m1: 54, m12: 45.9, m24: 43.2, setup: 0 } },
      vps: {},
    });
    expect(liveSetupEuro("vds", "s", 1)).toBe(0);
  });
});
