import { describe, expect, test } from "bun:test";
import {
  channelVideoFeed,
  linkVideo,
  parseChannelVideos,
  parseYoutubeApiPage,
  videoKey,
  videoPlatform,
  youtubeApiPlaylistUrl,
} from "./channel-videos.js";

const CH = "UCBR8-60-B28hp2BmDPdntcQ";

const entry = (id: string, title: string, description = "") => `<entry>
  <yt:videoId>${id}</yt:videoId>
  <title>${title}</title>
  <published>2026-11-24T01:43:08+00:00</published>
  <media:group><media:description>${description}</media:description></media:group>
</entry>`;

describe("listas do canal", () => {
  test("cada aba usa a lista automática do YouTube", () => {
    expect(channelVideoFeed(CH, "videos")).toContain("playlist_id=UULFBR8-60-B28hp2BmDPdntcQ");
    expect(channelVideoFeed(CH, "shorts")).toContain("playlist_id=UUSHBR8-60-B28hp2BmDPdntcQ");
    expect(channelVideoFeed(CH, "lives")).toContain("playlist_id=UULVBR8-60-B28hp2BmDPdntcQ");
  });

  test("lê título, data, descrição e monta o link certo de cada tipo", () => {
    const xml = `<feed>${entry("Gn_qE3PJYDk", "Live &amp; show", "Linha 1\n\nLinha 2")}${entry("GGProxIvLkk", "Short")}</feed>`;
    const [video] = parseChannelVideos(xml, "lives");
    expect(video).toMatchObject({
      description: "Linha 1\n\nLinha 2",
      kind: "lives",
      publishedAt: "2026-11-24T01:43:08+00:00",
      title: "Live & show",
      url: "https://www.youtube.com/watch?v=Gn_qE3PJYDk",
      vertical: false,
    });
    const shorts = parseChannelVideos(xml, "shorts");
    expect(shorts[1]?.url).toBe("https://www.youtube.com/shorts/GGProxIvLkk");
    expect(shorts[1]?.vertical).toBe(true);
    expect(shorts[1]?.image).toBe("https://i.ytimg.com/vi/GGProxIvLkk/hqdefault.jpg");
  });
});

describe("links colados", () => {
  test("reconhece as plataformas que o site toca", () => {
    expect(videoPlatform("https://youtu.be/dQw4w9WgXcQ")).toBe("YouTube");
    expect(videoPlatform("https://www.tiktok.com/@a/video/7234567890123456789")).toBe("TikTok");
    expect(videoPlatform("https://www.instagram.com/reel/Cabc123/")).toBe("Instagram");
    expect(videoPlatform("https://www.facebook.com/watch?v=123")).toBe("Facebook");
    expect(videoPlatform("https://vimeo.com/123456789")).toBe("Vimeo");
    expect(videoPlatform("https://exemplo.com/video.mp4")).toBe("Arquivo de vídeo");
    expect(videoPlatform("https://x.com/a/status/1")).toBeNull();
    expect(videoPlatform("https://exemplo.com/foto.jpg")).toBeNull();
  });

  test("Reels, TikTok e Shorts são em pé; YouTube traz a capa", () => {
    expect(linkVideo("https://www.instagram.com/reel/Cabc123/")?.vertical).toBe(true);
    expect(linkVideo("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.vertical).toBe(true);
    expect(linkVideo("https://youtu.be/dQw4w9WgXcQ")?.image).toBe(
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    );
    expect(linkVideo("https://vimeo.com/123456789")?.image).toBe("");
  });

  test("o mesmo vídeo em links diferentes é o mesmo vídeo", () => {
    expect(videoKey("https://youtu.be/dQw4w9WgXcQ")).toBe(
      videoKey("https://www.youtube.com/shorts/dQw4w9WgXcQ")
    );
    expect(videoKey("https://www.facebook.com/watch?v=1")).not.toBe(
      videoKey("https://www.facebook.com/watch?v=2")
    );
    expect(videoKey("https://www.instagram.com/reel/Cabc123/?igsh=x")).toBe(
      "https://www.instagram.com/reel/Cabc123"
    );
  });
});

describe("API oficial do YouTube (todos os vídeos, em páginas)", () => {
  test("pede a lista certa, 24 por vez, com a página seguinte", () => {
    const url = new URL(youtubeApiPlaylistUrl(CH, "lives", "CHAVE", "PAG2"));
    expect(url.searchParams.get("playlistId")).toBe("UULVBR8-60-B28hp2BmDPdntcQ");
    expect(url.searchParams.get("maxResults")).toBe("24");
    expect(url.searchParams.get("pageToken")).toBe("PAG2");
  });

  test("lê a página: capa maior, data do vídeo, total e próxima; privado fica de fora", () => {
    const page = parseYoutubeApiPage(
      {
        items: [
          {
            contentDetails: { videoId: "Gn_qE3PJYDk", videoPublishedAt: "2026-11-24T01:43:08Z" },
            snippet: {
              description: "Desc",
              thumbnails: {
                high: { url: "https://i.ytimg.com/vi/Gn_qE3PJYDk/hqdefault.jpg" },
                maxres: { url: "https://i.ytimg.com/vi/Gn_qE3PJYDk/maxresdefault.jpg" },
              },
              title: "Vídeo A",
            },
            status: { privacyStatus: "public" },
          },
          {
            contentDetails: { videoId: "xxxxxxxxxxx" },
            snippet: { title: "Private video" },
            status: { privacyStatus: "private" },
          },
        ],
        nextPageToken: "PAG2",
        pageInfo: { totalResults: 312 },
      },
      "videos"
    );
    expect(page.next).toBe("PAG2");
    expect(page.total).toBe(312);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.image).toContain("maxresdefault");
    expect(page.items[0]?.publishedAt).toBe("2026-11-24T01:43:08Z");
  });
});
