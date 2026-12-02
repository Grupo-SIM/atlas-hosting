import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import { getTemplate } from "../templates/index.js";
import { keepManualWidgets } from "./widgets-mode.js";

const withWidgets = (props: Record<string, unknown>): Site => {
  const site = structuredClone(getTemplate("portal-noticias")?.site as Site);
  const home = site.pages.find(p => p.slug === "");
  if (home) home.blocks = [{ id: "w", props, type: "hubWidgets" }];
  return site;
};
const autoOf = (site: Site) =>
  site.pages.find(p => p.slug === "")?.blocks[0]?.props.auto;

describe("Economia, agenda e horóscopo: automático por padrão", () => {
  test("bloco sem o switch e sem nada digitado: fica como está (o padrão novo é o automático)", () => {
    const site = withWidgets({});
    expect(keepManualWidgets(site)).toBe(site);
  });

  test("bloco antigo com valores digitados à mão continua manual", () => {
    const next = keepManualWidgets(withWidgets({ ecoHeadline: "Dólar" }));
    expect(autoOf(next)).toBe("no");
  });

  test("switch já gravado não muda", () => {
    const site = withWidgets({ auto: "yes", ecoHeadline: "Dólar" });
    expect(keepManualWidgets(site)).toBe(site);
  });
});
