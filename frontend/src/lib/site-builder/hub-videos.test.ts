import { describe, expect, test } from "bun:test";
import type { Block, ChannelVideo, Site } from "@repo/site-builder";
import { withFreshHubVideos } from "./hub-videos";

const CH = "UCX6OQ3DkcsbYNE6H8uQQuVA";
const site = (blocks: Block[]) =>
  ({
    categories: [],
    categoryLayout: [],
    footer: [],
    header: [],
    menu: [],
    name: "x",
    pages: [
      { blocks, id: "p", slug: "", status: "published", title: "Início" },
    ],
    postLayout: [],
    posts: [],
    theme: {},
  }) as unknown as Site;

const video = (id: string): ChannelVideo => ({
  description: "",
  image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  kind: "videos",
  platform: "YouTube",
  publishedAt: "",
  title: `Vídeo ${id}`,
  url: `https://www.youtube.com/watch?v=${id}`,
  vertical: false,
});

describe("withFreshHubVideos", () => {
  test("bloco de vídeo de qualquer template no automático sai com os vídeos do canal", async () => {
    const auto = { auto: "yes", channel: { id: CH }, kind: "videos" };
    const out = await withFreshHubVideos(
      site([
        { id: "a", props: auto, type: "olVideo" },
        { id: "b", props: { ...auto, auto: "no" }, type: "acVideo" },
        { id: "c", props: auto, type: "text" },
      ]),
      async () => ({ items: [video("aaaaaaaaaaa"), video("bbbbbbbbbbb")] }),
      Date.parse("2026-12-10T10:00:00Z")
    );
    const [a, b, c] = out.pages[0]?.blocks ?? [];
    expect(a?.props.feed).toEqual({
      at: "2026-12-10T10:00:00.000Z",
      channel: CH,
      items: [
        {
          image: "https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg",
          title: "Vídeo aaaaaaaaaaa",
          url: "https://www.youtube.com/watch?v=aaaaaaaaaaa",
        },
        {
          image: "https://i.ytimg.com/vi/bbbbbbbbbbb/hqdefault.jpg",
          title: "Vídeo bbbbbbbbbbb",
          url: "https://www.youtube.com/watch?v=bbbbbbbbbbb",
        },
      ],
      kind: "videos",
    });
    // Manual, ou bloco que não é de vídeo: não muda.
    expect(b?.props.feed).toBeUndefined();
    expect(c?.props.feed).toBeUndefined();
  });

  test("falha ao buscar mantém o que já estava", async () => {
    const feed = { at: "x", channel: CH, items: [], kind: "videos" };
    const out = await withFreshHubVideos(
      site([
        {
          id: "a",
          props: { auto: "yes", channel: { id: CH }, feed, kind: "videos" },
          type: "hubVideos",
        },
      ]),
      async () => {
        throw new Error("fora do ar");
      }
    );
    expect(out.pages[0]?.blocks[0]?.props.feed).toEqual(feed);
  });
});
