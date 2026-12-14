import {
  buildLandingPrompt,
  LANDING_TOOLS,
  runLandingTool,
  type Site,
  siteSchema,
} from "@repo/site-builder";
import { db } from "@/lib/db";
import { pgAiBuilderUsage } from "@/lib/db/schema";
import { activeAiSubscription } from "@/lib/site-builder/ai/access";
import {
  ownsSite,
  saveAiMessage,
  saveAiSite,
} from "@/lib/site-builder/ai/chats";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import {
  actualCreditCost,
  addMonths,
  consumeCredits,
  creditBalance,
  estimateCreditCost,
  refundCredits,
} from "@/lib/site-builder/ai/credits";
import { getAiBuilderUser } from "@/lib/site-builder/ai/gate";
import {
  aiModel,
  type ProviderMessage,
  runProviderTurn,
} from "@/lib/site-builder/ai/provider";

export const dynamic = "force-dynamic";

interface Message {
  content: string;
  role: "assistant" | "user";
}

/** Rodadas com o provedor por pedido; passou disso, a IA para e pede para o usuário continuar. */
const MAX_STEPS = 12;
/** Tempo total de um pedido; mesma ideia do limite de rodadas. */
const MAX_DURATION_MS = 8 * 60_000;
/** Sinal de vida no fluxo, para proxies não derrubarem a conexão enquanto o provedor pensa. */
const HEARTBEAT_MS = 15_000;

/** Bloco em que a ferramenta mexeu: o criado (no resultado) ou o informado pela IA. */
function changedBlockId(input: unknown, result: unknown): string | undefined {
  for (const source of [result, input]) {
    const id = (source as { id?: unknown } | null)?.id;
    if (typeof id === "string") return id;
  }
  return undefined;
}

/**
 * Eventos do fluxo (NDJSON, uma linha por evento):
 * - `{ type: "ping" }`: só mantém a conexão viva;
 * - `{ type: "status", text }`: o que a IA está fazendo agora;
 * - `{ type: "change", text, site, tool, blockId? }`: uma alteração aplicada (a prévia já pode mostrar; a ferramenta e
 *   o bloco dizem aos cursores da prévia onde ir);
 * - `{ type: "done", message, site, saved, credits, chargedCredits, changes, failed }`: fim do pedido.
 * Erros antes de começar (sem permissão, sem saldo, configuração) voltam como JSON comum com status HTTP.
 */
export async function POST(request: Request) {
  const user = await getAiBuilderUser();
  if (!user) return Response.json({ error: "Sem permissão." }, { status: 403 });
  const config = atlasCreditsConfigOrNull();
  if (!config)
    return Response.json(
      { error: "O Criador com IA está indisponível no momento." },
      { status: 503 }
    );
  const subscription = await activeAiSubscription(user.id);
  if (!subscription) {
    return Response.json(
      { error: "Assine o Criador IA para continuar." },
      { status: 402 }
    );
  }
  const body = (await request.json().catch(() => null)) as {
    messages?: unknown;
    site?: unknown;
    siteId?: unknown;
  } | null;
  const parsed = siteSchema.safeParse(body?.site);
  const messages = Array.isArray(body?.messages)
    ? body.messages
        .filter((m): m is Message =>
          Boolean(
            m &&
              typeof m === "object" &&
              ((m as Message).role === "user" ||
                (m as Message).role === "assistant") &&
              typeof (m as Message).content === "string" &&
              (m as Message).content.trim()
          )
        )
        .slice(-20)
    : [];
  if (!parsed.success || !messages.length || messages.at(-1)?.role !== "user")
    return Response.json({ error: "Pedido inválido." }, { status: 400 });

  const siteId = await ownsSite(user.id, body?.siteId);
  if (!siteId)
    return Response.json({ error: "Projeto não encontrado." }, { status: 404 });

  const plan = subscription.plan;

  // Reserva a estimativa antes de chamar o provedor: dois pedidos ao mesmo tempo não usam o mesmo saldo.
  const requestId = crypto.randomUUID();
  const estimatedCost = estimateCreditCost(messages.at(-1)?.content ?? "");
  const reservation = await consumeCredits({
    credits: estimatedCost,
    metadata: { estimate: true },
    reason: "ai_builder_reserve",
    requestId: `${requestId}:reserve`,
    userId: user.id,
  });
  if (!reservation.ok) {
    return Response.json(
      {
        credits: reservation.balance,
        error: "Você está sem créditos.",
        topup: true,
      },
      { status: 402 }
    );
  }
  const reserved = reservation.charged;
  await saveAiMessage(siteId, {
    content: messages.at(-1)?.content ?? "",
    role: "user",
  });
  const refundExpiry =
    reservation.latestExpiry ??
    addMonths(new Date(), config.planValidityMonths);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const emit = (event: Record<string, unknown>) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false; // o navegador fechou a conexão
        }
      };
      const heartbeat = setInterval(() => emit({ type: "ping" }), HEARTBEAT_MS);

      let site: Site = parsed.data;
      const providerMessages: ProviderMessage[] = messages.map(m => ({
        content: m.content.slice(0, 6000),
        role: m.role,
      }));
      const changes: string[] = [];
      /** Chamadas recusadas: cada uma é texto que a IA escreve de novo, e o usuário paga. Fica no registro de uso. */
      const toolErrors: string[] = [];
      let inputTokens = 0;
      let cachedInputTokens = 0;
      let outputTokens = 0;
      let toolCallsCount = 0;
      let message = "";
      let failure: string | undefined;
      const startedAt = Date.now();
      // Igual em todas as rodadas: mudar o texto a cada rodada quebraria o cache de prompt.
      const system = buildLandingPrompt(site);
      // Só entra imagem que o próprio usuário mandou na conversa.
      const userText = messages
        .filter(m => m.role === "user")
        .map(m => m.content)
        .join("\n");

      try {
        for (let step = 0; ; step++) {
          if (step >= MAX_STEPS || Date.now() - startedAt > MAX_DURATION_MS) {
            message =
              "Fiz várias alterações e parei aqui para não demorar demais. Se quiser que eu siga, é só pedir “continue”.";
            break;
          }
          emit({
            text: step === 0 ? "Pensando…" : "Continuando…",
            type: "status",
          });
          const turn = await runProviderTurn({
            messages: providerMessages,
            signal: request.signal,
            system,
            tools: LANDING_TOOLS,
          });
          inputTokens += turn.usage.inputTokens;
          cachedInputTokens += turn.usage.cachedInputTokens ?? 0;
          outputTokens += turn.usage.outputTokens;
          if (!turn.toolCalls.length) {
            message =
              (turn.message ?? "").trim() ||
              (changes.length
                ? "Pronto. O site foi atualizado."
                : "Não encontrei o que alterar. Pode detalhar o pedido?");
            break;
          }
          providerMessages.push(turn.assistantMessage);
          for (const call of turn.toolCalls) {
            toolCallsCount += 1;
            let result: unknown;
            try {
              if (turn.truncated && call === turn.toolCalls.at(-1))
                throw new Error(
                  "A resposta passou do tamanho máximo e esta chamada chegou cortada: nada foi aplicado. Envie de novo só ela, com menos código."
                );
              const outcome = runLandingTool(
                site,
                call.name,
                call.arguments,
                userText
              );
              site = outcome.site;
              result = outcome.result;
              if (outcome.change) {
                changes.push(outcome.change);
                emit({
                  blockId: changedBlockId(call.arguments, outcome.result),
                  site,
                  text: outcome.change,
                  tool: call.name,
                  type: "change",
                });
              }
            } catch (error) {
              result = {
                error:
                  error instanceof Error
                    ? error.message
                    : "Não foi possível executar a ferramenta.",
              };
              toolErrors.push(
                `${call.name}: ${String((result as { error: string }).error).slice(0, 160)}`
              );
            }
            providerMessages.push({
              content: JSON.stringify(result).slice(0, 20_000),
              role: "tool",
              tool_call_id: call.id,
            });
          }
        }
      } catch (error) {
        failure = request.signal.aborted
          ? "Pedido cancelado."
          : error instanceof Error && error.name === "TimeoutError"
            ? "A IA demorou demais para responder."
            : error instanceof Error
              ? error.message
              : "Falha ao falar com a IA.";
        console.error("[ATLAS-IA] falha no pedido", requestId, error);
        message = changes.length
          ? `${failure} As alterações feitas até aqui foram mantidas; peça para continuar.`
          : `${failure} Nenhum crédito foi cobrado. Tente novamente em instantes.`;
      } finally {
        clearInterval(heartbeat);
      }

      // Acerto da reserva: sem nenhuma alteração por falha, devolve tudo; senão cobra o custo real.
      let charged = 0;
      try {
        if (failure && !changes.length) {
          await refundCredits({
            credits: reserved,
            expiresAt: refundExpiry,
            requestId,
            userId: user.id,
          });
        } else {
          const cost = actualCreditCost(
            inputTokens,
            outputTokens,
            toolCallsCount,
            cachedInputTokens
          );
          charged = reserved;
          if (cost > reserved) {
            const extra = await consumeCredits({
              credits: cost - reserved,
              metadata: {
                inputTokens,
                outputTokens,
                toolCalls: toolCallsCount,
              },
              partial: true,
              reason: "ai_builder_message",
              requestId: `${requestId}:extra`,
              userId: user.id,
            });
            if (extra.ok) charged += extra.charged;
          } else if (cost < reserved) {
            await refundCredits({
              credits: reserved - cost,
              expiresAt: refundExpiry,
              requestId,
              userId: user.id,
            });
            charged = cost;
          }
        }
        await db.insert(pgAiBuilderUsage).values({
          inputTokens,
          metadata: {
            cachedInputTokens,
            charged,
            failed: Boolean(failure),
            plan,
            requestId,
            toolCalls: toolCallsCount,
            ...(toolErrors.length
              ? { toolErrors: toolErrors.slice(0, 20) }
              : {}),
          },
          model: aiModel(),
          outputTokens,
          userId: user.id,
        });
      } catch (error) {
        console.error(
          "[ATLAS-IA] falha no acerto de créditos",
          requestId,
          error
        );
      }

      // Guardado aqui, e não no navegador: fechar a página no meio não perde o que já foi feito (e cobrado).
      const saved = changes.length ? await saveAiSite(siteId, site) : true;
      await saveAiMessage(siteId, {
        content: message,
        role: "assistant",
        steps: changes,
      });

      emit({
        changes,
        chargedCredits: charged,
        credits: await creditBalance(user.id).catch(() => null),
        failed: Boolean(failure),
        message,
        saved,
        site,
        type: "done",
      });
      if (open)
        try {
          controller.close();
        } catch {
          // já fechado pelo navegador
        }
    },
  });

  return new Response(stream, {
    headers: {
      "cache-control": "no-store, no-transform",
      "content-type": "application/x-ndjson; charset=utf-8",
      // nginx: entrega cada linha na hora, sem segurar em buffer.
      "x-accel-buffering": "no",
    },
  });
}
