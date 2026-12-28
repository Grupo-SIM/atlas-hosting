import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Block, Site } from "../model/index.js";
import { repairSite } from "../model/repair.js";
import { cleanSeats, type Seat } from "../model/seat.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { exportSiteToStatic } from "../static/exportStatic.js";
import { getTemplate } from "../templates/index.js";
import {
  addFreeBlock,
  applySeatOptions,
  findBlock,
  setBlockSeats,
  updateBlockStyle,
  withNewIds,
} from "./tree.js";

const seat: Seat = { align: "center", at: "1.2", side: "after", w: 100 };

/** Um texto solto no 1º bloco da home. */
const withText = (): { id: string; site: Site } => {
  const site = getTemplate("areaflix")?.site as Site;
  const host = site.pages.find(p => p.slug === "")?.blocks[0] as Block;
  const res = addFreeBlock(
    site,
    host.id,
    { props: { text: "Oferta" }, type: "textBox" } as never,
    { w: 40, x: 10, y: 20 }
  );
  if (!res.id) throw new Error("não entrou");
  return { id: res.id, site: res.site };
};

const html = async (site: Site) => {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  return new Response(prelude).text();
};

describe("lugar do item solto no tablet e no celular", () => {
  test("só passa o que é válido", () => {
    expect(cleanSeats({ mobile: seat, tablet: { ...seat, at: "x" } })).toEqual({
      mobile: seat,
    });
    expect(cleanSeats({ mobile: { ...seat, color: "red;}" } })).toBeUndefined();
    expect(cleanSeats({ desktop: seat })).toBeUndefined();
    expect(cleanSeats("x")).toBeUndefined();
  });

  test("grava por aparelho, tira com null e só vale em item solto", () => {
    const { id, site } = withText();
    const one = setBlockSeats(site, id, { mobile: seat, tablet: seat });
    expect(findBlock(one, id)?.seats).toEqual({ mobile: seat, tablet: seat });
    const less = setBlockSeats(one, id, { tablet: null });
    expect(findBlock(less, id)?.seats).toEqual({ mobile: seat });
    expect(
      findBlock(setBlockSeats(less, id, { mobile: null }), id)?.seats
    ).toBeUndefined();
    const host = site.pages.find(p => p.slug === "")?.blocks[0] as Block;
    expect(setBlockSeats(site, host.id, { mobile: seat })).toBe(site);
    // O site de antes não muda (Ctrl+Z).
    expect(findBlock(site, id)?.seats).toBeUndefined();
  });

  test("a sugestão aceita: lugar, alinhamento e esconder", () => {
    const { id, site } = withText();
    const next = applySeatOptions(site, id, {
      mobile: { seat, text: "center" },
      tablet: { hide: true },
    });
    const item = findBlock(next, id);
    expect(item?.seats).toEqual({ mobile: seat });
    expect(item?.byDevice?.mobile?.style?.textAlign).toBe("center");
    expect(item?.style?.hideOn).toBe("tablet");
    // Escolheu um lugar depois: volta a aparecer.
    const back = findBlock(
      applySeatOptions(next, id, { tablet: { seat, text: "left" } }),
      id
    );
    expect(back?.style?.hideOn).toBeUndefined();
    expect(back?.seats?.tablet).toEqual(seat);
    expect(back?.place).toEqual({ w: 40, x: 10, y: 20 });
  });

  test("a cor do lugar sai quando a pessoa escolhe outra", () => {
    const { id, site } = withText();
    const next = setBlockSeats(site, id, {
      mobile: { ...seat, color: "#ffffff" },
    });
    expect(findBlock(next, id)?.seats?.mobile?.color).toBe("#ffffff");
    const red = updateBlockStyle(next, id, { color: "#ff0000" });
    expect(findBlock(red, id)?.seats?.mobile).toEqual(seat);
  });

  test("a cópia leva o lugar; o conserto do site tira o inválido", () => {
    const { id, site } = withText();
    const next = setBlockSeats(site, id, { mobile: seat });
    const item = findBlock(next, id) as Block;
    expect(withNewIds(item).seats).toEqual({ mobile: seat });
    (item as unknown as Record<string, unknown>).seats = {
      mobile: seat,
      tablet: { at: "<x>" },
    };
    const site2 = repairSite(next).content as Site;
    expect(findBlock(site2, id)?.seats).toEqual({ mobile: seat });
  });

  test("no site: o atributo e o script só onde há lugar escolhido", async () => {
    const { id, site } = withText();
    expect(await html(site)).not.toContain("data-sb-seat=");
    const next = setBlockSeats(site, id, { mobile: seat });
    expect(await html(next)).toContain("data-sb-seat=");
    const page = async (s: Site) =>
      (await exportSiteToStatic(s)).find(f => f.path === "index.html")
        ?.content ?? "";
    expect(await page(next)).toContain("window.sbSeats");
    expect(await page(site)).not.toContain("window.sbSeats");
  });
});
