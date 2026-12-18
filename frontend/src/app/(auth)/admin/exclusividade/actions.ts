"use server";

import { getTemplate, isWordpressTemplate } from "@repo/site-builder";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getRealUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  OWNED_EXCLUSIVITY_STATUSES,
  pgTemplateCategory,
  pgTemplateExclusivity,
  pgTemplateExclusivitySetting,
} from "@/lib/db/schema";
import { hasAreaAccess } from "@/lib/permissions/access";
import { isMasterAdmin } from "@/lib/permissions/master";
import { savePaymentSettings } from "@/lib/server/payment-settings";
import { getPremiumTemplateIds } from "@/lib/template-exclusivity/categories";
import { revokeExclusivity } from "@/lib/template-exclusivity/renewal";
import { round2 } from "@/lib/template-exclusivity/rules";

type Result = { ok: true } | { error: string; ok: false };

const PATH = "/admin/exclusividade";

async function assertAdmin(): Promise<boolean> {
  const user = await getRealUser();
  return hasAreaAccess(user, "admin_exclusivity", "edit");
}

export interface TemplateExclusivityInput {
  annualPriceBrl: number;
  enabled: boolean;
  /** Categoria Premium (só o admin master muda). Ausente = mantém como está. */
  premium?: boolean;
  templateId: string;
}

/**
 * Salva de uma vez as alterações da tabela de templates: a categoria (Normal, Premium ou Exclusivo) e o preço anual da
 * exclusividade. Tudo ou nada: se um template não passar na validação, nenhum é gravado.
 */
export async function saveTemplateExclusivities(
  input: TemplateExclusivityInput[]
): Promise<Result> {
  const user = await getRealUser();
  if (!(await hasAreaAccess(user, "admin_exclusivity", "edit"))) {
    return { error: "Acesso restrito a administradores.", ok: false };
  }
  if (!Array.isArray(input) || input.length === 0) {
    return { error: "Nenhuma alteração para salvar.", ok: false };
  }
  const master = Boolean(user && isMasterAdmin(user));
  const premiumNow = await getPremiumTemplateIds();

  const items = new Map<
    string,
    { enabled: boolean; premium: boolean; price: number }
  >();
  for (const raw of input) {
    const templateId = String(raw?.templateId ?? "");
    const template = getTemplate(templateId);
    // As cópias para sites do WordPress não são vendidas.
    if (!template || isWordpressTemplate(template.id))
      return { error: "Template não encontrado.", ok: false };
    const enabled = Boolean(raw.enabled);
    const price = round2(Number(raw.annualPriceBrl));
    const valid = Number.isFinite(price) && price > 0;
    if (enabled && !valid) {
      return {
        error: `Informe o preço anual de ${template.name}.`,
        ok: false,
      };
    }
    const premium =
      typeof raw.premium === "boolean"
        ? raw.premium
        : premiumNow.has(templateId);
    if (premium && enabled) {
      return {
        error: `${template.name} não pode ser Premium e Exclusivo ao mesmo tempo.`,
        ok: false,
      };
    }
    if (premium !== premiumNow.has(templateId) && !master) {
      return {
        error: "Só o admin master define quais templates são Premium.",
        ok: false,
      };
    }
    items.set(templateId, { enabled, premium, price: valid ? price : 0 });
  }

  const disabling = [...items]
    .filter(([, item]) => !item.enabled)
    .map(([id]) => id);
  if (disabling.length > 0) {
    const owned = await db
      .select({ templateId: pgTemplateExclusivity.templateId })
      .from(pgTemplateExclusivity)
      .where(
        and(
          inArray(pgTemplateExclusivity.templateId, disabling),
          inArray(pgTemplateExclusivity.status, [
            ...OWNED_EXCLUSIVITY_STATUSES,
            "reserved",
          ])
        )
      )
      .limit(1);
    if (owned[0]) {
      const name =
        getTemplate(owned[0].templateId)?.name ?? owned[0].templateId;
      return {
        error: `${name} tem dono (ou uma compra em andamento): a exclusividade não pode ser desligada agora.`,
        ok: false,
      };
    }
  }

  const now = new Date();
  await db.transaction(async tx => {
    for (const [templateId, item] of items) {
      await tx
        .insert(pgTemplateExclusivitySetting)
        .values({
          annualPriceBrl: item.price,
          enabled: item.enabled,
          templateId,
        })
        .onConflictDoUpdate({
          set: {
            annualPriceBrl: item.price,
            enabled: item.enabled,
            updatedAt: now,
          },
          target: pgTemplateExclusivitySetting.templateId,
        });
      // Premium só é gravado quando muda: assim quem não é master salva preços sem tocar na tabela nova.
      if (item.premium === premiumNow.has(templateId)) continue;
      if (item.premium) {
        await tx
          .insert(pgTemplateCategory)
          .values({ category: "premium", templateId })
          .onConflictDoUpdate({
            set: { category: "premium", updatedAt: now },
            target: pgTemplateCategory.templateId,
          });
      } else {
        await tx
          .delete(pgTemplateCategory)
          .where(eq(pgTemplateCategory.templateId, templateId));
      }
    }
  });

  revalidatePath(PATH);
  revalidatePath("/criador-de-sites/novo");
  return { ok: true };
}

/**
 * Retira a exclusividade (ou a reserva de checkout) do dono atual. O template
 * continua aceitando exclusividade, agora sem dono, e pode ser desligado depois.
 */
export async function revokeTemplateExclusivity(
  templateId: string
): Promise<Result> {
  if (!(await assertAdmin())) {
    return { error: "Acesso restrito a administradores.", ok: false };
  }
  if (!getTemplate(String(templateId ?? ""))) {
    return { error: "Template não encontrado.", ok: false };
  }
  if (!(await revokeExclusivity(templateId))) {
    return { error: "Este template não tem dono no momento.", ok: false };
  }
  revalidatePath(PATH);
  revalidatePath("/criador-de-sites/novo");
  return { ok: true };
}

/** Taxa do Atlas na revenda (%) e menor valor mínimo de venda permitido. */
export async function saveResaleSettings(input: {
  feePercent: number;
  minPriceBrl: number;
}): Promise<Result> {
  if (!(await assertAdmin())) {
    return { error: "Acesso restrito a administradores.", ok: false };
  }
  const fee = Number(input.feePercent);
  const min = round2(Number(input.minPriceBrl));
  if (!(Number.isFinite(fee) && fee >= 0 && fee <= 100)) {
    return { error: "A taxa precisa estar entre 0% e 100%.", ok: false };
  }
  if (!(Number.isFinite(min) && min > 0)) {
    return {
      error: "Informe um valor mínimo de venda maior que zero.",
      ok: false,
    };
  }
  await savePaymentSettings({
    templateResaleFeePercent: round2(fee),
    templateResaleMinPriceBrl: min,
  });
  revalidatePath(PATH);
  return { ok: true };
}
