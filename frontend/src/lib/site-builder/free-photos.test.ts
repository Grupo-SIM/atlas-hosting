import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { parseCommons, photoTerms, searchFreePhotos } from "./free-photos";
import { knownTerms, mainWords, plain } from "./photo-terms";

const FILES = "https://upload.wikimedia.org/wikipedia/commons";
const photo = (pageid: number, index: number, width = 5000, host = FILES) => ({
  imageinfo: [
    {
      descriptionurl: `https://commons.wikimedia.org/wiki/File:${pageid}.jpg`,
      thumburl: `${host}/thumb/a/ab/${pageid}.jpg/330px-${pageid}.jpg?utm_source=x`,
      url: `${host}/a/ab/${pageid}.jpg`,
      width,
    },
  ],
  index,
  pageid,
  title: `File:Cup of coffee ${pageid} (Unsplash).jpg`,
});

describe("resposta do Commons", () => {
  test("ordem da busca, tamanho do site e título limpo", () => {
    const { items, more } = parseCommons({
      continue: { gsroffset: 30 },
      query: { pages: [photo(2, 2, 1500), photo(1, 1)] },
    });
    expect(more).toBe(true);
    expect(items.map(p => p.id)).toEqual(["1", "2"]);
    expect(items[0]).toEqual({
      authorUrl: "https://commons.wikimedia.org/wiki/File:1.jpg",
      id: "1",
      thumb: `${FILES}/thumb/a/ab/1.jpg/330px-1.jpg`,
      title: "Cup of coffee 1",
      url: `${FILES}/thumb/a/ab/1.jpg/1920px-1.jpg`,
    });
    // Menor que a largura do site: a original.
    expect(items[1]?.url).toBe(`${FILES}/a/ab/2.jpg`);
  });

  test("nudez fica fora, pela categoria ou pelo título", () => {
    const by = (title: string) => ({
      ...photo(4, 1),
      categories: [{ title }],
    });
    const left = (p: object) => parseCommons({ query: { pages: [p] } }).items;
    expect(left(by("Category:Front views of nude women"))).toEqual([]);
    expect(left({ ...photo(4, 1), title: "File:Topless.jpg" })).toEqual([]);
    expect(left(by("Category:Same-sex couples"))).toHaveLength(1);
  });

  test("números do arquivo saem do título", () => {
    const named = (title: string) =>
      parseCommons({ query: { pages: [{ ...photo(5, 1), title }] } }).items[0]
        ?.title;
    expect(named("File:Computer-1149148 1920.jpg")).toBe("Computer");
    expect(named("File:Meadow-338211.jpg")).toBe("Meadow");
    expect(named("File:Praia 2016-08-20 (Unsplash).jpg")).toBe("Praia");
    expect(named("File:Rua 25 de Março.jpg")).toBe("Rua 25 de Março");
  });

  test("endereço de outro servidor e resposta estranha ficam fora", () => {
    const bad = photo(3, 1, 5000, "https://wikimedia.org.evil.com");
    expect(parseCommons({ query: { pages: [bad] } }).items).toEqual([]);
    for (const v of [null, {}, { query: { pages: "x" } }])
      expect(parseCommons(v)).toEqual({ items: [], more: false });
  });
});

describe("termos em português", () => {
  test("acento, plural e feminino acham a mesma palavra", () => {
    expect(knownTerms("Reunião")).toEqual(knownTerms("reuniões"));
    expect(knownTerms("academia")?.[0]).toBe("gym");
    expect(knownTerms("médicas")).toEqual(knownTerms("médico"));
    expect(knownTerms("Construção  Civil")?.[0]).toBe("construction");
    expect(knownTerms("imóveis")).toEqual(knownTerms("imóvel"));
    expect(knownTerms("constructor")).toBeNull();
  });
  test("comandos da busca não passam", () => {
    expect(plain('-nude OR incategory:"x"|y')).toBe("nude or incategory x y");
    expect(mainWords("mulher no computador")).toEqual(["mulher", "computador"]);
  });
});

describe("busca", () => {
  const realFetch = globalThis.fetch;
  let urls: URL[] = [];
  let status = 200;
  beforeEach(() => {
    urls = [];
    status = 200;
    globalThis.fetch = (async (input: string) => {
      const url = new URL(input);
      urls.push(url);
      return Response.json(
        url.hostname === "www.wikidata.org"
          ? { search: [{ label: "Tulipa" }, { label: "tulip" }] }
          : { query: { pages: [photo(1, 1), photo(urls.length + 1, 2)] } },
        { status }
      );
    }) as unknown as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });
  const asked = () => urls.map(u => u.searchParams.get("gsrsearch") ?? "");

  test("no máximo 3 pedidos, só fotos livres, sem repetir foto nem busca", async () => {
    const { items } = await searchFreePhotos("café", 1);
    expect(urls.length).toBeLessThanOrEqual(3);
    for (const s of asked()) {
      expect(s).toStartWith("coffee ");
      expect(s).toContain("haslicense:unrestricted");
    }
    expect(new Set(items.map(p => p.id)).size).toBe(items.length);
    const before = urls.length;
    await searchFreePhotos(" Café ", 1);
    expect(urls.length).toBe(before);
  });

  test("palavra fora do dicionário é traduzida (coisa comum, não nome próprio)", async () => {
    expect(await photoTerms("tulipa")).toEqual(["tulip"]);
    expect(await photoTerms("mulher com tulipa")).toEqual([
      "woman tulip",
      "woman",
    ]);
  });

  test("sem texto, uma mostra; página 2 pula a primeira", async () => {
    expect((await searchFreePhotos("", 2)).items.length).toBeGreaterThan(0);
    expect(urls.every(u => u.searchParams.get("gsroffset") === "30")).toBe(
      true
    );
  });

  test("limite estourado avisa e não fica guardado", async () => {
    status = 429;
    await expect(searchFreePhotos("pizza", 1)).rejects.toThrow(
      "Muitas buscas seguidas"
    );
    status = 200;
    expect((await searchFreePhotos("pizza", 1)).items.length).toBeGreaterThan(
      0
    );
  });
});
