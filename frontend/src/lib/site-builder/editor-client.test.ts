import { afterEach, describe, expect, test } from "bun:test";
import {
  postEditorJson,
  readEditorResponse,
  uploadEditorFile,
} from "./editor-client";
import { SESSION_EXPIRED_MESSAGE } from "./editor-route";

const realFetch = globalThis.fetch;
const errorOf = (o: unknown) => (o as { error?: string }).error;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("readEditorResponse", () => {
  test("resposta da rota passa como veio", async () => {
    const res = Response.json({ error: "Site não encontrado.", ok: false });
    expect(await readEditorResponse(res)).toEqual({
      error: "Site não encontrado.",
      ok: false,
    });
  });

  test("401 sem corpo: sessão expirada", async () => {
    const res = new Response("x", { status: 401 });
    expect(await readEditorResponse(res)).toEqual({
      error: SESSION_EXPIRED_MESSAGE,
      ok: false,
    });
  });

  test("erro do servidor sem JSON: mensagem com o código, sem quebrar", async () => {
    const res = new Response("<html>502</html>", { status: 502 });
    const out = await readEditorResponse(res);
    expect(out.ok).toBe(false);
    expect(errorOf(out)).toContain("502");
  });

  test("413: arquivo grande", async () => {
    const out = await readEditorResponse(new Response("", { status: 413 }));
    expect(errorOf(out)).toContain("grande demais");
  });
});

describe("postEditorJson", () => {
  test("sem conexão vira falha com mensagem, não exceção", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const out = await postEditorJson("/api/x", {});
    expect(out.ok).toBe(false);
    expect(errorOf(out)).toContain("Sem conexão");
  });
});

describe("uploadEditorFile", () => {
  const file = () => new File(["x"], "a.jpg", { type: "image/jpeg" });

  test("servidor reiniciando (502): tenta de novo e o envio passa", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return calls === 1
        ? new Response("bad gateway", { status: 502 })
        : Response.json({ ok: true, url: "https://x/a.webp" });
    }) as unknown as typeof fetch;
    const out = await uploadEditorFile("image", file());
    expect(calls).toBe(2);
    expect(out.ok).toBe(true);
  });

  test("rede caiu duas vezes: falha com mensagem, sem exceção", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const out = await uploadEditorFile("image", file());
    expect(calls).toBe(2);
    expect(out.ok).toBe(false);
    expect(errorOf(out)).toContain("Sem conexão");
  });

  test("erro com resposta da rota (formato, tamanho): não repete", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return Response.json({ error: "Envie um arquivo de imagem.", ok: false });
    }) as unknown as typeof fetch;
    const out = await uploadEditorFile("image", file());
    expect(calls).toBe(1);
    expect(errorOf(out)).toBe("Envie um arquivo de imagem.");
  });
});
