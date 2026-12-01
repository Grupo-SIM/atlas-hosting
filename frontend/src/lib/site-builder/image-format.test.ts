import { describe, expect, test } from "bun:test";
import { imageFileKind, storedImageExt } from "./image-format";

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
