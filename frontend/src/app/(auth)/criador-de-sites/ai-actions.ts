"use server";

import { randomUUID } from "node:crypto";
import { LANDING_TEMPLATE_ID, landingSite } from "@repo/site-builder";
import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import {
  pgAiBuilderSubscription,
  pgBuilderSite,
  pgInvoice,
} from "@/lib/db/schema";
import { FORBIDDEN_MESSAGE, getBuilderUser } from "@/lib/site-builder/access";
import { activeAiSubscription } from "@/lib/site-builder/ai/access";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import { creditBalance, onlyFreeCredits } from "@/lib/site-builder/ai/credits";
import { getAiBuilderUser } from "@/lib/site-builder/ai/gate";
import {
  type AiBillingCycle,
  type AiPlan,
  ATLAS_CREDITS_PREFIX,
  aiQuote,
} from "@/lib/site-builder/ai/pricing";
import {
  isWorkerConfigured,
  workerDisconnect,
  workerFinishLogin,
  workerStartLogin,
  workerStatus,
} from "@/lib/site-builder/ai/worker";
import { isSubaccount } from "@/lib/site-builder/members";

/** Estado da conexão Claude do usuário (assinatura dele, guardada no claude-worker). */
export type AiStatusResult =
  | { available: false }
  | { available: true; connected: false }
  | { available: true; connected: true; email?: string; plan?: string };

interface Failure {
  error: string;
  ok: false;
}

const UNAVAILABLE =
  "Não foi possível falar com o servidor da IA. Tente de novo em instantes.";

export async function getAiStatus(): Promise<AiStatusResult | Failure> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  if (!isWorkerConfigured()) return { available: false };
  try {
    const status = await workerStatus(user.id);
    return status.connected
      ? {
          available: true,
          connected: true,
          email: status.email,
          plan: status.plan,
        }
      : { available: true, connected: false };
  } catch (error) {
    console.error("[Atlas IA] status", error);
    return { error: UNAVAILABLE, ok: false };
  }
}

export async function startAiLogin(): Promise<
  { loginId: string; ok: true; url: string } | Failure
> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    return { ok: true, ...(await workerStartLogin(user.id)) };
  } catch (error) {
    console.error("[Atlas IA] iniciar login", error);
    return {
      error: error instanceof Error ? error.message : UNAVAILABLE,
      ok: false,
    };
  }
}

export async function finishAiLogin(
  loginId: string,
  code: string
): Promise<{ email?: string; ok: true; plan?: string } | Failure> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  if (!code.trim())
    return { error: "Cole o código que o Claude mostrou.", ok: false };
  try {
    const status = await workerFinishLogin(user.id, loginId, code);
    if (!status.connected) {
      return {
        error: "O código não foi aceito. Gere um link novo e tente de novo.",
        ok: false,
      };
    }
    return { email: status.email, ok: true, plan: status.plan };
  } catch (error) {
    console.error("[Atlas IA] concluir login", error);
    return {
      error: error instanceof Error ? error.message : UNAVAILABLE,
      ok: false,
    };
  }
}

export async function disconnectAi(): Promise<{ ok: true } | Failure> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    await workerDisconnect(user.id);
    return { ok: true };
  } catch (error) {
    console.error("[Atlas IA] desconectar", error);
    return { error: UNAVAILABLE, ok: false };
  }
}

const CREDITS_UNAVAILABLE =
  "Os planos do Atlas Créditos estão indisponíveis no momento. Tente mais tarde.";

export async function createAiSite(name: string) {
  const user = await getAiBuilderUser();
  if (!user || !(await activeAiSubscriptionFor(user.id))) {
    return {
      error: "Assine o Criador IA antes de criar um site.",
      ok: false as const,
    };
  }
  if (await isSubaccount(user.id))
    return { error: FORBIDDEN_MESSAGE, ok: false as const };
  const title = name.trim();
  if (!title || title.length > 120)
    return {
      error: "Informe um nome de até 120 caracteres.",
      ok: false as const,
    };
  // Começa em branco, sem template: a IA monta a página do zero.
  const [site] = await db
    .insert(pgBuilderSite)
    .values({
      content: landingSite(title),
      name: title,
      templateId: LANDING_TEMPLATE_ID,
      userId: user.id,
    })
    .returning({ id: pgBuilderSite.id });
  if (!site)
    return { error: "Não foi possível criar o projeto.", ok: false as const };
  revalidatePath("/criador-de-sites");
  return { ok: true as const, siteId: site.id };
}

async function activeAiSubscriptionFor(userId: string) {
  return activeAiSubscription(userId);
}

export async function getAiBuilderAccess() {
  const user = await getAiBuilderUser();
  if (!user)
    return {
      active: false,
      credits: 0,
      error: FORBIDDEN_MESSAGE,
      freeToday: false,
      paid: null,
    };
  const subscription = await activeAiSubscription(user.id);
  return {
    active: Boolean(subscription),
    credits: await creditBalance(user.id),
    /** O saldo é só a cota grátis de hoje. */
    freeToday: await onlyFreeCredits(user.id),
    /** Assinatura paga em vigor; `renews` é falso quando já foi cancelada. */
    paid:
      subscription && subscription.plan !== "free"
        ? {
            periodEnd: subscription.currentPeriodEnd,
            plan: subscription.plan,
            renews: subscription.status !== "canceled",
          }
        : null,
    plan: subscription?.plan ?? null,
  };
}

/** Para a recorrência no cartão. O acesso continua até o fim do período já pago. */
export async function cancelAiBuilderSubscription(): Promise<
  { ok: true } | Failure
> {
  const user = await getAiBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  try {
    await db
      .update(pgAiBuilderSubscription)
      .set({ status: "canceled" })
      .where(
        and(
          eq(pgAiBuilderSubscription.userId, user.id),
          ne(pgAiBuilderSubscription.plan, "free"),
          inArray(pgAiBuilderSubscription.status, ["active", "past_due"])
        )
      );
  } catch (error) {
    console.error("[ATLAS-CREDITS] falha ao cancelar assinatura", error);
    return {
      error: "Não foi possível cancelar a assinatura. Tente de novo.",
      ok: false,
    };
  }
  revalidatePath("/criador-de-sites/novo/ia");
  return { ok: true };
}

export async function createAiBuilderSubscription(input: {
  plan: AiPlan;
  credits: number;
  cycle: AiBillingCycle;
}) {
  const user = await getAiBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false as const };
  const config = atlasCreditsConfigOrNull();
  if (!config) return { error: CREDITS_UNAVAILABLE, ok: false as const };
  const quote = aiQuote(config.plans, input.plan, input.credits, input.cycle);
  if (!quote)
    return {
      error: "Plano ou quantidade de créditos inválidos.",
      ok: false as const,
    };

  const [subscription] = await db
    .insert(pgAiBuilderSubscription)
    .values({ plan: quote.plan, userId: user.id })
    .returning({ id: pgAiBuilderSubscription.id });
  if (!subscription)
    return {
      error: "Não foi possível iniciar a assinatura.",
      ok: false as const,
    };
  const amount = quote.amount;
  const [invoice] = await db
    .insert(pgInvoice)
    .values({
      amount,
      currency: "BRL",
      description: `Atlas Créditos ${quote.plan === "pro" ? "Pro" : "Business"} — ${quote.credits} créditos/mês · ${quote.cycle === "annual" ? "anual" : "mensal"}`,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      metadata: {
        aiBuilder: {
          credits: quote.credits,
          cycle: quote.cycle,
          plan: quote.plan,
          subscriptionId: subscription.id,
        },
      },
      orgId: user.organization.id,
      reference: `${ATLAS_CREDITS_PREFIX}${subscription.id}`,
      status: "pending",
      type: "subscription",
      userId: user.id,
    })
    .returning({ id: pgInvoice.id });
  return invoice
    ? { ok: true as const, redirect: `/checkout/${invoice.id}` }
    : { error: "Não foi possível criar a cobrança.", ok: false as const };
}

export async function startFreeAiBuilder() {
  const user = await getAiBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false as const };
  const existing = await activeAiSubscription(user.id);
  if (!existing)
    await db
      .insert(pgAiBuilderSubscription)
      .values({ plan: "free", status: "active", userId: user.id });
  return { ok: true as const, redirect: "/criador-de-sites/novo/ia" };
}

export async function createAiBuilderTopup(credits: number) {
  const user = await getAiBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false as const };
  const config = atlasCreditsConfigOrNull();
  if (!config) return { error: CREDITS_UNAVAILABLE, ok: false as const };
  const topup = config.topups.find(row => row.credits === credits);
  if (!topup)
    return { error: "Pacote de créditos inválido.", ok: false as const };
  const amount = topup.price;
  const reference = `${ATLAS_CREDITS_PREFIX}${randomUUID()}`;
  const [invoice] = await db
    .insert(pgInvoice)
    .values({
      amount,
      currency: "BRL",
      description: `Atlas Créditos — ${credits} créditos extras`,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      metadata: { aiBuilderTopup: { credits } },
      orgId: user.organization.id,
      reference,
      status: "pending",
      type: "subscription",
      userId: user.id,
    })
    .returning({ id: pgInvoice.id });
  return invoice
    ? { ok: true as const, redirect: `/checkout/${invoice.id}` }
    : { error: "Não foi possível criar a cobrança.", ok: false as const };
}
