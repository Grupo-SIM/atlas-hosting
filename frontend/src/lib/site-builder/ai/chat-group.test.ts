import { expect, test } from "bun:test";
import { chatGroup } from "./chat-group";

test("as conversas são agrupadas pelo dia de Fortaleza", () => {
  const now = new Date("2026-12-14T01:30:00Z"); // 22h30 do dia 13
  const group = (iso: string) => chatGroup(new Date(iso), now);
  expect(group("2026-12-13T04:00:00Z")).toBe("Hoje");
  expect(group("2026-12-13T02:00:00Z")).toBe("Ontem");
  expect(group("2026-12-08T12:00:00Z")).toBe("Últimos 7 dias");
  expect(group("2026-11-20T12:00:00Z")).toBe("Últimos 30 dias");
  expect(group("2026-01-01T12:00:00Z")).toBe("Mais antigas");
});
