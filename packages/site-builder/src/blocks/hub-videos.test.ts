import { describe, expect, test } from "bun:test";
import {
  type HubVideosProps,
  hubFeedStale,
  hubVideoList,
  videoThumb,
} from "./hub-videos.js";

const ID = "dQw4w9WgXcQ";
const base: HubVideosProps = {
  auto: "no",
  channel: { id: "", input: "", name: "" },
  count: 6,
  feed: {},
  items: [
    {
      duration: "3 min",
      image: "",
      title: "Colado",
      url: `https://youtu.be/${ID}`,
    },
  ],
  kind: "videos",
};

describe("Vídeos em alta", () => {
  test("link do YouTube sem capa usa a thumbnail do YouTube; capa escolhida vale", () => {
    expect(videoThumb({ url: `https://www.youtube.com/watch?v=${ID}` })).toBe(
      `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`
    );
    expect(
      videoThumb({ image: "/minha.jpg", url: `https://youtu.be/${ID}` })
    ).toBe("/minha.jpg");
    expect(videoThumb({ url: "https://vimeo.com/1" })).toBe("");
  });

  test("manual: os colados, com a capa do YouTube", () => {
    const out = hubVideoList(base);
    expect(out.auto).toBe(false);
    expect(out.items[0]?.image).toContain(ID);
  });

  test("automático com o feed do mesmo canal e tipo: os do canal, até a quantidade", () => {
    const feed = {
      at: new Date().toISOString(),
      channel: "UC1",
      items: [1, 2, 3].map(n => ({
        image: `/v${n}.jpg`,
        title: `V${n}`,
        url: `/v${n}`,
      })),
      kind: "shorts",
    };
    const p = {
      ...base,
      auto: "yes",
      channel: { id: "UC1", input: "", name: "" },
      count: 2,
      feed,
      kind: "shorts" as const,
    };
    const out = hubVideoList(p);
    expect(out.auto).toBe(true);
    expect(out.items.map(v => v.title)).toEqual(["V1", "V2"]);
    // Feed de outro tipo (trocou para lives): volta aos colados até buscar de novo.
    expect(hubVideoList({ ...p, kind: "lives" }).auto).toBe(false);
  });

  test("feed precisa ser buscado: canal ou tipo diferente, ou velho", () => {
    const now = Date.parse("2026-12-01T12:00:00Z");
    const fresh = {
      at: "2026-12-01T11:00:00Z",
      channel: "UC1",
      kind: "videos",
    };
    expect(hubFeedStale(fresh, "UC1", "videos", now)).toBe(false);
    expect(hubFeedStale(fresh, "UC2", "videos", now)).toBe(true);
    expect(hubFeedStale(fresh, "UC1", "shorts", now)).toBe(true);
    expect(
      hubFeedStale(
        { ...fresh, at: "2026-11-30T00:00:00Z" },
        "UC1",
        "videos",
        now
      )
    ).toBe(true);
    expect(hubFeedStale(undefined, "", "videos", now)).toBe(false);
  });
});

describe("GIF nos Vídeos em alta", () => {
  test("link de GIF sem capa: o próprio GIF é a capa", () => {
    expect(videoThumb({ image: "", url: "https://x.com/a.gif" })).toBe(
      "https://x.com/a.gif"
    );
    expect(
      videoThumb({ image: "/capa.webp", url: "https://x.com/a.gif" })
    ).toBe("/capa.webp");
  });
});
