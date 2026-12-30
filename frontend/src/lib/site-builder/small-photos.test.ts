import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import type { StaticSiteFile } from "./deploySite";
import { smallPhotos, withSmallPhotos } from "./small-photos";

const URL_OF = (key: string) =>
  `https://link.storjshare.io/s/acesso/atlas/${key}?wrap=0`;
const img = (src: string, px = 80) =>
  `<a><img alt="" loading="lazy" data-sb-px="${px}" src="${src}"/>Ana</a>`;
const photo = (width: number, height: number) =>
  sharp({ create: { background: "#a53", channels: 3, height, width } })
    .webp()
    .toBuffer();

describe("fotos pequenas nítidas na publicação", () => {
  test("uma versão por tipo de tela, pelo lado menor", async () => {
    const set = await smallPhotos(await photo(1600, 1200), 80);
    expect(set?.photos.map(p => p.side)).toEqual([80, 100, 120, 160, 240]);
    const meta = await sharp(set?.photos[0]?.body).metadata();
    expect([meta.width, meta.height]).toEqual([107, 80]);
  });

  test("nunca aumenta: foto pequena fica como está", async () => {
    expect(await smallPhotos(await photo(70, 70), 80)).toBeNull();
    const set = await smallPhotos(await photo(130, 130), 80);
    expect(set?.photos.map(p => p.side)).toEqual([80, 100, 120]);
  });

  test("troca só as marcadas do nosso bucket; lê cada foto uma vez", async () => {
    const mine = URL_OF("site-builder/library/u/ana.webp");
    const files: StaticSiteFile[] = [
      { content: img(mine) + img("https://x.com/a.jpg"), path: "index.html" },
      { content: `${img(mine)}<img src="${mine}"/>`, path: "b/index.html" },
      { content: "body{}", path: "_sb/site.css" },
    ];
    const body = await photo(1000, 1200);
    let reads = 0;
    const out = await withSmallPhotos(files, "atlas", async () => {
      reads++;
      return body;
    });
    expect(reads).toBe(1);
    expect(out).toHaveLength(3 + 5);
    const [home, page] = out.map(f => String(f.content));
    expect(home).toContain('sizes="auto, 80px" srcset="/_sb/foto-');
    expect(home).toContain(`${mine} 1000w" src="${mine}"`);
    expect(home).toContain(img("https://x.com/a.jpg"));
    expect(page?.endsWith(`<img src="${mine}"/>`)).toBe(true);
    // Todo arquivo citado existe.
    for (const [, path] of (home ?? "").matchAll(/\/(_sb\/foto-\S+) \d+w/g))
      expect(out.some(f => f.path === path)).toBe(true);
  });

  test("sem conseguir ler, a página sai como era", async () => {
    const files = [
      { content: img(URL_OF("site-builder/some.webp")), path: "index.html" },
      { content: img(URL_OF("site-builder/ruim.webp")), path: "c/index.html" },
    ];
    const read = async (key: string) =>
      key.includes("ruim") ? Buffer.from("nada") : null;
    expect(await withSmallPhotos(files, "atlas", read)).toEqual(files);
  });
});
