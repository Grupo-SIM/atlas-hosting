import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { getBlockDefinition } from "./registry.js";
import {
  CONNECT_SOURCES,
  parseYoutubeFeed,
  SHORT_SOURCE_HELP,
  SHORT_SOURCES,
  shortFeedStale,
  youtubeShortsFeeds,
} from "./short-sources.js";

const CH = "UCX6OQ3DkcsbYNE6H8uQQuVA";

describe("plataformas do Vídeos curtos", () => {
  test("toda opção tem o 'Como funciona' e as que precisam de conexão dizem o que fazer", () => {
    for (const s of SHORT_SOURCES)
      expect(SHORT_SOURCE_HELP[s].length).toBeGreaterThan(40);
    expect(SHORT_SOURCE_HELP.instagram).toContain("conta profissional");
    expect(SHORT_SOURCE_HELP.facebook).toContain("Página");
    expect(SHORT_SOURCE_HELP.tiktok).toContain("login do TikTok");
    expect(SHORT_SOURCE_HELP.capcut).toContain("exporte");
    expect(SHORT_SOURCE_HELP.youtube).toContain("sem conta");
    expect(CONNECT_SOURCES).toEqual(["instagram", "tiktok", "facebook"]);
  });

  test("feed só de Shorts primeiro, depois o do canal", () => {
    expect(youtubeShortsFeeds(CH)).toEqual([
      "https://www.youtube.com/feeds/videos.xml?playlist_id=UUSHX6OQ3DkcsbYNE6H8uQQuVA",
      `https://www.youtube.com/feeds/videos.xml?channel_id=${CH}`,
    ]);
  });

  test("lê o feed RSS: id, título (com entidades) e capa vertical", () => {
    const xml =
      "<feed><title>Canal</title><entry><yt:videoId>dnbLdUyozKM</yt:videoId><title>Ganhe &amp; leve &#39;tudo&#39;</title></entry><entry><yt:videoId>WjCH5JUNzao</yt:videoId><title>Outro</title></entry></feed>";
    expect(parseYoutubeFeed(xml)).toEqual([
      {
        image: "https://i.ytimg.com/vi/dnbLdUyozKM/oardefault.jpg",
        title: "Ganhe & leve 'tudo'",
        video: "https://www.youtube.com/shorts/dnbLdUyozKM",
      },
      {
        image: "https://i.ytimg.com/vi/WjCH5JUNzao/oardefault.jpg",
        title: "Outro",
        video: "https://www.youtube.com/shorts/WjCH5JUNzao",
      },
    ]);
    expect(parseYoutubeFeed(xml, 1)).toHaveLength(1);
    expect(parseYoutubeFeed("<feed></feed>")).toEqual([]);
  });

  test("quando buscar de novo: canal novo, nada guardado ou mais de 6 h", () => {
    const now = Date.parse("2026-11-23T12:00:00Z");
    expect(shortFeedStale(undefined, CH, now)).toBe(true);
    expect(
      shortFeedStale(
        { at: "2026-11-23T11:00:00Z", channel: "UCoutro" },
        CH,
        now
      )
    ).toBe(true);
    expect(
      shortFeedStale({ at: "2026-11-23T11:00:00Z", channel: CH }, CH, now)
    ).toBe(false);
    expect(
      shortFeedStale({ at: "2026-11-23T05:00:00Z", channel: CH }, CH, now)
    ).toBe(true);
    expect(shortFeedStale(undefined, "", now)).toBe(false);
  });
});

describe("bloco Vídeos curtos", () => {
  const def = getBlockDefinition("shortVideos");
  const render = (
    props: Record<string, unknown>,
    mode: "edit" | "view" = "view"
  ) => {
    const site = structuredClone(getTemplate("portal-noticias")!.site);
    site.pages = [
      {
        blocks: [
          {
            id: "sv",
            props: { ...def!.defaults, ...props },
            type: "shortVideos",
          },
        ],
        id: "p",
        slug: "",
        status: "published",
        title: "Início",
      },
    ];
    return renderToStaticMarkup(
      createElement(SiteRenderer, { mode, path: "/", site })
    );
  };
  const manual = [
    {
      duration: "",
      image: "https://exemplo.com/capa.webp",
      title: "Manual",
      url: "#",
      video: "https://www.tiktok.com/@a/video/6718335390845095173",
    },
  ];
  const feed = {
    at: new Date().toISOString(),
    channel: CH,
    items: [
      {
        image: "https://i.ytimg.com/vi/dnbLdUyozKM/oardefault.jpg",
        title: "Do canal",
        video: "https://www.youtube.com/shorts/dnbLdUyozKM",
      },
    ],
  };

  test("YouTube: mostra os vídeos do canal com capa, e não os manuais", () => {
    const html = render({
      channel: { id: CH, input: "@x", name: "X" },
      feed,
      items: manual,
      source: "youtube",
    });
    expect(html).toContain("Do canal");
    expect(html).toContain("oardefault.jpg");
    expect(html).toContain("youtube-nocookie.com/embed/dnbLdUyozKM");
    expect(html).not.toContain("Manual");
  });

  test("YouTube sem feed ainda: os manuais; no editor, o aviso", () => {
    expect(
      render({ channel: { id: CH }, items: manual, source: "youtube" })
    ).toContain("Manual");
    expect(
      render({ channel: { id: CH }, items: manual, source: "youtube" }, "edit")
    ).toContain("Buscando os últimos Shorts");
    expect(render({ items: [], source: "youtube" }, "edit")).toContain(
      "Escolha o canal"
    );
    expect(render({ items: [], source: "youtube" })).not.toContain(
      `class="sb-shorts-track"`
    );
  });

  test("Instagram/TikTok/Facebook sem conexão: os vídeos colados, e no editor o aviso de conectar", () => {
    for (const source of ["instagram", "tiktok", "facebook"]) {
      expect(render({ items: manual, source })).toContain("Manual");
      expect(render({ items: manual, source })).not.toContain("falta conectar");
      expect(render({ items: manual, source }, "edit")).toContain(
        "falta conectar a conta"
      );
    }
  });

  test("link do TikTok vira o player oficial ao clicar", () => {
    expect(render({ items: manual, source: "manual" })).toContain(
      'data-reel="https://www.tiktok.com/player/v1/6718335390845095173'
    );
  });

  test("bloco antigo (sem source) continua igual", () => {
    expect(render({ items: manual })).toContain("Manual");
  });
});
