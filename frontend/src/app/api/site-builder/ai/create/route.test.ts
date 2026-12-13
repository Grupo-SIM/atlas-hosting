import { beforeEach, expect, mock, test } from "bun:test";

// biome-ignore lint/suspicious/noExplicitAny: fixtures do teste
type Any = any;

let consumeCalls: Any[];
let refundCalls: Any[];
let usageRows: Any[];
let turns: (() => Promise<Any>)[];
let plan: string;
let reserveOk: boolean;
let systems: string[];
let saved: Any[];

mock.module("@/lib/db", () => ({
  db: {
    insert: () => ({
      values: async (value: Any) => {
        usageRows.push(value);
      },
    }),
  },
}));
mock.module("@/lib/site-builder/ai/gate", () => ({
  getAiBuilderUser: async () => ({ id: "user-1" }),
}));
mock.module("@/lib/site-builder/ai/chats", () => ({
  ownsSite: async (_: string, id: unknown) => (id === "site-1" ? id : null),
  saveAiMessage: async (_: string, message: Any) => {
    saved.push(message);
  },
  saveAiSite: async (_: string, site: Any) => {
    saved.push(site);
    return true;
  },
}));
mock.module("@/lib/site-builder/ai/access", () => ({
  activeAiSubscription: async () => ({ id: "sub-1", plan }),
}));
mock.module("@/lib/site-builder/ai/config", () => ({
  atlasCreditsConfigOrNull: () => ({
    planValidityMonths: 2,
  }),
}));
mock.module("@/lib/site-builder/ai/credits", () => ({
  actualCreditCost: (input: number, output: number, tools: number) =>
    input / 100 + output / 100 + tools,
  addMonths: (date: Date) => date,
  consumeCredits: async (input: Any) => {
    consumeCalls.push(input);
    if (input.requestId.endsWith(":reserve") && !reserveOk)
      return { balance: 0.2, ok: false };
    return {
      balance: 10,
      charged: input.credits,
      latestExpiry: new Date("2030-01-01"),
      ok: true,
    };
  },
  creditBalance: async () => 7,
  estimateCreditCost: () => 2,
  refundCredits: async (input: Any) => {
    refundCalls.push(input);
    return true;
  },
}));
mock.module("@/lib/site-builder/ai/provider", () => ({
  aiModel: () => "modelo-teste",
  runProviderTurn: async (input: Any) => {
    systems.push(input.system);
    const next = turns.shift();
    if (!next) throw new Error("sem turno preparado");
    return next();
  },
}));
mock.module("@repo/site-builder", () => ({
  buildLandingPrompt: () => "só landing page",
  LANDING_TOOLS: [],
  runLandingTool: (site: Any, name: string) => ({
    change: `ferramenta ${name}`,
    result: { id: "bloco-novo" },
    site: { ...site, name: `${site.name}+${name}` },
  }),
  siteSchema: {
    safeParse: (value: Any) =>
      value ? { data: value, success: true } : { success: false },
  },
}));

const { POST } = await import("./route");

const toolTurn = (input: number, output: number) => async () => ({
  assistantMessage: { content: "", role: "assistant" },
  message: "",
  toolCalls: [{ arguments: {}, id: "t1", name: "add" }],
  usage: { inputTokens: input, outputTokens: output },
});
const textTurn = (text: string) => async () => ({
  assistantMessage: { content: text, role: "assistant" },
  message: text,
  toolCalls: [],
  usage: { inputTokens: 100, outputTokens: 100 },
});

function request(siteId = "site-1") {
  return new Request("http://atlas.test/api/site-builder/ai/create", {
    body: JSON.stringify({
      messages: [{ content: "crie uma página", role: "user" }],
      site: { name: "Site" },
      siteId,
    }),
    method: "POST",
  });
}

async function events(response: Response) {
  const text = await response.text();
  return text
    .split("\n")
    .filter(Boolean)
    .map(line => JSON.parse(line));
}

beforeEach(() => {
  consumeCalls = [];
  refundCalls = [];
  usageRows = [];
  turns = [];
  plan = "pro";
  reserveOk = true;
  systems = [];
  saved = [];
});

test("reserva a estimativa e devolve a sobra quando o custo real é menor", async () => {
  // custo real: (50 + 50) / 100 = 1, reserva de 2 → devolve 1
  turns = [
    async () => ({
      ...(await textTurn("Feito.")()),
      usage: { inputTokens: 50, outputTokens: 50 },
    }),
  ];
  const response = await POST(request());
  const list = await events(response);
  const done = list.at(-1);
  expect(done.type).toBe("done");
  expect(done.message).toBe("Feito.");
  expect(consumeCalls[0]).toMatchObject({
    credits: 2,
    requestId: expect.stringMatching(/:reserve$/),
  });
  expect(refundCalls).toHaveLength(1);
  expect(refundCalls[0].credits).toBeCloseTo(1);
  expect(done.chargedCredits).toBeCloseTo(1);
  expect(usageRows[0].metadata).toMatchObject({ failed: false, plan: "pro" });
});

test("cobra a diferença quando o custo real passa da estimativa e avisa cada alteração", async () => {
  turns = [toolTurn(100, 100), textTurn("Pronto!")];
  const list = await events(await POST(request()));
  expect(list.filter(e => e.type === "change").map(e => e.text)).toEqual([
    "ferramenta add",
  ]);
  // a prévia usa a ferramenta e o bloco para levar o cursor até lá
  expect(list.find(e => e.type === "change")).toMatchObject({
    blockId: "bloco-novo",
    tool: "add",
  });
  const done = list.at(-1);
  // custo real: (100+100)/100 + 1 ferramenta + (100+100)/100 = 5 → 2 reservados + 3 extras
  expect(consumeCalls[1]).toMatchObject({ credits: 3, partial: true });
  expect(done.chargedCredits).toBe(5);
  expect(done.site.name).toBe("Site+add");
});

test("falha do provedor sem nenhuma alteração devolve a reserva inteira e responde com mensagem", async () => {
  turns = [
    async () => {
      throw new Error(
        "O provedor da IA atingiu seu limite de uso. Tente novamente em instantes."
      );
    },
  ];
  const response = await POST(request());
  expect(response.status).toBe(200);
  const done = (await events(response)).at(-1);
  expect(done.failed).toBe(true);
  expect(done.message).toContain("atingiu seu limite");
  expect(done.message).toContain("Nenhum crédito foi cobrado");
  expect(done.chargedCredits).toBe(0);
  expect(refundCalls[0].credits).toBe(2);
});

test("falha depois de alterar mantém as alterações e cobra o que foi usado", async () => {
  turns = [
    toolTurn(100, 100),
    async () => {
      throw new Error("Falha no provedor da IA (500).");
    },
  ];
  const done = (await events(await POST(request()))).at(-1);
  expect(done.failed).toBe(true);
  expect(done.site.name).toBe("Site+add");
  expect(done.message).toContain("foram mantidas");
  expect(done.chargedCredits).toBe(3);
});

test("rodadas esgotadas terminam com mensagem em vez de balão vazio", async () => {
  turns = Array.from({ length: 12 }, () => toolTurn(0, 0));
  const done = (await events(await POST(request()))).at(-1);
  expect(done.message).toContain("continue");
});

test("sem saldo para a reserva, responde 402 em JSON sem chamar a IA", async () => {
  reserveOk = false;
  const response = await POST(request());
  expect(response.status).toBe(402);
  expect(await response.json()).toMatchObject({
    error: "Você está sem créditos.",
    topup: true,
  });
});

test("no plano Free o limite é só o saldo do próprio usuário", async () => {
  plan = "free";
  turns = [textTurn("Feito.")];
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect((await events(response)).at(-1).failed).toBe(false);
  expect(consumeCalls[0].userId).toBe("user-1");
});

test("a regra de landing page vai no prompt de todo pedido", async () => {
  turns = [textTurn("Feito.")];
  await events(await POST(request()));
  expect(systems[0]).toContain("só landing page");
});

test("chamada cortada pelo limite de saída não é aplicada: a IA é avisada e reenvia", async () => {
  turns = [
    async () => ({ ...(await toolTurn(10, 10)()), truncated: true }),
    toolTurn(10, 10),
    textTurn("Feito."),
  ];
  const list = await events(await POST(request()));
  expect(list.filter(e => e.type === "change")).toHaveLength(1);
  expect(list.at(-1).message).toBe("Feito.");
});

test("a conversa e o site ficam guardados no servidor", async () => {
  turns = [toolTurn(10, 10), textTurn("Feito.")];
  const done = (await events(await POST(request()))).at(-1);
  expect(done.saved).toBe(true);
  expect(saved).toEqual([
    { content: "crie uma página", role: "user" },
    { name: "Site+add" },
    { content: "Feito.", role: "assistant", steps: ["ferramenta add"] },
  ]);
});

test("projeto de outra pessoa é recusado antes de gastar créditos", async () => {
  const response = await POST(request("site-2"));
  expect(response.status).toBe(404);
  expect(consumeCalls).toHaveLength(0);
});
