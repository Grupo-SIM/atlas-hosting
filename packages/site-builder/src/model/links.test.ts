import { describe, expect, test } from "bun:test";
import { cleanLinks, safeLink } from "./links.js";

describe("link próprio de um item", () => {
  test("aceita site, fora, e-mail, telefone e WhatsApp", () => {
    for (const ok of [
      "/sobre/",
      "#contato",
      "https://instagram.com/x",
      "mailto:a@b.com",
      "tel:+5511999999999",
      "whatsapp://send?phone=1",
    ])
      expect(safeLink(ok)).toBe(ok);
  });

  test("recusa javascript:, data: e o que não é texto", () => {
    expect(safeLink("javascript:alert(1)")).toBe("");
    expect(safeLink(" JavaScript:alert(1)")).toBe("");
    expect(safeLink("data:text/html,x")).toBe("");
    expect(safeLink(5)).toBe("");
  });

  test("limpa caminhos e endereços inválidos", () => {
    expect(cleanLinks({ "1.2": "/a/", "3": "javascript:x", x: "/b/" })).toEqual(
      { "1.2": "/a/" }
    );
    expect(cleanLinks({ "1": "" })).toBeUndefined();
    expect(cleanLinks(null)).toBeUndefined();
  });
});
