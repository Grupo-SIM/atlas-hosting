import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { runAiTool } from "../ai/tools.js";
import type { Block, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import {
  getTemplate,
  listAdminTemplates,
  listTemplates,
} from "../templates/index.js";
import {
  type AutoVideoSpec,
  autoFeedItems,
  withAutoVideos,
} from "./auto-videos.js";
import { hasAutoVideos, listBlockDefinitions } from "./registry.js";

const CH = "UCX6OQ3DkcsbYNE6H8uQQuVA";
const ID = "AUTOvid0001";
const video = (id: string) => ({
  image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  title: `Vídeo ${id}`,
  url: `https://www.youtube.com/watch?v=${id}`,
});
const auto = (ids: string[], kind = "videos") => ({
  auto: "yes",
  channel: { id: CH, input: "@canal", name: "Canal" },
  count: 6,
  feed: {
    at: "2026-12-10T10:00:00Z",
    channel: CH,
    items: ids.map(video),
    kind,
  },
  kind,
});

/** Todo bloco de vídeo dos templates (um player, uma capa com play ou uma lista de vídeos). */
const VIDEO_BLOCKS = [
  "acHero",
  "acVideo",
  "afVideoSplit",
  "cfHero",
  "cmVideo",
  "cpVideo",
  "ctHero",
  "cvExplore",
  "cvHero",
  "cvStory",
  "ddSidebar",
  "gmHero",
  "kitVideoList",
  "kitVideoShowcase",
  "mkVideo",
  "mrVsl",
  "olVideo",
  "pgHero",
  "rvPain",
  "siHero",
  "siVideoCarousel",
  "svHowWeWork",
  "svProjects",
  "videoGrid",
  "vmMethod",
];

const withAuto = listBlockDefinitions().filter(d => d.autoVideo);

describe("vídeo automático: parte pura", () => {
  const one: AutoVideoSpec = { cover: "poster", url: "videoUrl" };
  const list: AutoVideoSpec = {
    item: v => ({ thumb: v.image, video: v.url }),
    list: "items",
    max: 4,
  };

  test("um vídeo: o mais recente do canal no lugar do link e da capa", () => {
    const p = { ...auto(["aaaaaaaaaaa", "bbbbbbbbbbb"]), poster: "minha.jpg" };
    expect(withAutoVideos(one, { ...p, videoUrl: "manual" })).toMatchObject({
      poster: "https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg",
      videoUrl: "https://www.youtube.com/watch?v=aaaaaaaaaaa",
    });
  });

  test("lista: até `count`, nunca passando do máximo do bloco", () => {
    const ids = ["a", "b", "c", "d", "e", "f"].map(c => c.repeat(11));
    const out = withAutoVideos(list, { ...auto(ids), count: 2 });
    expect((out.items as unknown[]).length).toBe(2);
    const many = withAutoVideos(list, { ...auto(ids), count: 12 });
    expect((many.items as unknown[]).length).toBe(4);
  });

  test("manual, sem canal ou com o guardado de outro canal/tipo: fica o colado à mão", () => {
    const p = { ...auto([ID]), videoUrl: "manual" };
    expect(withAutoVideos(one, { ...p, auto: "no" }).videoUrl).toBe("manual");
    expect(autoFeedItems({ ...p, channel: { id: "" } })).toBeNull();
    expect(autoFeedItems({ ...p, kind: "shorts" })).toBeNull();
    expect(
      autoFeedItems({ ...p, feed: { ...p.feed, channel: "UCoutro" } })
    ).toBeNull();
    expect(autoFeedItems({ ...p, feed: { ...p.feed, items: [] } })).toBeNull();
  });
});

describe("vídeo automático em todo bloco de vídeo", () => {
  test("todos os blocos de vídeo dos templates têm o automático", () => {
    expect(withAuto.map(d => d.type).sort()).toEqual(VIDEO_BLOCKS);
    expect(hasAutoVideos("hubVideos")).toBe(true);
    expect(hasAutoVideos("text")).toBe(false);
  });

  test("painel: switch, canal e detalhes fixos no topo; o manual só no desligado", () => {
    for (const def of withAuto) {
      const spec = def.autoVideo as AutoVideoSpec;
      const [sw, channel, details] = def.fields;
      expect([sw?.key, channel?.key, details?.key]).toEqual([
        "auto",
        "channel",
        "autoDetails",
      ]);
      expect([sw?.pin, channel?.pin, details?.pin]).toEqual([true, true, true]);
      const manual = "list" in spec ? spec.list : spec.url;
      // O campo manual existe no schema (a Igreja usa o vídeo do tema: o bloco só guarda o do canal).
      expect(manual in def.defaults).toBe(true);
      const field = def.fields.find(f => f.key === manual);
      if (field) expect(field.showWhen).toEqual({ equals: "no", key: "auto" });
      expect(def.defaults.auto).toBe("no");
      // Quantos mostrar: só nas listas.
      expect("count" in def.defaults).toBe("list" in spec);
    }
  });

  test("lista: cada vídeo do canal vira um item válido do bloco", () => {
    for (const def of withAuto) {
      const spec = def.autoVideo as AutoVideoSpec;
      if (!("list" in spec)) continue;
      const item = spec.item(video(ID));
      const parsed = def.schema.safeParse({
        ...def.defaults,
        [spec.list]: [item],
      });
      expect(parsed.success).toBe(true);
      expect(
        (parsed.data as Record<string, unknown[]>)[spec.list]?.[0]
      ).toMatchObject(item);
    }
  });

  /** Template, página e bloco de cada tipo (o primeiro template que usa o bloco). */
  const where = (type: string) => {
    for (const meta of [...listTemplates(), ...listAdminTemplates()]) {
      const site = structuredClone(getTemplate(meta.id)?.site) as Site;
      const walk = (blocks: Block[]): Block | undefined => {
        for (const b of blocks) {
          if (b.type === type) return b;
          const inner = walk(b.children ?? []);
          if (inner) return inner;
        }
      };
      for (const page of site.pages) {
        const block = walk(page.blocks);
        if (block)
          return { block, path: page.slug ? `/${page.slug}/` : "/", site };
      }
      const block = walk([...(site.header ?? []), ...(site.footer ?? [])]);
      if (block) return { block, path: "/", site };
    }
    // Bloco da biblioteca de elementos (nenhum template usa): entra na página inicial de um template.
    const site = structuredClone(getTemplate("areaflix")?.site) as Site;
    const block: Block = { id: "auto-x", props: {}, type };
    site.pages.find(p => p.slug === "")?.blocks.push(block);
    return { block, path: "/", site };
  };

  const html = async (site: Site, path: string) => {
    const { prelude } = await prerender(
      createElement(SiteRenderer, {
        mode: "edit",
        path,
        site,
        skipFonts: true,
        skipFxRuntime: true,
      })
    );
    return new Response(prelude).text();
  };

  for (const type of VIDEO_BLOCKS) {
    test(`${type}: ligado, o template mostra o vídeo do canal`, async () => {
      const found = where(type);
      expect(await html(found.site, found.path)).not.toContain(ID);
      Object.assign(found.block.props, auto([ID]));
      expect(await html(found.site, found.path)).toContain(ID);
    });
  }
});

describe("IA: video_automatico", () => {
  const site = () => {
    const s = structuredClone(getTemplate("areaflix")?.site) as Site;
    s.theme = {
      ...s.theme,
      videoChannel: JSON.stringify({ id: CH, input: "@canal", name: "Canal" }),
    };
    return s;
  };

  test("lista os blocos de vídeo e liga todos com o canal do site", () => {
    const s = site();
    const before = runAiTool(s, "lugares_de_video").result as {
      blocos_de_video: { automatico: boolean; id: string; nome: string }[];
    };
    expect(before.blocos_de_video.length).toBeGreaterThan(0);
    expect(before.blocos_de_video.every(b => !b.automatico)).toBe(true);
    const on = runAiTool(s, "video_automatico", { ligar: true });
    expect(on.result).toEqual({ sem_canal: [] });
    const after = runAiTool(on.site, "lugares_de_video").result as {
      blocos_de_video: { automatico: boolean; canal: string }[];
    };
    expect(after.blocos_de_video.every(b => b.automatico)).toBe(true);
    expect(after.blocos_de_video[0]?.canal).toBe("Canal");
  });

  test("id que não é bloco de vídeo: erro, nada muda", () => {
    expect(() =>
      runAiTool(site(), "video_automatico", {
        ids: ["nao-existe"],
        ligar: true,
      })
    ).toThrow("Bloco de vídeo não encontrado");
  });
});
