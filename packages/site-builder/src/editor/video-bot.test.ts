import { describe, expect, test } from "bun:test";
import type { ChannelVideo } from "../blocks/channel-videos.js";
import type { Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import { getTemplate } from "../templates/index.js";
import { readVideoBot, runVideoBot, type VideoBotRule, writeVideoBot } from "./video-bot.js";
import { videoPlaceOptions } from "./video-places.js";

const video = (id: string, at: string, title = `Vídeo ${id}`): ChannelVideo => ({
  description: "Descrição do vídeo.",
  image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  kind: "videos",
  platform: "YouTube",
  publishedAt: at,
  title,
  url: `https://www.youtube.com/watch?v=${id}`,
  vertical: false,
});

const withRule = (patch: Partial<VideoBotRule> = {}): Site => {
  const site = getTemplate("portal-noticias")?.site as Site;
  const target = videoPlaceOptions(site).posts[0]?.value ?? "";
  return writeVideoBot(site, {
    rules: [
      {
        id: "r1",
        kind: "videos",
        layout: "full",
        on: true,
        since: "2026-11-28T12:00:00.000Z",
        status: "draft",
        target,
        withText: true,
        ...patch,
      },
    ],
    seen: [],
  });
};

const NEW1 = video("AAAAAAAAAAA", "2026-11-28T13:00:00Z", "Primeiro");
const NEW2 = video("BBBBBBBBBBB", "2026-11-28T14:00:00Z", "Segundo");
const OLD = video("CCCCCCCCCCC", "2026-11-27T10:00:00Z", "Antigo");

describe("robô de vídeos", () => {
  test("só os vídeos depois da regra viram notícia, o mais novo no topo, marcados como do robô", () => {
    const res = runVideoBot(withRule(), { videos: [NEW2, NEW1, OLD] });
    expect(res.added.map(a => a.title)).toEqual(["Primeiro", "Segundo"]);
    expect(res.site.posts[0]?.title).toBe("Segundo");
    expect(res.site.posts[0]?.status).toBe("draft");
    expect(res.site.posts[0]?.origem?.pdc).toBe("video:BBBBBBBBBBB");
    expect(res.site.posts.some(p => p.title === "Antigo")).toBe(false);
    expect(siteSchema.safeParse(res.site).success).toBe(true);
  });

  test("regra de publicar direto cria a notícia publicada", () => {
    const res = runVideoBot(withRule({ status: "published" }), { videos: [NEW1] });
    expect(res.added[0]?.status).toBe("published");
    expect(res.site.posts[0]?.status).toBe("published");
  });

  test("o mesmo vídeo nunca entra duas vezes, nem depois de a notícia ser apagada", () => {
    const first = runVideoBot(withRule(), { videos: [NEW1] });
    expect(runVideoBot(first.site, { videos: [NEW1] }).added).toHaveLength(0);
    const removed = { ...first.site, posts: first.site.posts.filter(p => !p.origem) };
    expect(runVideoBot(removed, { videos: [NEW1] }).added).toHaveLength(0);
  });

  test("sem o histórico no tema (editor salvou por cima), a notícia já criada ainda impede repetir", () => {
    const first = runVideoBot(withRule(), { videos: [NEW1] });
    const theme = readVideoBot(first.site.theme);
    const stale = writeVideoBot(first.site, { ...theme, seen: [] });
    expect(runVideoBot(stale, { videos: [NEW1] }).added).toHaveLength(0);
  });

  test("regra pausada não faz nada", () => {
    expect(runVideoBot(withRule({ on: false }), { videos: [NEW1] }).added).toHaveLength(0);
  });

  test("guarda a última novidade para o editor mostrar", () => {
    const res = runVideoBot(withRule(), { videos: [NEW1] }, new Date("2026-11-28T15:00:00Z"));
    expect(readVideoBot(res.site.theme).last).toEqual({
      added: ["Primeiro"],
      at: "2026-11-28T15:00:00.000Z",
    });
  });
});
