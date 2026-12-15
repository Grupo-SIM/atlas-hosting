import { describe, expect, test } from "bun:test";
import type { Post, Site } from "./index.js";
import { mergePosts, postIdsDiff, postsSync } from "./posts-merge.js";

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

describe("exclusão explícita (excluidos)", () => {
  test("post conhecido que não veio e a pessoa não excluiu fica no lugar e volta ao editor", () => {
    // O caso do oalertacapital (15/12): o salvo já tinha o post da outra pessoa, o estado mandado não.
    const salvo = [post("outro"), post("a"), post("b")];
    const enviado = [post("a", "A editado"), post("b")];
    const sync = postsSync(site(salvo), site(enviado), new Set());
    expect(sync.excluidos).toEqual([]);
    const r = mergePosts(salvo, enviado, sync);
    expect(r.posts.map(p => p.id)).toEqual(["outro", "a", "b"]);
    expect(r.posts[1].title).toBe("A editado");
    expect(r.deles.map(p => p.id)).toEqual(["outro"]);
  });

  test("mantido volta na posição em que estava no banco", () => {
    const salvo = [post("a"), post("meio"), post("b")];
    const enviado = [post("a"), post("b")];
    const r = mergePosts(
      salvo,
      enviado,
      postsSync(site(salvo), site(enviado), new Set())
    );
    expect(r.posts.map(p => p.id)).toEqual(["a", "meio", "b"]);
  });

  test("exclusão feita pela pessoa continua valendo", () => {
    const salvo = [post("a"), post("b")];
    const agora = [post("a")];
    const sync = postsSync(site(salvo), site(agora), new Set(["b"]));
    expect(sync.excluidos).toEqual(["b"]);
    const r = mergePosts(salvo, agora, sync);
    expect(r.posts.map(p => p.id)).toEqual(["a"]);
    expect(r.deles).toEqual([]);
  });

  test("só sai o que está nos excluídos, mesmo com outros ausentes", () => {
    const salvo = [post("x"), post("a"), post("b")];
    const agora = [post("a")];
    const r = mergePosts(
      salvo,
      agora,
      postsSync(site(salvo), site(agora), new Set(["b"]))
    );
    expect(r.posts.map(p => p.id)).toEqual(["x", "a"]);
  });

  test("excluído e criado de novo no editor não vai como exclusão", () => {
    const salvo = [post("a")];
    const agora = [post("a")];
    expect(
      postsSync(site(salvo), site(agora), new Set(["a"])).excluidos
    ).toEqual([]);
  });

  test("sem a lista (editor antigo), vale a regra de antes", () => {
    const salvo = [post("a"), post("b")];
    const agora = [post("a")];
    const sync = postsSync(site(salvo), site(agora));
    expect(sync.excluidos).toBeUndefined();
    expect(mergePosts(salvo, agora, sync).posts.map(p => p.id)).toEqual(["a"]);
  });

  test("postIdsDiff: o que saiu e o que entrou", () => {
    expect(
      postIdsDiff(site([post("a"), post("b")]), site([post("b"), post("c")]))
    ).toEqual({ added: ["c"], removed: ["a"] });
    const mesmo = site([post("a")]);
    expect(postIdsDiff(mesmo, { ...mesmo } as Site)).toEqual({
      added: [],
      removed: [],
    });
  });
});
