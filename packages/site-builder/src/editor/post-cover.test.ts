import { describe, expect, test } from "bun:test";
import { postPageShowsCover } from "../blocks/post-cover.js";
import type { Site } from "../model/index.js";
import { getTemplate, listTemplates } from "../templates/index.js";

const layout = (blocks: unknown[]) =>
  ({ postLayout: blocks }) as unknown as Pick<Site, "postLayout">;

describe("a página do post mostra a capa?", () => {
  test("Portal Notícias: sim (o que se põe no post aparece nele)", () => {
    const site = getTemplate("portal-noticias")?.site as Site;
    expect(postPageShowsCover(site)).toBe(true);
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

  test("Conteúdo do post com a capa desligada: não; ligada ou automática: sim", () => {
    expect(
      postPageShowsCover(
        layout([{ id: "c", props: { metaCover: "no" }, type: "postContent" }])
      )
    ).toBe(false);
    expect(
      postPageShowsCover(layout([{ id: "c", props: {}, type: "postContent" }]))
    ).toBe(true);
  });

  test("sem cabeçalho nem conteúdo do post, oculto ou com a capa desligada: não", () => {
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
