import { describe, expect, test } from "bun:test";
import type { Site } from "@repo/site-builder";
import { withFreshShorts } from "./shorts";

const CH = "UCX6OQ3DkcsbYNE6H8uQQuVA";
const site = (props: Record<string, unknown>) =>
  ({
    categories: [],
    categoryLayout: [],
    footer: [],
    header: [],
    menu: [],
    name: "x",
    pages: [
      {
        blocks: [{ id: "s1", props, type: "shortVideos" }],
        id: "p",
        slug: "",
        status: "published",
        title: "Início",
      },
    ],
    postLayout: [],
    posts: [],
    theme: {},
  }) as unknown as Site;

const item = {
  image: "https://i.ytimg.com/vi/a/oardefault.jpg",
  title: "A",
  video: "https://www.youtube.com/shorts/a",
};

describe("withFreshShorts", () => {
  test("bloco ligado ao YouTube ganha os últimos Shorts antes de publicar", async () => {
    const out = await withFreshShorts(
      site({ channel: { id: CH }, source: "youtube" }),
      async () => [item],
      Date.parse("2026-11-23T10:00:00Z")
    );
    expect(out.pages[0]?.blocks[0]?.props.feed).toEqual({
      at: "2026-11-23T10:00:00.000Z",
      channel: CH,
      items: [item],
    });
  });

  test("falha ao buscar mantém o que já estava e não derruba a publicação", async () => {
    const feed = { at: "x", channel: CH, items: [item] };
    const out = await withFreshShorts(
      site({ channel: { id: CH }, feed, source: "youtube" }),
      async () => {
        throw new Error("fora do ar");
      }
    );
    expect(out.pages[0]?.blocks[0]?.props.feed).toEqual(feed);
  });

  test("vídeo por vídeo, outra plataforma ou sem canal: não busca nada", async () => {
    let calls = 0;
    const fetcher = async () => {
      calls++;
      return [item];
    };
    await withFreshShorts(site({ source: "manual" }), fetcher);
    await withFreshShorts(site({ source: "instagram" }), fetcher);
    await withFreshShorts(
      site({ channel: { id: "" }, source: "youtube" }),
      fetcher
    );
    expect(calls).toBe(0);
  });
});
