import { describe, expect, test } from "bun:test";
import { type WorkerEvent, workerChatWithRetry } from "./worker";

const run = async (gen: AsyncGenerator<WorkerEvent>) => {
  const out: WorkerEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
};

function opener(attempts: (() => AsyncGenerator<WorkerEvent>)[]) {
  let n = 0;
  const open = () => {
    const make = attempts[Math.min(n, attempts.length - 1)];
    n++;
    if (!make) throw new Error("sem tentativa");
    return make();
  };
  return { calls: () => n, open };
}

async function* ok(): AsyncGenerator<WorkerEvent> {
  yield { text: "Oi", type: "delta" };
  yield { type: "done" };
}
async function* dropsBeforeAnything(): AsyncGenerator<WorkerEvent> {
  // biome-ignore lint/correctness/noConstantCondition: falha antes do primeiro evento
  if (true) throw new Error("other side closed");
  yield { type: "done" };
}
async function* startFails(): AsyncGenerator<WorkerEvent> {
  yield {
    message: "O Claude encerrou sem resposta (código 1).",
    type: "error",
  };
}
async function* dropsMidway(): AsyncGenerator<WorkerEvent> {
  yield { text: "Começ", type: "delta" };
  throw new Error("caiu");
}

describe("workerChatWithRetry", () => {
  const signal = new AbortController().signal;

  test("conexão cai antes de qualquer evento: tenta de novo uma vez", async () => {
    const o = opener([dropsBeforeAnything, ok]);
    expect(await run(workerChatWithRetry(o.open, signal, 0))).toEqual([
      { text: "Oi", type: "delta" },
      { type: "done" },
    ]);
    expect(o.calls()).toBe(2);
  });

  test("primeiro evento é falha ao iniciar o Claude: tenta de novo", async () => {
    const o = opener([startFails, ok]);
    expect((await run(workerChatWithRetry(o.open, signal, 0))).at(-1)).toEqual({
      type: "done",
    });
    expect(o.calls()).toBe(2);
  });

  test("erro de conta não repete", async () => {
    async function* expired(): AsyncGenerator<WorkerEvent> {
      yield {
        message: "A conexão com o Claude expirou. Reconecte sua conta.",
        type: "error",
      };
    }
    const o = opener([expired, ok]);
    expect(await run(workerChatWithRetry(o.open, signal, 0))).toEqual([
      {
        message: "A conexão com o Claude expirou. Reconecte sua conta.",
        type: "error",
      },
    ]);
    expect(o.calls()).toBe(1);
  });

  test("depois que algo chegou, não repete (não duplica edições)", async () => {
    const o = opener([dropsMidway, ok]);
    await expect(run(workerChatWithRetry(o.open, signal, 0))).rejects.toThrow(
      "caiu"
    );
    expect(o.calls()).toBe(1);
  });

  test("duas falhas seguidas: a segunda vai para quem chamou", async () => {
    const o = opener([dropsBeforeAnything, dropsBeforeAnything]);
    await expect(run(workerChatWithRetry(o.open, signal, 0))).rejects.toThrow(
      "other side closed"
    );
    expect(o.calls()).toBe(2);
  });
});
