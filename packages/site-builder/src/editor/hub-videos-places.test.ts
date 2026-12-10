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
    const label = "Vídeos em alta (destaque + lista)";
    expect(hubVideosPlaces(site())).toEqual([
      { auto: false, blockId: "a", channel: "", label, where: "Portal" },
      { auto: true, blockId: "b", channel: "TV", label, where: "TV" },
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

describe("Blocos de vídeo de qualquer template", () => {
  test("entram na lista e ligam juntos; bloco sem vídeo fica de fora", () => {
    const s = site();
    s.pages[0]?.blocks.push(
      { id: "v", props: {}, type: "olVideo" },
      { id: "t", props: {}, type: "text" }
    );
    const places = hubVideosPlaces(s);
    expect(places.map(p => p.blockId)).toEqual(["a", "v", "b"]);
    expect(places[1]?.label).toBe("Vídeo com capa (O Outro Lado da Internet)");
    const on = setHubVideosAuto(s, [], true, channel);
    expect(hubVideosPlaces(on).every(p => p.auto)).toBe(true);
    expect(hubVideosPlaces(on)[1]?.channel).toBe("Canal do site");
  });
});
