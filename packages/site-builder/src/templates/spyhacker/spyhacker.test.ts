import { describe, expect, test } from "bun:test";
import {
  getTemplate,
  isAdminTemplate,
  listAdminTemplates,
  listTemplates,
  listWordpressTemplates,
} from "../index.js";

describe("template spyhacker", () => {
  test("fica fora da lista comum e entra só na de admin", () => {
    const comuns = [...listTemplates(), ...listWordpressTemplates()];
    expect(comuns.map(t => t.id)).not.toContain("spyhacker");
    expect(listAdminTemplates().map(t => t.id)).toContain("spyhacker");
  });

  test("continua resolvido para sites já criados", () => {
    expect(isAdminTemplate("spyhacker")).toBe(true);
    expect(getTemplate("spyhacker")?.id).toBe("spyhacker");
  });
});
