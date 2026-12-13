import {
  buildAiSystemPrompt,
  LANDING_RULES,
  LANDING_TOOLS,
  runLandingTool,
  type Site,
  siteSchema,
} from "@repo/site-builder";
import { db } from "@/lib/db";
import { pgAiBuilderUsage } from "@/lib/db/schema";
import { activeAiSubscription } from "@/lib/site-builder/ai/access";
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
import { creditsLabel } from "@/lib/site-builder/ai/pricing";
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
 * - `{ type: "done", message, site, credits, chargedCredits, changes, failed }`: fim do pedido.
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
    context?: { currentTitle?: string };
    messages?: unknown;
    site?: unknown;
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
        error: `Este pedido precisa de aproximadamente ${creditsLabel(estimatedCost)}, e você tem ${creditsLabel(reservation.balance)}.`,
        topup: true,
      },
      { status: 402 }
    );
  }
  const reserved = reservation.charged;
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
      let inputTokens = 0;
      let cachedInputTokens = 0;
      let outputTokens = 0;
      let toolCallsCount = 0;
      let message = "";
      let failure: string | undefined;
      const startedAt = Date.now();
      // Igual em todas as rodadas: mudar o texto a cada rodada quebraria o cache de prompt.
      const system = `${buildAiSystemPrompt({ currentTitle: body?.context?.currentTitle, siteName: site.name })}\n\nVocê está no modo Criar com IA. O usuário quer construir uma landing page conversando. Antes de alterar, consulte o site e os tipos de bloco. Faça alterações concretas com as ferramentas disponíveis. Não invente URLs de imagens.\n\nO projeto novo começa com a página vazia e um tema neutro (branco, azul, Inter). Com a página vazia, primeiro use editar_tema para escolher cores e fontes que combinem com o negócio e depois adicione as seções, de cima para baixo. Prefira os blocos dos grupos kit* e os básicos heading, text e image, que seguem as cores do tema. Os antigos button, hero, cardGrid, stats, header e footer têm cores fixas para fundo escuro: use os equivalentes kit* ou acerte as cores com estilizar. Blocos feitos para um template específico podem aparecer sem o visual dele. Escreva textos próprios para o negócio em vez de deixar os textos de exemplo dos blocos, e não invente dados como telefone, endereço, preço ou depoimento: peça ao usuário ou deixe claro que é para trocar. Responda em português, de forma objetiva.\n\nQuando usar uma ferramenta, você pode dizer uma frase curta antes. Se nenhuma ferramenta fizer o que o usuário pediu, diga isso em vez de adivinhar. Não inclua tags XML internas ou de sistema na resposta.\n\n${LANDING_RULES}`;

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
              const outcome = runLandingTool(site, call.name, call.arguments);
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

      emit({
        changes,
        chargedCredits: charged,
        credits: await creditBalance(user.id).catch(() => null),
        failed: Boolean(failure),
        message,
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
