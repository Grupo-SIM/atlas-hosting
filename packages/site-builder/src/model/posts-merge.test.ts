import { describe, expect, test } from "bun:test";
import type { Post, Site } from "./index.js";
import { mergePosts, postsSync } from "./posts-merge.js";

const post = (id: string, title = id, extra: Partial<Post> = {}): Post =>
  ({ id, slug: id, title, ...extra }) as Post;
const site = (posts: Post[]) => ({ posts }) as Site;

describe("mergePosts", () => {
  test("editor aberto antes não apaga o post que outra pessoa criou", () => {
    const antigo = [post("a"), post("b")];
    const banco = [post("novo"), ...antigo];
    const editado = [post("a", "A editado"), post("b")];
    const r = mergePosts(
      banco,
      editado,
      postsSync(site(antigo), site(editado))
    );
    expect(r.posts.map(p => p.id)).toEqual(["novo", "a", "b"]);
    expect(r.posts[1].title).toBe("A editado");
    expect(r.deles.map(p => p.id)).toEqual(["novo"]);
  });

  test("exclusão feita neste editor vale", () => {
    const antigo = [post("a"), post("b")];
    const agora = [post("a")];
    const r = mergePosts(antigo, agora, postsSync(site(antigo), site(agora)));
    expect(r.posts.map(p => p.id)).toEqual(["a"]);
  });

  test("post que não mexi fica com a edição de quem mexeu", () => {
    const antigo = [post("a"), post("b")];
    const banco = [post("a"), post("b", "B do Lucas")];
    const agora = [post("a", "A meu"), post("b")];
    const r = mergePosts(banco, agora, postsSync(site(antigo), site(agora)));
    expect(r.posts.map(p => p.title)).toEqual(["A meu", "B do Lucas"]);
    expect(r.deles.map(p => p.id)).toEqual(["b"]);
  });

  test("post que outra pessoa excluiu e eu não mexi some", () => {
    const antigo = [post("a"), post("b")];
    const r = mergePosts(
      [post("a")],
      antigo,
      postsSync(site(antigo), site(antigo))
    );
    expect(r.posts.map(p => p.id)).toEqual(["a"]);
    expect(r.removidos).toEqual(["b"]);
  });

  test("post novo deste editor entra", () => {
    const antigo = [post("a")];
    const agora = [post("meu"), post("a")];
    const r = mergePosts(antigo, agora, postsSync(site(antigo), site(agora)));
    expect(r.posts.map(p => p.id)).toEqual(["meu", "a"]);
    expect(r.deles).toEqual([]);
  });

  test("sem sync (editor antigo): nada do banco é apagado", () => {
    const r = mergePosts([post("novo"), post("a")], [post("a", "A")]);
    expect(r.posts.map(p => p.id)).toEqual(["novo", "a"]);
    expect(r.posts[1].title).toBe("A");
  });

  test("reenvio da Produção de Conteúdo mais novo vence", () => {
    const velho = post("pdc", "v1", {
      origem: { em: "2026-01-01", pdc: "x" },
    } as Partial<Post>);
    const novo = post("pdc", "v2", {
      origem: { em: "2026-02-01", pdc: "x" },
    } as Partial<Post>);
    const agora = [{ ...velho, title: "mexi" }];
    const r = mergePosts([novo], agora, postsSync(site([velho]), site(agora)));
    expect(r.posts[0].title).toBe("v2");
  });
});
