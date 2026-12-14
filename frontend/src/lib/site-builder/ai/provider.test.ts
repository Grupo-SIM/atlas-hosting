import { afterEach, expect, test } from "bun:test";
import {
  aiModel,
  anthropicThinking,
  type ProviderMessage,
  runProviderTurn,
} from "./provider";

const originalFetch = globalThis.fetch;
const keys = [
  "ATLAS_AI_PROVIDER",
  "ATLAS_AI_API_KEY",
  "ATLAS_AI_API_URL",
  "ATLAS_AI_MODEL",
  "ATLAS_AI_MAX_OUTPUT_TOKENS",
  "ATLAS_AI_ANTHROPIC_WORKSPACE_ID",
  "ATLAS_AI_THINKING",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
];
const originalEnv = Object.fromEntries(
  keys.map(key => [key, process.env[key]])
);
afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const key of keys) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

function setup(provider: string) {
  for (const key of keys) delete process.env[key];
  process.env.ATLAS_AI_PROVIDER = provider;
  process.env.ATLAS_AI_API_KEY = "test-key";
}

const tools = [
  {
    description: "Lê o site",
    inputSchema: { properties: {}, type: "object" },
    name: "ver_site",
  },
];

test("OpenAI: autenticação, limites e continuação de ferramentas com IDs preservados", async () => {
  setup("openai");
  delete process.env.ATLAS_AI_API_KEY;
  process.env.OPENAI_API_KEY = "openai-test";
  const requests: {
    url: string;
    headers: Headers;
    body: Record<string, unknown>;
  }[] = [];
  globalThis.fetch = (async (url, init) => {
    requests.push({
      body: JSON.parse(String(init?.body)),
      headers: new Headers(init?.headers),
      url: String(url),
    });
    return Response.json({
      choices: [
        {
          message:
            requests.length === 1
              ? {
                  content: null,
                  tool_calls: [
                    {
                      function: { arguments: "{}", name: "ver_site" },
                      id: "call_1",
                      type: "function",
                    },
                  ],
                }
              : { content: "Pronto." },
        },
      ],
      usage: { completion_tokens: 20, prompt_tokens: 100 },
    });
  }) as typeof fetch;
  const messages: ProviderMessage[] = [
    { content: "Edite meu site", role: "user" },
  ];
  const turn = await runProviderTurn({ messages, system: "Atlas", tools });
  expect(turn.toolCalls[0]).toEqual({
    arguments: {},
    id: "call_1",
    name: "ver_site",
  });
  messages.push(turn.assistantMessage, {
    content: "{}",
    role: "tool",
    tool_call_id: "call_1",
  });
  const final = await runProviderTurn({ messages, system: "Atlas", tools });
  expect(final.message).toBe("Pronto.");
  expect(final.usage).toEqual({ inputTokens: 100, outputTokens: 20 });
  expect(requests[0].url).toBe("https://api.openai.com/v1/chat/completions");
  expect(requests[0].headers.get("authorization")).toBe("Bearer openai-test");
  expect(requests[0].body.temperature).toBeUndefined();
  expect(requests[0].body.max_completion_tokens).toBe(16_000);
  expect(requests[1].body.messages).toEqual([
    { content: "Atlas", role: "system" },
    ...messages,
  ]);
});

test("Claude: API nativa, ferramentas paralelas, blocos assinados e tokens em cache", async () => {
  setup("anthropic");
  process.env.ATLAS_AI_ANTHROPIC_WORKSPACE_ID = "workspace-test";
  const requests: { headers: Headers; body: Record<string, unknown> }[] = [];
  const content = [
    { signature: "signed", thinking: "análise", type: "thinking" },
    { text: "Vou verificar.", type: "text" },
    { id: "tool_1", input: {}, name: "ver_site", type: "tool_use" },
    { id: "tool_2", input: {}, name: "ver_site", type: "tool_use" },
  ];
  globalThis.fetch = (async (url, init) => {
    expect(String(url)).toBe("https://api.anthropic.com/v1/messages");
    requests.push({
      body: JSON.parse(String(init?.body)),
      headers: new Headers(init?.headers),
    });
    return Response.json({
      content:
        requests.length === 1 ? content : [{ text: "Pronto.", type: "text" }],
      usage: {
        cache_creation_input_tokens: 30,
        cache_read_input_tokens: 50,
        input_tokens: 100,
        output_tokens: 20,
      },
    });
  }) as typeof fetch;
  const messages: ProviderMessage[] = [
    { content: "Edite meu site", role: "user" },
  ];
  const turn = await runProviderTurn({ messages, system: "Atlas", tools });
  expect(turn.usage).toEqual({
    cachedInputTokens: 50,
    inputTokens: 180,
    outputTokens: 20,
  });
  expect(turn.toolCalls).toHaveLength(2);
  messages.push(
    turn.assistantMessage,
    ...turn.toolCalls.map(call => ({
      content: "{}",
      role: "tool" as const,
      tool_call_id: call.id,
    }))
  );
  await runProviderTurn({ messages, system: "Atlas", tools });
  expect(requests[0].headers.get("x-api-key")).toBe("test-key");
  expect(requests[0].headers.get("anthropic-version")).toBe("2023-06-01");
  expect(requests[0].headers.get("anthropic-workspace-id")).toBe(
    "workspace-test"
  );
  expect(requests[0].body.system).toEqual([
    { cache_control: { type: "ephemeral" }, text: "Atlas", type: "text" },
  ]);
  // Raciocínio ligado por padrão.
  expect(requests[0].body.thinking).toEqual({ type: "adaptive" });
  expect(requests[0].body.messages).toEqual([
    {
      content: [
        {
          cache_control: { type: "ephemeral" },
          text: "Edite meu site",
          type: "text",
        },
      ],
      role: "user",
    },
  ]);
  expect(requests[0].body.tools).toEqual([
    {
      description: "Lê o site",
      input_schema: tools[0].inputSchema,
      name: "ver_site",
    },
  ]);
  expect(requests[1].body.messages).toEqual([
    { content: [{ text: "Edite meu site", type: "text" }], role: "user" },
    { content, role: "assistant" },
    {
      content: [
        { content: "{}", tool_use_id: "tool_1", type: "tool_result" },
        {
          cache_control: { type: "ephemeral" },
          content: "{}",
          tool_use_id: "tool_2",
          type: "tool_result",
        },
      ],
      role: "user",
    },
  ]);
  // O histórico guardado não leva a marcação de cache.
  expect(JSON.stringify(messages)).not.toContain("cache_control");
});

test("Claude: raciocínio estendido desligado por padrão no formato de cada modelo", () => {
  expect(anthropicThinking("claude-sonnet-5-5", false)).toEqual({
    thinking: { type: "between_tools" },
  });
  expect(anthropicThinking("claude-opus-5-5", false)).toEqual({
    output_config: { effort: "low" },
  });
  expect(anthropicThinking("claude-fable-5-2", false)).toEqual({
    output_config: { effort: "low" },
  });
  for (const model of [
    "claude-haiku-5-5",
    "claude-opus-5",
    "claude-sonnet-5",
    "claude-opus-4-8",
  ])
    expect(anthropicThinking(model, false)).toEqual({
      thinking: { type: "disabled" },
    });
  expect(anthropicThinking("claude-sonnet-4-6", false)).toEqual({});
  expect(anthropicThinking("claude-haiku-4-5", false)).toEqual({});
  expect(anthropicThinking("claude-sonnet-5-5", true)).toEqual({
    thinking: { type: "adaptive" },
  });
  expect(anthropicThinking("claude-haiku-4-5", true)).toEqual({});
});

test("Claude: ATLAS_AI_MAX_OUTPUT_TOKENS e ATLAS_AI_THINKING chegam à requisição", async () => {
  setup("anthropic");
  process.env.ATLAS_AI_MODEL = "claude-sonnet-5-5";
  process.env.ATLAS_AI_MAX_OUTPUT_TOKENS = "16000";
  const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({
      content: [{ text: "ok", type: "text" }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  }) as typeof fetch;
  const messages: ProviderMessage[] = [{ content: "Oi", role: "user" }];
  await runProviderTurn({ messages, system: "Atlas", tools });
  process.env.ATLAS_AI_THINKING = "off";
  await runProviderTurn({ messages, system: "Atlas", tools });
  expect(bodies[0].max_tokens).toBe(16000);
  expect(bodies[0].thinking).toEqual({ type: "adaptive" });
  expect(bodies[1].thinking).toEqual({ type: "between_tools" });
});

test("mantém endpoint/modelo personalizados e modo compatível anterior", async () => {
  setup("compatible");
  delete process.env.ATLAS_AI_PROVIDER;
  expect(aiModel()).toBe("deepseek-flash");
  process.env.ATLAS_AI_API_URL = "https://example.com/chat/completions";
  process.env.ATLAS_AI_MODEL = "custom-model";
  globalThis.fetch = (async (url, init) => {
    expect(String(url)).toBe("https://example.com/chat/completions");
    expect(JSON.parse(String(init?.body)).model).toBe("custom-model");
    return Response.json({
      choices: [{ message: { content: "ok" } }],
      usage: {},
    });
  }) as typeof fetch;
  expect(
    (await runProviderTurn({ messages: [], system: "Atlas", tools: [] }))
      .message
  ).toBe("ok");
});

test("falhas de credenciais e respostas inválidas não viram sucesso silencioso", async () => {
  setup("openai");
  globalThis.fetch = (async () =>
    Response.json(
      { error: { message: "test-key" } },
      { status: 401 }
    )) as unknown as typeof fetch;
  await expect(
    runProviderTurn({ messages: [], system: "Atlas", tools })
  ).rejects.toThrow("recusou as credenciais");
  globalThis.fetch = (async () =>
    Response.json({ choices: [] })) as unknown as typeof fetch;
  await expect(
    runProviderTurn({ messages: [], system: "Atlas", tools })
  ).rejects.toThrow("Resposta inválida");
  process.env.ATLAS_AI_PROVIDER = "typo";
  await expect(
    runProviderTurn({ messages: [], system: "Atlas", tools })
  ).rejects.toThrow("ATLAS_AI_PROVIDER");
});

test("configuração incompleta não faz chamada e cancelamento chega ao fetch", async () => {
  setup("openai");
  delete process.env.ATLAS_AI_API_KEY;
  let calls = 0;
  globalThis.fetch = (async (_url, init) => {
    calls++;
    init?.signal?.throwIfAborted();
    return Response.json({ choices: [{ message: { content: "ok" } }] });
  }) as typeof fetch;
  await expect(
    runProviderTurn({ messages: [], system: "Atlas", tools })
  ).rejects.toThrow("chave de API");
  expect(calls).toBe(0);
  process.env.ATLAS_AI_API_KEY = "test-key";
  const controller = new AbortController();
  controller.abort();
  await expect(
    runProviderTurn({
      messages: [],
      signal: controller.signal,
      system: "Atlas",
      tools,
    })
  ).rejects.toThrow();
});

test("não ignora argumentos de ferramentas malformados", async () => {
  setup("openai");
  globalThis.fetch = (async () =>
    Response.json({
      choices: [
        {
          message: {
            tool_calls: [
              {
                function: { arguments: "{broken", name: "ver_site" },
                id: "bad",
              },
            ],
          },
        },
      ],
    })) as unknown as typeof fetch;
  await expect(
    runProviderTurn({ messages: [], system: "Atlas", tools })
  ).rejects.toThrow();
});

test("imagem anexada: cada provedor recebe no seu formato, e o `compatible` só o texto", async () => {
  const bodies: Record<string, unknown>[] = [];
  const messages: ProviderMessage[] = [
    {
      content: "igual a este print",
      images: [{ data: "AAAA", mediaType: "image/webp" }],
      role: "user",
    },
  ];
  for (const provider of ["anthropic", "openai", "compatible"]) {
    setup(provider);
    globalThis.fetch = (async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json({
        choices: [{ message: { content: "Ok." } }],
        content: [{ text: "Ok.", type: "text" }],
      });
    }) as typeof fetch;
    await runProviderTurn({ messages, system: "s", tools: [] });
  }
  expect(bodies[0]?.messages).toMatchObject([
    {
      content: [
        {
          source: { data: "AAAA", media_type: "image/webp", type: "base64" },
          type: "image",
        },
        { text: "igual a este print", type: "text" },
      ],
      role: "user",
    },
  ]);
  expect((bodies[1]?.messages as unknown[] | undefined)?.[1]).toEqual({
    content: [
      { image_url: { url: "data:image/webp;base64,AAAA" }, type: "image_url" },
      { text: "igual a este print", type: "text" },
    ],
    role: "user",
  });
  expect((bodies[2]?.messages as unknown[] | undefined)?.[1]).toEqual({
    content: "igual a este print",
    role: "user",
  });
});
