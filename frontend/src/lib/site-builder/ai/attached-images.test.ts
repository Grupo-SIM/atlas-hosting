import { expect, test } from "bun:test";
import { getStorjUrl } from "@/lib/storj";
import { attachmentKey } from "./attached-images";

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const key = (user: string) =>
  `site-builder/library/${user}/1765000000000-abc123-foto.webp`;

test("só aceita arquivo da biblioteca da própria conta, no endereço do armazenamento", () => {
  const url = getStorjUrl(key(USER)) ?? "";
  expect(attachmentKey(USER, url)).toBe(key(USER));
  expect(attachmentKey(OTHER, url)).toBeNull();
  expect(attachmentKey(USER, `https://mal.test/${key(USER)}`)).toBeNull();
  expect(attachmentKey(USER, "https://mal.test/foto.webp")).toBeNull();
});
