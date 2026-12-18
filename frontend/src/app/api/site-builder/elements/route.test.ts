import { beforeEach, describe, expect, mock, test } from "bun:test";

const OWNER = "0a1b2c3d-1111-4222-8333-444455556666";
const MASTER = { email: "contatosimintermediacoes@gmail.com", isAdmin: true };
const CLIENT = { email: "cliente@exemplo.com", isAdmin: false };

let real: { email: string; isAdmin: boolean };
/** O armazenamento (Storj) em memória: chave → texto. */
let files: Map<string, string>;
let removed: string[];

mock.module("@/lib/auth", () => ({
  getRealUser: async () => real,
  hasSession: async () => true,
}));
mock.module("@/lib/site-builder/access", () => ({
  getBuilderUser: async () => ({ id: OWNER }),
}));
mock.module("@/lib/site-builder/media-owner", () => ({
  libraryOwner: async () => ({ ok: true, ownerId: OWNER }),
}));
mock.module("@/lib/storj", () => ({
  getText: async (key: string) => {
    const text = files.get(key);
    if (text === undefined) throw new Error("não existe");
    return text;
  },
  listFiles: async (prefix: string) =>
    [...files.entries()]
      .filter(([k]) => k.startsWith(prefix))
      .map(([key, text]) => ({
        key,
        lastModified: new Date(0),
        size: text.length,
      })),
  putText: async (key: string, text: string) => {
    files.set(key, text);
  },
  removeFile: async (key: string) => {
    removed.push(key);
    files.delete(key);
  },
}));

const { DELETE, GET, PATCH, POST } = await import("./route");

const block = { id: "b1", props: {}, type: "hero" };
const headers = {
  "content-type": "application/json",
  host: "atlas.test",
  origin: "https://atlas.test",
};
const call = async (
  handler: (r: Request) => Promise<Response>,
  method: string,
  body?: unknown
) => {
  const res = await handler(
    new Request("https://atlas.test/api/site-builder/elements", {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers,
      method,
    })
  );
  // biome-ignore lint/suspicious/noExplicitAny: resposta do teste
  return { body: (await res.json()) as any, status: res.status };
};
const list = () => call(GET, "GET");

beforeEach(() => {
  real = MASTER;
  files = new Map();
  removed = [];
});

describe("elementos padrão (do admin master para todos)", () => {
  test("o master salva para todos e todo mundo vê, como padrão", async () => {
    const saved = await call(POST, "POST", {
      block,
      category: "Banners de campanha",
      name: "Hero padrão",
      scope: "global",
    });
    expect(saved.body.ok).toBe(true);
    expect(saved.body.item.scope).toBe("global");
    expect(saved.body.item.key).toStartWith("site-builder/elements-global/");

    real = CLIENT;
    const seen = await list();
    expect(seen.body.master).toBeUndefined();
    expect(seen.body.trash).toBeUndefined();
    expect(seen.body.items).toHaveLength(1);
    expect(seen.body.items[0]).toMatchObject({
      category: "Banners de campanha",
      name: "Hero padrão",
      scope: "global",
    });
  });

  test("só o master salva, edita ou exclui um padrão", async () => {
    real = CLIENT;
    const denied = await call(POST, "POST", {
      block,
      name: "x",
      scope: "global",
    });
    expect(denied.status).toBe(403);

    real = MASTER;
    const { body } = await call(POST, "POST", {
      block,
      name: "Hero",
      scope: "global",
    });
    real = CLIENT;
    expect(
      (await call(PATCH, "PATCH", { key: body.item.key, name: "Outro" })).status
    ).toBe(403);
    expect((await call(DELETE, "DELETE", { key: body.item.key })).status).toBe(
      403
    );
    expect(files.has(body.item.key)).toBe(true);
  });

  test("excluir manda para Excluídos; restaurar devolve; de vez só lá", async () => {
    const { body } = await call(POST, "POST", {
      block,
      name: "Hero",
      scope: "global",
    });
    const key = body.item.key;

    // Direto para sempre, sem passar por Excluídos: não.
    expect(
      (await call(DELETE, "DELETE", { key, permanent: true })).status
    ).toBe(400);

    const trashed = await call(DELETE, "DELETE", { key });
    expect(trashed.body.trashed).toBe(true);
    expect(removed).toEqual([]);
    let seen = await list();
    expect(seen.body.items).toHaveLength(0);
    expect(seen.body.trash).toHaveLength(1);
    expect(seen.body.trash[0].deletedAt).toBeString();

    // Os outros usuários já não veem.
    real = CLIENT;
    expect((await list()).body.items).toHaveLength(0);
    real = MASTER;

    const back = await call(PATCH, "PATCH", { key, restore: true });
    expect(back.body.item.deletedAt).toBeUndefined();
    seen = await list();
    expect(seen.body.items).toHaveLength(1);
    expect(seen.body.trash).toHaveLength(0);

    await call(DELETE, "DELETE", { key });
    // Já em Excluídos, sem `permanent`: não apaga.
    expect((await call(DELETE, "DELETE", { key })).status).toBe(400);
    const gone = await call(DELETE, "DELETE", { key, permanent: true });
    expect(gone.body.permanent).toBe(true);
    expect(removed).toEqual([key]);
    seen = await list();
    expect(seen.body.items).toHaveLength(0);
    expect(seen.body.trash).toHaveLength(0);
  });

  test("os do próprio master também vão para Excluídos", async () => {
    const { body } = await call(POST, "POST", { block, name: "Meu" });
    expect(body.item.scope).toBe("mine");
    await call(DELETE, "DELETE", { key: body.item.key });
    expect(removed).toEqual([]);
    expect((await list()).body.trash).toHaveLength(1);
  });

  test("quem não é master continua excluindo na hora (só os seus)", async () => {
    real = CLIENT;
    const { body } = await call(POST, "POST", { block, name: "Meu" });
    const del = await call(DELETE, "DELETE", { key: body.item.key });
    expect(del.body.ok).toBe(true);
    expect(removed).toEqual([body.item.key]);
    expect(
      (await call(PATCH, "PATCH", { key: body.item.key, restore: true })).status
    ).toBe(400);
  });

  test("o master edita nome e categoria de um padrão", async () => {
    const { body } = await call(POST, "POST", {
      block,
      name: "Hero",
      scope: "global",
    });
    const edited = await call(PATCH, "PATCH", {
      category: "Topos",
      key: body.item.key,
      name: "Hero novo",
    });
    expect(edited.body.item).toMatchObject({
      category: "Topos",
      name: "Hero novo",
      scope: "global",
    });
    real = CLIENT;
    expect((await list()).body.items[0].name).toBe("Hero novo");
  });
});
