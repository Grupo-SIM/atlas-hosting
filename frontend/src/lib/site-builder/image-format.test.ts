import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  heifDataEnd,
  imageFileKind,
  isTruncatedHeif,
  storedImageExt,
} from "./image-format";

const fixture = (name: string) =>
  new Uint8Array(
    readFileSync(path.join(import.meta.dir, "..", "__fixtures__", "heic", name))
  );

const bytes = (s: string) => new Uint8Array([...s].map(c => c.charCodeAt(0)));

describe("imageFileKind", () => {
  test("GIF pelos primeiros bytes", () => {
    expect(imageFileKind(bytes("GIF89a\u0001\u0000"))).toBe("gif");
    expect(imageFileKind(bytes("GIF87a"))).toBe("gif");
  });

  test("HEIC do iPhone (ftyp heic / mif1)", () => {
    expect(imageFileKind(bytes("\u0000\u0000\u0000\u0018ftypheic"))).toBe(
      "heif"
    );
    expect(imageFileKind(bytes("\u0000\u0000\u0000\u0018ftypmif1"))).toBe(
      "heif"
    );
  });

  test("AVIF, MP4, PNG e JPG não são HEIC nem GIF", () => {
    expect(imageFileKind(bytes("\u0000\u0000\u0000\u001cftypavif"))).toBe(
      "other"
    );
    expect(imageFileKind(bytes("\u0000\u0000\u0000\u0018ftypisom"))).toBe(
      "other"
    );
    expect(imageFileKind(bytes("\u0089PNG\r\n"))).toBe("other");
    expect(imageFileKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "other"
    );
  });

  test("GIF fica .gif; o resto vira .webp", () => {
    expect(storedImageExt("gif")).toBe("gif");
    expect(storedImageExt("heif")).toBe("webp");
    expect(storedImageExt("other")).toBe("webp");
  });
});

describe("HEIF cortado", () => {
  test("arquivo inteiro: os dados terminam dentro dele", () => {
    for (const name of [
      "marcador.heic",
      "marcador-girado-90.heic",
      "marcador-transparente.heic",
    ]) {
      const bytes = fixture(name);
      const end = heifDataEnd(bytes);
      expect(end).not.toBeNull();
      expect(end).toBeLessThanOrEqual(bytes.length);
      expect(isTruncatedHeif(bytes)).toBe(false);
    }
  });

  test("cortado no meio dos dados da imagem: detecta", () => {
    expect(isTruncatedHeif(fixture("marcador-cortado.heic"))).toBe(true);
  });

  test("o que não é HEIF (ou não tem a tabela) não é dado como cortado", () => {
    expect(heifDataEnd(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(isTruncatedHeif(new Uint8Array(0))).toBe(false);
    expect(isTruncatedHeif(fixture("marcador.heic").slice(0, 100))).toBe(false);
  });
});
