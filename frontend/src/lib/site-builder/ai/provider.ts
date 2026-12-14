import type { AiToolDef } from "@repo/site-builder";

export interface ProviderUsage {
  /** Entrada total (nova + gravada em cache + lida do cache). */
  inputTokens: number;
  outputTokens: number;
  /** Parte da entrada lida do cache do Claude (custa ~10% do preço normal). */
  cachedInputTokens?: number;
}

/** Imagem que a IA vê (base64, sem o prefixo `data:`). */
export interface ProviderImage {
  data: string;
  mediaType: string;
}

export interface ProviderMessage {
  content: string;
  /**
   * Imagens anexadas pelo usuário ou prints de um link aberto (`role: "tool"`). O provedor `compatible` não as recebe
   * (nem todo modelo aceita), e na OpenAI resultado de ferramenta vai só com o texto.
   */
  images?: ProviderImage[];
  role: "assistant" | "user" | "tool";
  tool_call_id?: string;
  tool_calls?: unknown[];
  /** Conteúdo nativo do Claude, incluindo tool_use e eventuais blocos assinados. */
  nativeContent?: unknown[];
}

export interface ProviderTurn {
  assistantMessage: ProviderMessage;
  message?: string;
  toolCalls: { arguments: Record<string, unknown>; id: string; name: string }[];
  /** A resposta bateu no limite de saída: a última chamada de ferramenta pode ter chegado pela metade. */
  truncated?: boolean;
  usage: ProviderUsage;
}

type Provider = "openai" | "anthropic" | "compatible";

export function aiProvider(): Provider {
  const value = process.env.ATLAS_AI_PROVIDER?.trim().toLowerCase();
  if (!value || value === "compatible") return "compatible";
  if (value === "openai") return "openai";
  if (value === "anthropic" || value === "claude") return "anthropic";
  throw new Error(
    "ATLAS_AI_PROVIDER deve ser openai, anthropic ou compatible."
  );
}

export function aiModel() {
  const provider = aiProvider();
  return (
    process.env.ATLAS_AI_MODEL?.trim() ||
    (provider === "anthropic"
      ? "claude-sonnet-4-6"
      : provider === "openai"
        ? "gpt-5.4-mini"
        : "deepseek-flash")
  );
}

function configuration() {
  const provider = aiProvider();
  const key =
    process.env.ATLAS_AI_API_KEY?.trim() ||
    (provider === "openai"
      ? process.env.OPENAI_API_KEY?.trim()
      : provider === "anthropic"
        ? process.env.ANTHROPIC_API_KEY?.trim()
        : undefined);
  if (!key)
    throw new Error("Configure a chave de API do provedor da Atlas IA.");
  const endpoint =
    process.env.ATLAS_AI_API_URL?.trim() ||
    (provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : provider === "anthropic"
        ? "https://api.anthropic.com/v1/messages"
        : "https://api.deepseek.com/chat/completions");
  const maxTokens = Number(process.env.ATLAS_AI_MAX_OUTPUT_TOKENS || 16_000);
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1)
    throw new Error("ATLAS_AI_MAX_OUTPUT_TOKENS deve ser um inteiro positivo.");
  return { endpoint, key, maxTokens, model: aiModel(), provider };
}

/**
 * Raciocínio estendido do Claude: ligado por padrão, porque a IA planeja a página antes de escrever
 * (`ATLAS_AI_THINKING=off` desliga, para gastar menos). Cada família desliga de um jeito, e enviar o
 * formato errado é erro 400:
 * - Sonnet 5.5: `between_tools` (recusa `disabled`);
 * - Opus 5.5, Fable e Mythos: não desligam; o mínimo é `effort: low`;
 * - Haiku 5.5, Opus 5, Sonnet 5, Opus 4.8/4.7: `disabled`;
 * - Sonnet/Opus 4.6 e anteriores: já ficam sem raciocínio quando o campo é omitido.
 */
export function anthropicThinking(
  model: string,
  enabled = process.env.ATLAS_AI_THINKING?.trim().toLowerCase() !== "off"
): Record<string, unknown> {
  const id = model.toLowerCase();
  if (enabled)
    return /claude-(opus|sonnet|haiku)-(4-[678]|5)|claude-(fable|mythos)/.test(
      id
    )
      ? { thinking: { type: "adaptive" } }
      : {};
  if (id.startsWith("claude-sonnet-5-5"))
    return { thinking: { type: "between_tools" } };
  if (/^claude-(opus-5-5|fable|mythos)/.test(id))
    return { output_config: { effort: "low" } };
  if (/^claude-(haiku-5-5|opus-5|sonnet-5|opus-4-[78])/.test(id))
    return { thinking: { type: "disabled" } };
  return {};
}

const EPHEMERAL = { type: "ephemeral" } as const;

/**
 * Cache de prompt do Claude. Ferramentas + system são iguais em todas as rodadas de um
 * pedido, e cada rodada reenvia o histórico inteiro: marcar o system e o último bloco faz
 * a rodada seguinte ler esse prefixo do cache (~10% do preço) em vez de pagar tudo de novo.
 */
function withCacheBreakpoint(
  messages: ReturnType<typeof anthropicMessages>
): ReturnType<typeof anthropicMessages> {
  const last = messages.at(-1);
  const block = last?.content.at(-1);
  if (!last || !block || typeof block !== "object") return messages;
  return [
    ...messages.slice(0, -1),
    {
      ...last,
      content: [
        ...last.content.slice(0, -1),
        { ...(block as object), cache_control: EPHEMERAL },
      ],
    },
  ];
}

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Resposta inválida do provedor da IA.");
  return value as Record<string, unknown>;
};
const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;

const anthropicImage = (image: ProviderImage) => ({
  source: { data: image.data, media_type: image.mediaType, type: "base64" },
  type: "image",
});

/** Resultados paralelos de ferramentas precisam ir juntos numa mensagem user do Claude. */
function anthropicMessages(messages: ProviderMessage[]) {
  const output: { role: "assistant" | "user"; content: unknown[] }[] = [];
  for (const message of messages) {
    const role = message.role === "tool" ? "user" : message.role;
    const content =
      message.role === "tool"
        ? [
            {
              content: message.images?.length
                ? [
                    { text: message.content, type: "text" },
                    ...message.images.map(anthropicImage),
                  ]
                : message.content,
              tool_use_id: message.tool_call_id,
              type: "tool_result",
            },
          ]
        : (message.nativeContent ?? [
            ...(message.images ?? []).map(anthropicImage),
            { text: message.content, type: "text" },
          ]);
    const previous = output.at(-1);
    if (previous?.role === role) previous.content.push(...content);
    else output.push({ content: [...content], role });
  }
  return output;
}

/** Páginas completas passam de 2 minutos por rodada. O `fetch` do Node desiste sozinho aos 5. */
const TURN_MS = 290_000;

export async function runProviderTurn(input: {
  messages: ProviderMessage[];
  signal?: AbortSignal;
  system: string;
  tools: AiToolDef[];
}): Promise<ProviderTurn> {
  const config = configuration();
  const anthropic = config.provider === "anthropic";
  const body = anthropic
    ? {
        max_tokens: config.maxTokens,
        messages: withCacheBreakpoint(anthropicMessages(input.messages)),
        model: config.model,
        system: [
          { cache_control: EPHEMERAL, text: input.system, type: "text" },
        ],
        ...anthropicThinking(config.model),
        ...(input.tools.length
          ? {
              tools: input.tools.map(tool => ({
                description: tool.description,
                input_schema: tool.inputSchema,
                name: tool.name,
              })),
            }
          : {}),
      }
    : {
        model: config.model,
        ...(config.provider === "openai"
          ? { max_completion_tokens: config.maxTokens }
          : { max_tokens: config.maxTokens }),
        // Omitir temperature mantém compatibilidade com modelos de raciocínio GPT.
        messages: [
          { content: input.system, role: "system" },
          ...input.messages.map(({ images, nativeContent: _, ...message }) =>
            images?.length &&
            config.provider === "openai" &&
            message.role === "user"
              ? {
                  ...message,
                  content: [
                    ...images.map(image => ({
                      image_url: {
                        url: `data:${image.mediaType};base64,${image.data}`,
                      },
                      type: "image_url",
                    })),
                    { text: message.content, type: "text" },
                  ],
                }
              : message
          ),
        ],
        ...(input.tools.length
          ? {
              tools: input.tools.map(tool => ({
                function: {
                  description: tool.description,
                  name: tool.name,
                  parameters: tool.inputSchema,
                },
                type: "function",
              })),
            }
          : {}),
      };
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (anthropic) {
    headers["x-api-key"] = config.key;
    headers["anthropic-version"] = "2023-06-01";
    if (process.env.ATLAS_AI_ANTHROPIC_WORKSPACE_ID?.trim())
      headers["anthropic-workspace-id"] =
        process.env.ATLAS_AI_ANTHROPIC_WORKSPACE_ID.trim();
  } else headers.authorization = `Bearer ${config.key}`;
  const timeout = AbortSignal.timeout(TURN_MS);
  const response = await fetch(config.endpoint, {
    body: JSON.stringify(body),
    headers,
    method: "POST",
    signal: input.signal ? AbortSignal.any([input.signal, timeout]) : timeout,
  });
  const raw: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // Não devolve payloads do provedor (podem conter dados da requisição) ao usuário.
    throw new Error(
      response.status === 401 || response.status === 403
        ? "A API da IA recusou as credenciais. Confira a chave e o acesso ao modelo."
        : response.status === 429
          ? "O provedor da IA atingiu seu limite de uso. Tente novamente em instantes."
          : `Falha no provedor da IA (${response.status}).`
    );
  }
  const data = record(raw);
  const usage = data.usage ? record(data.usage) : {};
  if (anthropic) {
    if (!Array.isArray(data.content))
      throw new Error("Resposta inválida do Claude.");
    const blocks = data.content.map(record);
    const message = blocks
      .filter(block => block.type === "text")
      .map(block => String(block.text ?? ""))
      .join("\n");
    const toolCalls = blocks
      .filter(block => block.type === "tool_use")
      .map(block => {
        if (typeof block.id !== "string" || typeof block.name !== "string")
          throw new Error("Ferramenta inválida na resposta do Claude.");
        return {
          arguments: record(block.input),
          id: block.id,
          name: block.name,
        };
      });
    return {
      assistantMessage: {
        content: message,
        nativeContent: data.content,
        role: "assistant",
      },
      message,
      toolCalls,
      truncated: data.stop_reason === "max_tokens",
      usage: {
        cachedInputTokens: count(usage.cache_read_input_tokens),
        inputTokens:
          count(usage.input_tokens) +
          count(usage.cache_creation_input_tokens) +
          count(usage.cache_read_input_tokens),
        outputTokens: count(usage.output_tokens),
      },
    };
  }
  if (!Array.isArray(data.choices) || !data.choices.length)
    throw new Error("Resposta inválida da API da IA.");
  const choice = record(data.choices[0]);
  const assistant = record(choice.message);
  const message =
    typeof assistant.content === "string" ? assistant.content : "";
  const calls = Array.isArray(assistant.tool_calls) ? assistant.tool_calls : [];
  const truncated = choice.finish_reason === "length";
  /** Chamada cortada no limite de saída vem com JSON pela metade: segue vazia, e quem chama pede o reenvio. */
  const parse = (json: string) => {
    try {
      return record(JSON.parse(json));
    } catch (error) {
      if (truncated) return {};
      throw error;
    }
  };
  const toolCalls = calls.map(call => {
    const item = record(call);
    const fn = record(item.function);
    if (
      typeof item.id !== "string" ||
      typeof fn.name !== "string" ||
      typeof fn.arguments !== "string"
    )
      throw new Error("Ferramenta inválida na resposta da IA.");
    return {
      arguments: parse(fn.arguments),
      id: item.id,
      name: fn.name,
    };
  });
  return {
    assistantMessage: {
      content: message,
      role: "assistant",
      ...(calls.length ? { tool_calls: calls } : {}),
    },
    message,
    toolCalls,
    truncated,
    usage: {
      inputTokens: count(usage.prompt_tokens),
      outputTokens: count(usage.completion_tokens),
    },
  };
}
