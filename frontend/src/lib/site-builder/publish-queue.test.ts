import { describe, expect, test } from "bun:test";
import { createPublishQueue } from "./publish-queue";

/** Tarefa que só termina quando o teste manda (`finish`), anotando início e fim. */
function gate(log: string[], name: string, fail = false) {
  let finish = () => {};
  const task = () =>
    new Promise<string>((resolve, reject) => {
      log.push(`start ${name}`);
      finish = () => {
        log.push(`end ${name}`);
        if (fail) reject(new Error(name));
        else resolve(name);
      };
    });
  return { finish: () => finish(), task };
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

describe("fila de publicações por site", () => {
  test("a segunda do mesmo site só começa depois da primeira terminar", async () => {
    const queue = createPublishQueue<string>();
    const log: string[] = [];
    const a = gate(log, "a");
    const b = gate(log, "b");
    const ra = queue("site", "k1", a.task);
    await tick();
    const rb = queue("site", "k2", b.task);
    await tick();
    expect(log).toEqual(["start a"]);
    a.finish();
    expect(await ra).toBe("a");
    await tick();
    expect(log).toEqual(["start a", "end a", "start b"]);
    b.finish();
    expect(await rb).toBe("b");
  });

  test("pedidos iguais que chegam enquanto esperam viram uma publicação só", async () => {
    const queue = createPublishQueue<string>();
    const log: string[] = [];
    const a = gate(log, "a");
    const b = gate(log, "b");
    const c = gate(log, "c");
    const waits: boolean[] = [];
    queue("site", "k", a.task);
    await tick();
    const rb = queue("site", "k", b.task, joined => waits.push(joined));
    const rc = queue("site", "k", c.task, joined => waits.push(joined));
    expect(waits).toEqual([false, true]);
    a.finish();
    await tick();
    b.finish();
    expect(await rb).toBe("b");
    expect(await rc).toBe("b");
    expect(log).toEqual(["start a", "end a", "start b", "end b"]);
  });

  test("sites diferentes publicam ao mesmo tempo", async () => {
    const queue = createPublishQueue<string>();
    const log: string[] = [];
    const a = gate(log, "a");
    const b = gate(log, "b");
    queue("site-1", "k", a.task);
    queue("site-2", "k", b.task);
    await tick();
    expect(log).toEqual(["start a", "start b"]);
    a.finish();
    b.finish();
  });

  test("a que falhou não trava a fila", async () => {
    const queue = createPublishQueue<string>();
    const log: string[] = [];
    const a = gate(log, "a", true);
    const b = gate(log, "b");
    const ra = queue("site", "k1", a.task);
    await tick();
    const rb = queue("site", "k2", b.task);
    a.finish();
    await expect(ra).rejects.toThrow("a");
    await tick();
    b.finish();
    expect(await rb).toBe("b");
  });

  test("depois de tudo terminar, a próxima começa na hora", async () => {
    const queue = createPublishQueue<string>();
    const log: string[] = [];
    const a = gate(log, "a");
    const ra = queue("site", "k", a.task);
    await tick();
    a.finish();
    await ra;
    await tick();
    const b = gate(log, "b");
    const waits: boolean[] = [];
    queue("site", "k", b.task, joined => waits.push(joined));
    await tick();
    expect(waits).toEqual([]);
    expect(log.at(-1)).toBe("start b");
    b.finish();
  });
});
