import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  parsePexels,
  parseUnsplash,
  searchStock,
  stockRequest,
  stockSources,
  unsplashTrackUrl,
} from "./stock-photos";

const pexels = {
  next_page: "https://api.pexels.com/v1/search?page=2",
  photos: [
    {
      alt: "Mulher no notebook",
      id: 7,
      photographer: "Ana",
      photographer_url: "https://www.pexels.com/@ana",
      src: {
        medium: "https://images.pexels.com/photos/7/a.jpeg?h=350",
        original: "https://images.pexels.com/photos/7/a.jpeg",
      },
      url: "https://www.pexels.com/photo/7/",
    },
    // Endereço de outro servidor: fora.
    {
      id: 8,
      src: { medium: "https://x.com/a.jpg", original: "https://x.com/a.jpg" },
    },
  ],
};
const TRACK = "https://api.unsplash.com/photos/abc-1_x/download?ixid=M3w";
const unsplash = {
  results: [
    {
      alt_description: null,
      description: "Escritório",
      id: "abc-1_x",
      links: { download_location: TRACK },
      urls: {
        raw: "https://images.unsplash.com/photo-1?ixid=M3w&ixlib=rb-4.0.3",
        small: "https://images.unsplash.com/photo-1?w=400",
      },
      user: { links: { html: "https://unsplash.com/@bia" }, name: "Bia" },
    },
  ],
  total_pages: 2,
};

describe("respostas dos bancos de fotos", () => {
  test("Pexels: largura do site, crédito e próxima página", () => {
    const { items, more } = parsePexels(pexels);
    expect(more).toBe(true);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      author: "Ana",
      authorUrl: "https://www.pexels.com/@ana",
      title: "Mulher no notebook",
      url: "https://images.pexels.com/photos/7/a.jpeg?auto=compress&cs=tinysrgb&w=1600",
    });
  });

  test("Unsplash: mantém o endereço e o ixid deles, com crédito e aviso de uso", () => {
    const { items, more } = parseUnsplash(unsplash, 1);
    expect(more).toBe(true);
    expect(parseUnsplash(unsplash, 2).more).toBe(false);
    const url = new URL(items[0]?.url ?? "");
    expect(url.host).toBe("images.unsplash.com");
    expect(url.searchParams.get("ixid")).toBe("M3w");
    expect(url.searchParams.get("w")).toBe("1600");
    expect(items[0]?.authorUrl).toContain("https://unsplash.com/@bia?utm_");
    expect(items[0]?.track).toBe(TRACK);
  });

  test("resposta estranha vira lista vazia", () => {
    for (const v of [null, {}, { photos: "x" }, { results: [{}] }]) {
      expect(parsePexels(v).items).toEqual([]);
      expect(parseUnsplash(v, 1).items).toEqual([]);
    }
  });
});

test("o aviso de uso só vai para a API do Unsplash (a chave vai junto)", () => {
  expect(unsplashTrackUrl(TRACK)).toBe(TRACK);
  for (const bad of [
    "https://evil.com/photos/a/download",
    "http://api.unsplash.com/photos/a/download",
    "https://api.unsplash.com.evil.com/photos/a/download",
    "https://api.unsplash.com/me",
    null,
  ])
    expect(unsplashTrackUrl(bad)).toBeNull();
});

test("sem texto, as fotos em alta; com texto, a busca", () => {
  expect(stockRequest("pexels", "", 1, "k").url).toContain("/v1/curated?");
  expect(stockRequest("pexels", "praia", 2, "k").url).toContain("locale=pt-BR");
  const u = stockRequest("unsplash", "praia", 1, "k");
  expect(u.url).toContain("/search/photos?");
  expect(u.headers.Authorization).toBe("Client-ID k");
  expect(u.url).not.toContain("Client-ID");
});

describe("chaves, cache e limite", () => {
  const before = { ...process.env };
  const realFetch = globalThis.fetch;
  let calls = 0;
  let status = 200;
  beforeEach(() => {
    calls = 0;
    status = 200;
    process.env.PEXELS_API_KEY = "chave";
    process.env.UNSPLASH_ACCESS_KEY = "";
    globalThis.fetch = (async () => {
      calls++;
      return Response.json(pexels, { status });
    }) as unknown as typeof fetch;
  });
  afterEach(() => {
    process.env = { ...before };
    globalThis.fetch = realFetch;
  });

  test("banco sem chave só aparece para o admin, e a chave nunca sai", () => {
    expect(stockSources(false).map(s => s.id)).toEqual(["pexels"]);
    const all = stockSources(true);
    expect(all[1]).toMatchObject({
      missing: "UNSPLASH_ACCESS_KEY",
      ready: false,
    });
    expect(JSON.stringify(all)).not.toContain("chave");
  });

  test("a mesma busca não gasta o limite de novo", async () => {
    await searchStock("pexels", "Praia  linda", 1);
    await searchStock("pexels", " praia linda ", 1);
    expect(calls).toBe(1);
  });

  test("limite estourado avisa e não fica guardado", async () => {
    status = 429;
    await expect(searchStock("pexels", "montanha", 1)).rejects.toThrow(
      "limite de buscas"
    );
    status = 200;
    expect((await searchStock("pexels", "montanha", 1)).items).toHaveLength(1);
  });

  test("sem chave, a busca nem sai", async () => {
    await expect(searchStock("unsplash", "x", 1)).rejects.toThrow(
      "não está ligado"
    );
    expect(calls).toBe(0);
  });
});
