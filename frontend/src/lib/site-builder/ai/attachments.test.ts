import { expect, test } from "bun:test";
import {
  MAX_ATTACHMENTS,
  splitAttachments,
  withAttachments,
} from "./attachments";

const url = (n: number) => `https://img.test/s/a/b/${n}.webp?wrap=0`;

test("texto e imagens voltam separados", () => {
  const content = withAttachments("Use esta foto\nno topo", [url(1), url(2)]);
  expect(splitAttachments(content)).toEqual({
    images: [url(1), url(2)],
    text: "Use esta foto\nno topo",
  });
});

test("só imagem, sem texto", () => {
  expect(splitAttachments(withAttachments("  ", [url(1)]))).toEqual({
    images: [url(1)],
    text: "",
  });
});

test("mensagem sem anexo não muda", () => {
  expect(withAttachments("Oi", [])).toBe("Oi");
  expect(splitAttachments("Oi [Imagem] https://a.b")).toEqual({
    images: [],
    text: "Oi [Imagem] https://a.b",
  });
});

test("não passa do máximo de imagens", () => {
  const many = Array.from({ length: 9 }, (_, i) => url(i));
  expect(splitAttachments(withAttachments("x", many)).images).toHaveLength(
    MAX_ATTACHMENTS
  );
});
