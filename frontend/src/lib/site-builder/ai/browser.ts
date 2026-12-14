import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chown, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Readable, Writable } from "node:stream";
import { startSafeProxy } from "./safe-proxy";

const chromiumPath = () =>
  [
    process.env.ATLAS_AI_CHROMIUM_PATH?.trim(),
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  ].find(file => file && existsSync(file));

/** `nobody` no Debian: o navegador abre páginas de terceiros, então não roda como o usuário do app. */
const NOBODY = 65534;
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

// biome-ignore lint/suspicious/noExplicitAny: respostas do protocolo do Chrome (CDP), cada comando tem a sua
type Reply = any;

export interface BrowserPage {
  /** Roda a expressão na página e devolve o valor (JSON). */
  evaluate<T>(expression: string): Promise<T>;
  /** Espera um evento do protocolo; resolve mesmo sem ele depois de `ms`. */
  event(name: string, ms: number): Promise<void>;
  send(method: string, params?: Record<string, unknown>): Promise<Reply>;
}

/**
 * Abre o Chromium só para `use` e fecha no fim. Conversa com ele por pipe (CDP), sem biblioteca. Isolamento: usuário
 * sem privilégios, nenhuma variável de ambiente do app (chaves, banco) e a rede só pelo `startSafeProxy`.
 */
export async function withBrowser<T>(
  use: (page: BrowserPage) => Promise<T>,
  signal: AbortSignal
): Promise<T> {
  const executable = chromiumPath();
  if (!executable) throw new Error("navegador não instalado no servidor");
  signal.throwIfAborted();
  const home = await mkdtemp(path.join(tmpdir(), "atlas-ia-"));
  const root = process.getuid?.() === 0;
  if (root) await chown(home, NOBODY, NOBODY);
  const proxy = await startSafeProxy();
  const child = spawn(
    executable,
    [
      "--headless=new",
      // Dentro do contêiner o sandbox do Chromium não sobe; o isolamento é o usuário sem privilégios.
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--no-first-run",
      "--mute-audio",
      "--hide-scrollbars",
      "--lang=pt-BR",
      "--remote-debugging-pipe",
      `--user-agent=${USER_AGENT}`,
      `--user-data-dir=${home}`,
      `--proxy-server=http://127.0.0.1:${proxy.port}`,
      // Sem isto o Chromium fala direto com localhost, fora do proxy.
      "--proxy-bypass-list=<-loopback>",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    ],
    {
      cwd: home,
      detached: true,
      env: { HOME: home, LANG: "pt_BR.UTF-8", PATH: "/usr/bin:/bin" } as never,
      stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"],
      ...(root ? { gid: NOBODY, uid: NOBODY } : {}),
    }
  );
  const exited = new Promise<void>(resolve => {
    child.once("exit", () => resolve());
    child.once("error", () => resolve());
  });
  const input = child.stdio[3] as Writable;
  const output = child.stdio[4] as Readable;
  const pending = new Map<
    number,
    { reject(error: Error): void; resolve(value: Reply): void }
  >();
  const waiting = new Map<string, (() => void)[]>();
  let closed: Error | undefined;
  const fail = (error: Error) => {
    closed ??= error;
    for (const { reject } of pending.values()) reject(closed);
    pending.clear();
  };
  const onAbort = () => fail(new Error("a página demorou demais para abrir"));
  signal.addEventListener("abort", onAbort, { once: true });
  child.once("error", () => fail(new Error("o navegador não abriu")));
  child.once("exit", () => fail(new Error("o navegador fechou")));
  input.on("error", () => fail(new Error("o navegador fechou")));
  output.on("error", () => fail(new Error("o navegador fechou")));

  // Mensagens separadas por \0.
  let chunks: Buffer[] = [];
  output.on("data", (data: Buffer) => {
    let rest = data;
    for (let at = rest.indexOf(0); at >= 0; at = rest.indexOf(0)) {
      const raw = Buffer.concat([...chunks, rest.subarray(0, at)]).toString();
      chunks = [];
      rest = rest.subarray(at + 1);
      const message = JSON.parse(raw) as Reply;
      if (message.id) {
        const call = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) call?.reject(new Error(message.error.message));
        else call?.resolve(message.result);
      } else {
        for (const done of waiting.get(message.method) ?? []) done();
        waiting.delete(message.method);
      }
    }
    if (rest.length) chunks.push(rest);
  });

  let lastId = 0;
  let sessionId: string | undefined;
  const send: BrowserPage["send"] = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (closed) return reject(closed);
      const id = ++lastId;
      pending.set(id, { reject, resolve });
      input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });

  try {
    await send("Browser.setDownloadBehavior", { behavior: "deny" });
    const { targetId } = await send("Target.createTarget", {
      url: "about:blank",
    });
    sessionId = (
      await send("Target.attachToTarget", { flatten: true, targetId })
    ).sessionId;
    return await use({
      async evaluate(expression) {
        const { exceptionDetails, result } = await send("Runtime.evaluate", {
          awaitPromise: true,
          expression,
          returnByValue: true,
        });
        if (exceptionDetails) throw new Error("a página não pôde ser lida");
        return result.value;
      },
      event: (name, ms) =>
        new Promise(resolve => {
          const timer = setTimeout(resolve, ms);
          waiting.set(name, [
            ...(waiting.get(name) ?? []),
            () => {
              clearTimeout(timer);
              resolve();
            },
          ]);
        }),
      send,
    });
  } finally {
    signal.removeEventListener("abort", onAbort);
    // Grupo inteiro: o Chromium tem vários processos.
    if (child.pid)
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        // já tinha saído
      }
    await exited;
    proxy.close();
    await rm(home, { force: true, maxRetries: 3, recursive: true }).catch(
      () => undefined
    );
  }
}
