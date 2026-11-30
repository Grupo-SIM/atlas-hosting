import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import { hubVideosPlaces, setHubVideosAuto } from "./hub-videos-places.js";

const hub = (id: string, props: Record<string, unknown> = {}): Block => ({
  id,
  props,
  type: "hubVideos",
});
const channel = { id: "UC123", input: "@site", name: "Canal do site" };
const site = (): Site =>
  ({
    categories: [],
    categoryLayout: [],
    footer: [],
    header: [],
    menu: [],
    name: "Teste",
    pages: [
      {
        blocks: [hub("a")],
        id: "p1",
        slug: "portal",
        status: "published",
        title: "Portal",
      },
      {
        blocks: [
          hub("b", {
            auto: "yes",
            channel: { id: "UC9", input: "@tv", name: "TV" },
          }),
        ],
        id: "p2",
        slug: "tv",
        status: "published",
        title: "TV",
      },
    ],
    postLayout: [],
    posts: [],
    theme: {},
  }) as unknown as Site;

describe("Vídeos em alta por página", () => {
  test("lista cada página com o seu modo", () => {
    expect(hubVideosPlaces(site())).toEqual([
      { auto: false, blockId: "a", channel: "", where: "Portal" },
      { auto: true, blockId: "b", channel: "TV", where: "TV" },
    ]);
  });

  test("todas automáticas: quem não tem canal usa o do site; quem tem mantém", () => {
    const next = setHubVideosAuto(site(), [], true, channel);
    const [a, b] = hubVideosPlaces(next);
    expect([a?.auto, b?.auto]).toEqual([true, true]);
    expect(a?.channel).toBe("Canal do site");
    expect(b?.channel).toBe("TV");
  });

  test("só algumas: as outras não mudam; todas manuais desliga todas", () => {
    const one = setHubVideosAuto(site(), ["a"], true, channel);
    expect(hubVideosPlaces(one).map(p => p.auto)).toEqual([true, true]);
    const off = setHubVideosAuto(one, [], false);
    expect(hubVideosPlaces(off).map(p => p.auto)).toEqual([false, false]);
  });
});
