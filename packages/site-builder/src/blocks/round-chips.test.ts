import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import { getBlockDefinition } from "./registry.js";

const site = {
  categories: [
    { id: "c1", name: "Gustavo", slug: "gustavo" },
    { id: "c2", name: "Sem posts", slug: "vazia" },
  ],
  posts: [
    {
      categoryId: "c1",
      coverImage: "/g.jpg",
      id: "p1",
      publishedAt: "2026-11-01",
      status: "published",
    },
  ],
} as unknown as Site;

describe("Categorias em círculos: categorias do site ou círculos próprios", () => {
  const def = getBlockDefinition("roundChips");

  test("desligar copia os círculos de hoje (categorias com post) para a lista própria", () => {
    expect(def?.derive?.("auto", { auto: "no", items: [] }, site)).toEqual({
      items: [{ image: "/g.jpg", label: "Gustavo", url: "/category/gustavo/" }],
    });
  });

  test("lista própria já preenchida, religar ou outro campo: não mexe", () => {
    const own = [{ image: "", label: "Meu", url: "#" }];
    expect(
      def?.derive?.("auto", { auto: "no", items: own }, site)
    ).toBeUndefined();
    expect(
      def?.derive?.("auto", { auto: "yes", items: [] }, site)
    ).toBeUndefined();
    expect(
      def?.derive?.("title", { auto: "no", items: [] }, site)
    ).toBeUndefined();
  });
});
