import { describe, expect, test } from "bun:test";
import {
  libraryKey,
  libraryPrefix,
  ownsKey,
  parseLibraryKey,
  slugName,
} from "./media-library";

const A = "0a1b2c3d-1111-4222-8333-444455556666";
const B = "9f8e7d6c-1111-4222-8333-444455556666";
const NOW = Date.UTC(2026, 10, 23, 12, 0, 0);

describe("biblioteca de mídias", () => {
  test("cada conta tem a própria pasta", () => {
    expect(libraryPrefix(A)).toBe(`site-builder/library/${A}/`);
    expect(() => libraryPrefix("../outra")).toThrow();
  });

  test("slugName tira acento, símbolo e extensão", () => {
    expect(slugName("Promoção de Verão!! (final).PNG")).toBe(
      "promocao-de-verao-final"
    );
    expect(slugName("???.jpg")).toBe("arquivo");
    expect(slugName(`${"a".repeat(80)}.mp4`)).toHaveLength(60);
  });

  test("a chave guarda data, nome e tipo, e a lista lê de volta", () => {
    const key = libraryKey(
      A,
      "Fachada da Loja.jpeg",
      "webp",
      NOW,
      "4f9c-2d1e-aa"
    );
    expect(key).toBe(
      `site-builder/library/${A}/${NOW}-4f9c2d1eaa-fachada-da-loja.webp`
    );
    expect(parseLibraryKey(key)).toEqual({
      at: "2026-11-23T12:00:00.000Z",
      kind: "image",
      name: "fachada da loja",
    });
    expect(
      parseLibraryKey(libraryKey(A, "clip.mp4", "mp4", NOW, "abc"))?.kind
    ).toBe("video");
    expect(parseLibraryKey("site-builder/abc.webp")).toBeNull();
    expect(parseLibraryKey(`site-builder/library/${A}/x.exe`)).toBeNull();
  });

  test("ownsKey: só arquivos da pasta da própria conta", () => {
    const key = libraryKey(A, "foto.png", "webp", NOW, "abc");
    expect(ownsKey(A, key)).toBe(true);
    expect(ownsKey(B, key)).toBe(false);
    expect(ownsKey(A, `site-builder/library/${A}/../${B}/x.webp`)).toBe(false);
    expect(ownsKey(A, `site-builder/library/${A}/sub/${NOW}-abc-x.webp`)).toBe(
      false
    );
    expect(ownsKey("nao-e-uuid", key)).toBe(false);
  });
});
