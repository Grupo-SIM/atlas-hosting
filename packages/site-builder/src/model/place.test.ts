import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { addFreeMedia, findBlock, setBlockPlace } from "../editor/tree.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import type { Site } from "./index.js";
import { cleanPlace, dropPlace, movePlace } from "./place.js";
import { repairSite } from "./repair.js";
import { siteSchema } from "./schema.js";

const base = () =>
  structuredClone(getTemplate("portal-noticias")?.site as Site);
const host = { height: 400, left: 100, top: 50, width: 1000 };

describe("item solto (place)", () => {
  test("cleanPlace arredonda, limita e recusa o que não é número", () => {
    expect(cleanPlace({ w: 30.04, x: 10.06, y: 5 })).toEqual({
      w: 30,
      x: 10.1,
      y: 5,
    });
    expect(cleanPlace({ w: 500, x: -90, y: 900 })).toEqual({
      w: 100,
      x: -50,
      y: 400,
    });
    expect(cleanPlace({ w: "30", x: 1, y: 1 })).toBeUndefined();
    expect(cleanPlace({ w: Number.NaN, x: 1, y: 1 })).toBeUndefined();
    expect(cleanPlace(null)).toBeUndefined();
  });

  test("dropPlace centra no ponto do mouse sem sair do bloco", () => {
    // Meio do bloco: 30% de largura centrado em 50%.
    expect(dropPlace({ x: 600, y: 250 }, host).x).toBe(35);
    // Perto da borda direita: encosta na borda, não passa.
    expect(dropPlace({ x: 1090, y: 60 }, host)).toMatchObject({ x: 70, y: 0 });
    // Bloco baixo demais para o item: fica no topo.
    expect(dropPlace({ x: 600, y: 60 }, { ...host, height: 50 }).y).toBe(0);
  });

  test("movePlace converte px em %", () => {
    expect(movePlace({ w: 30, x: 10, y: 10 }, 100, -40, host)).toEqual({
      w: 30,
      x: 20,
      y: 0,
    });
  });

  test("addFreeMedia põe a imagem dentro do bloco e o site continua válido", () => {
    const site = base();
    const hostBlock = site.pages[0]?.blocks[0];
    if (!hostBlock) throw new Error("sem bloco");
    const res = addFreeMedia(site, hostBlock.id, "https://x.com/a.mp4", {
      w: 25,
      x: 10,
      y: 20,
    });
    expect(res.id).toBeDefined();
    const added = findBlock(res.site, res.id ?? "");
    expect(added?.type).toBe("image");
    expect(added?.props.src).toBe("https://x.com/a.mp4");
    expect(added?.place).toEqual({ w: 25, x: 10, y: 20 });
    expect(siteSchema.safeParse(res.site).success).toBe(true);
    // O original não muda.
    expect(findBlock(site, res.id ?? "")).toBeUndefined();

    const moved = setBlockPlace(res.site, res.id ?? "", { w: 40, x: 5, y: 5 });
    expect(findBlock(moved, res.id ?? "")?.place).toEqual({
      w: 40,
      x: 5,
      y: 5,
    });
    // Bloco comum não ganha posição por engano.
    expect(setBlockPlace(res.site, hostBlock.id, { w: 1, x: 1, y: 1 })).toBe(
      res.site
    );
  });

  test("repairSite conserta posição inválida", () => {
    const site = base();
    const hostBlock = site.pages[0]?.blocks[0];
    if (!hostBlock) throw new Error("sem bloco");
    const res = addFreeMedia(site, hostBlock.id, "https://x.com/a.jpg", {
      w: 25,
      x: 10,
      y: 20,
    });
    const item = findBlock(res.site, res.id ?? "");
    if (!item) throw new Error("sem item");
    item.place = { w: 900, x: 10, y: 20 };
    expect(siteSchema.safeParse(res.site).success).toBe(false);
    const { content, fixes } = repairSite(res.site);
    expect(siteSchema.safeParse(content).success).toBe(true);
    expect(findBlock(content as Site, item.id)?.place?.w).toBe(100);
    expect(fixes.join(" ")).toContain("posição");
  });

  test("o site desenha o item por cima do bloco, com a posição", async () => {
    const site = base();
    const hostBlock = site.pages[0]?.blocks[0];
    if (!hostBlock) throw new Error("sem bloco");
    const res = addFreeMedia(site, hostBlock.id, "https://x.com/foto.jpg", {
      w: 25,
      x: 10,
      y: 20,
    });
    const { prelude } = await prerender(
      createElement(SiteRenderer, {
        path: "/",
        site: res.site,
        skipFxRuntime: true,
      })
    );
    const html = await new Response(prelude).text();
    expect(html).toContain('class="sb-block sb-has-free"');
    expect(html).toMatch(
      /class="sb-free" style="--sb-fw:25%;--sb-fx:10%;--sb-fy:20%"><div class="sb-block" data-block-id="[^"]+" data-block-type="image"/
    );
    expect(html).toContain('src="https://x.com/foto.jpg"');
  });
});
