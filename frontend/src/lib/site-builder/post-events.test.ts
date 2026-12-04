import { describe, expect, mock, test } from "bun:test";
import type { Post } from "@repo/site-builder";

mock.module("@/lib/db", () => ({ db: {} }));
const { diffPostEvents } = await import("./post-events");

const post = (id: string, extra: Partial<Post> = {}): Post =>
  ({ id, slug: id, title: id.toUpperCase(), ...extra }) as Post;

describe("diffPostEvents", () => {
  test("criado, excluído, título, endereço e mantido", () => {
    const stored = [post("a"), post("b"), post("c"), post("d")];
    const incoming = [
      post("novo"),
      post("a", { title: "A2" }),
      post("b", { slug: "b2" }),
    ];
    const saved = [post("d"), ...incoming];
    const events = diffPostEvents(
      stored,
      saved,
      { deles: [post("d")] },
      incoming
    );
    expect(events.map(e => `${e.action}:${e.postId}`).sort()).toEqual(
      [
        "criado:novo",
        "endereco:b",
        "excluido:c",
        "mantido:d",
        "titulo:a",
      ].sort()
    );
    expect(events.find(e => e.action === "endereco")?.detail).toEqual({
      de: "b",
    });
  });

  test("nada mudou: nenhum evento", () => {
    const ps = [post("a")];
    expect(diffPostEvents(ps, ps, { deles: [] }, ps)).toEqual([]);
  });
});
