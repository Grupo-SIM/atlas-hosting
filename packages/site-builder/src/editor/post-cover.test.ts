import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import { getTemplate, listTemplates } from "../templates/index.js";
import { postPageShowsCover } from "./PostModal.js";

const layout = (blocks: unknown[]) =>
  ({ postLayout: blocks }) as unknown as Pick<Site, "postLayout">;

describe("a página do post mostra a capa?", () => {
  test("Portal Notícias: não (capa só nos cartões); o aviso do Novo post explica", () => {
    const site = getTemplate("portal-noticias")?.site as Site;
    expect(postPageShowsCover(site)).toBe(false);
  });

  test("cabeçalho do post com a capa ligada (também dentro de colunas): sim", () => {
    expect(
      postPageShowsCover(
        layout([
          {
            children: [{ id: "h", props: {}, type: "postHeader" }],
            id: "c",
            props: {},
            type: "twoColumns",
          },
        ])
      )
    ).toBe(true);
    expect(
      postPageShowsCover(
        layout([{ id: "h", props: { showCover: "yes" }, type: "postHeader" }])
      )
    ).toBe(true);
  });

  test("sem cabeçalho do post, oculto ou com a capa desligada: não", () => {
    expect(postPageShowsCover(layout([]))).toBe(false);
    expect(
      postPageShowsCover(
        layout([{ hidden: true, id: "h", props: {}, type: "postHeader" }])
      )
    ).toBe(false);
    expect(
      postPageShowsCover(
        layout([{ id: "h", props: { showCover: "no" }, type: "postHeader" }])
      )
    ).toBe(false);
  });

  test("roda em todos os templates", () => {
    for (const t of listTemplates()) {
      const site = getTemplate(t.id)?.site;
      if (site) expect(typeof postPageShowsCover(site)).toBe("boolean");
    }
  });
});
