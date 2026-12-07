import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

const html = async (props: Record<string, unknown>) => {
  const site = structuredClone(getTemplate("portal-noticias")?.site as Site);
  const home = site.pages.find(p => p.slug === "");
  if (!home) throw new Error("sem home");
  home.blocks = [{ id: "w", props, type: "hubWidgets" }];
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  return new Response(prelude).text();
};

const horoNote = (out: string) =>
  out.match(
    /<small class="sb-hub-foot" data-w="horo-note">([^<]*)<\/small>/
  )?.[1];

describe("rodapé do card do horóscopo", () => {
  test("automático: sem 'fonte: …', mesmo com dado salvo antigo que ainda traz a fonte", async () => {
    const out = await html({
      auto: "yes",
      feed: {
        economia: { source: "fonte: Yahoo Finance" },
        horoscopo: {
          dates: "21/05 a 20/06",
          sign: "Gêmeos",
          source: "fonte: Free Horoscope API · tradução automática",
          text: "Para os geminianos…",
          value: "gemeos",
        },
      },
    });
    expect(out).not.toContain("Free Horoscope");
    expect(horoNote(out)).toBe("");
  });

  test("manual: o rodapé digitado continua", async () => {
    const out = await html({ auto: "no", horoNote: "fonte: minha" });
    expect(horoNote(out)).toBe("fonte: minha");
  });
});
