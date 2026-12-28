"use server";

import { cleanMaintenanceText } from "@repo/site-builder";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import {
  pgBuilderHostingSubscription,
  pgBuilderPublication,
  pgBuilderSite,
} from "@/lib/db/schema";
import { cancelSiteHosting } from "@/lib/server/site-hosting/renewal";
import {
  FORBIDDEN_MESSAGE,
  getBuilderUser,
  hasComplimentaryAtlasHosting,
} from "@/lib/site-builder/access";
import { getAtlasHostingConfig } from "@/lib/site-builder/config";
import { getAdminMode, resolveSiteActor } from "@/lib/site-builder/delegation";
import {
  applyMaintenance,
  type MaintenanceResult,
} from "@/lib/site-builder/maintenance";
import { recordPostEvents } from "@/lib/site-builder/post-events";
import { publishLogger } from "@/lib/site-builder/publishLog";
import {
  currentPublication,
  type PublishInput,
  runPublish,
} from "@/lib/site-builder/runPublish";
import { takeDown } from "@/lib/site-builder/takedown";

const NEEDS_APPROVAL =
  "Este site é de um cliente e as suas alterações dependem de validação. Publicar fica para depois de aprovadas (ou com o dono).";

const POSTS_ONLY =
  "Usuários da equipe só publicam de novo no endereço que a conta principal já configurou.";
const POSTS_ONLY_FORBIDDEN = "Isto é só com a conta principal (dona do site).";
const NO_PUBLISH =
  "Seu acesso não permite publicar. Peça ao administrador da conta.";

type Result<T = object> = ({ ok: true } & T) | { error: string; ok: false };

export type { PublishInput };

/**
 * Publica direto, sem passar pelo caixa. Vale para subdomínio grátis, domínio
 * que já é da conta e VPS do próprio cliente. Hospedagem paga na VM do Atlas é
 * recusada aqui pelo `runPublish` enquanto não houver assinatura — esse caminho
 * passa por `startPublishCheckout`.
 */
export async function publishSite(
  input: PublishInput
): Promise<Result<{ domain: string }>> {
  const user = await getBuilderUser();
  if (!user) {
    publishLogger(input.target).warn(
      "publishSite recusado: sem acesso ao Criador de Sites",
      {
        siteId: input.siteId,
      }
    );
    return { error: FORBIDDEN_MESSAGE, ok: false };
  }

  // O dono publica como sempre; um admin liberado pelo master publica como o dono (e só sem exigir aprovação).
  const actor = await resolveSiteActor(user, input.siteId);
  if (actor?.delegated && (await getAdminMode(user.id)) !== "auto") {
    return { error: NEEDS_APPROVAL, ok: false };
  }
  // Usuário da equipe: só com "Publicar", e só de novo no mesmo endereço e servidor da publicação atual.
  if (actor?.member && !actor.member.permissions.includes("publish"))
    return { error: NO_PUBLISH, ok: false };
  if (actor?.member) {
    const current = await currentPublication(actor.site.id);
    const same =
      current &&
      current.kind === input.kind &&
      current.target === input.target &&
      (current.vpsNodeId ?? undefined) === (input.vpsNodeId ?? undefined) &&
      (input.kind === "subdomain"
        ? current.domain.startsWith(`${input.label ?? ""}.`)
        : current.domain === input.domain);
    if (!same) return { error: POSTS_ONLY, ok: false };
  }
  const result = await runPublish(
    actor
      ? { id: actor.owner.id, organizationId: actor.owner.organizationId }
      : { id: user.id, organizationId: user.organization?.id },
    input,
    {
      skipHostingCheck:
        input.target === "atlas_vm" && hasComplimentaryAtlasHosting(),
    }
  );
  if (!result.ok) return result;

  revalidatePath(`/criador-de-sites/${input.siteId}/publicar`);
  revalidatePath("/criador-de-sites");
  return result;
}

/**
 * Tira o site do ar (servidor, Caddy e DNS) e libera o endereço para outro uso. A assinatura da hospedagem não renova:
 * o mês já pago continua valendo, e publicar de novo dentro dele não cobra.
 */
export async function unpublishSite(input: {
  password?: string;
  siteId: string;
}): Promise<Result> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const actor = await resolveSiteActor(user, input.siteId);
  if (!actor) return { error: "Site não encontrado.", ok: false };
  if (actor.member) return { error: POSTS_ONLY_FORBIDDEN, ok: false };
  if (actor.delegated && (await getAdminMode(user.id)) !== "auto") {
    return { error: NEEDS_APPROVAL, ok: false };
  }
  const site = actor.site;

  const publication = await currentPublication(site.id);
  if (!publication) return { ok: true };

  const result = await takeDown(actor.owner.id, publication, input.password, {
    detachOnSshFailure: true,
  });
  if (!result.ok) return result;
  const hosting = await db.query.pgBuilderHostingSubscription.findFirst({
    where: eq(pgBuilderHostingSubscription.siteId, site.id),
  });
  if (hosting) {
    const cancelled = await cancelSiteHosting(hosting);
    if (!cancelled.ok) return cancelled;
  }
  revalidatePath(`/criador-de-sites/${site.id}/publicar`);
  revalidatePath("/criador-de-sites");
  return { ok: true };
}

/**
 * Liga ou desliga o modo manutenção (switch "Manutenção" do editor). Com o site no ar, troca no servidor o site pela
 * página de manutenção (ou volta o site); depois grava o estado no site, para valer também ao publicar de novo.
 * `text` vazio = a mensagem do template.
 */
export async function setSiteMaintenance(input: {
  on: boolean;
  password?: string;
  siteId: string;
  text: string;
}): Promise<MaintenanceResult> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const actor = await resolveSiteActor(user, input.siteId);
  if (!actor) return { error: "Site não encontrado.", ok: false };
  if (actor.member) return { error: POSTS_ONLY_FORBIDDEN, ok: false };
  if (actor.delegated && (await getAdminMode(user.id)) !== "auto") {
    return { error: NEEDS_APPROVAL, ok: false };
  }
  const site = actor.site;
  const text = cleanMaintenanceText(input.text ?? "");
  const content = {
    ...site.content,
    theme: {
      ...site.content.theme,
      maintenance: input.on ? "on" : "off",
      maintenanceText: text,
    },
  };

  const result = await applyMaintenance({
    on: input.on,
    ownerId: actor.owner.id,
    password: input.password,
    publication: await currentPublication(site.id),
    site: content,
    templateId: site.templateId,
  });
  if (!result.ok) return result;

  // Só as duas chaves do tema, numa atualização só: não sobrescreve o que o editor salvou nesse meio-tempo.
  await db
    .update(pgBuilderSite)
    .set({
      content: sql`jsonb_set(jsonb_set(${pgBuilderSite.content}, '{theme,maintenance}', to_jsonb(${content.theme.maintenance}::text)), '{theme,maintenanceText}', to_jsonb(${text}::text))`,
      updatedAt: new Date(),
    })
    .where(eq(pgBuilderSite.id, site.id));
  revalidatePath("/criador-de-sites");
  return result;
}

/** Publica de novo no mesmo endereço e servidor da última publicação — usado pelo "Publicar agora" do editor. */
export async function republishSite(input: {
  password?: string;
  siteId: string;
}): Promise<Result<{ domain: string }>> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const actor = await resolveSiteActor(user, input.siteId);
  if (!actor) return { error: "Site não encontrado.", ok: false };
  const site = actor.site;

  const publication = await db.query.pgBuilderPublication.findFirst({
    where: eq(pgBuilderPublication.siteId, site.id),
  });
  if (!publication) {
    publishLogger("-").warn(
      "Republicar recusado: o site ainda não tem publicação",
      {
        siteId: site.id,
      }
    );
    return { error: "Defina onde publicar este site primeiro.", ok: false };
  }
  publishLogger(publication.target).info("Republicando no mesmo endereço", {
    domain: publication.domain,
    passwordProvided: Boolean(input.password),
    siteId: site.id,
    vpsNodeId: publication.vpsNodeId,
  });

  const { baseDomain } = getAtlasHostingConfig();
  const label =
    publication.kind === "subdomain" && baseDomain
      ? publication.domain.replace(`.${baseDomain}`, "")
      : undefined;

  const result = await publishSite({
    domain: publication.domain,
    kind: publication.kind,
    label,
    password: input.password,
    siteId: site.id,
    target: publication.target,
    vpsNodeId: publication.vpsNodeId ?? undefined,
  });
  if (result.ok) {
    // Quantos posts foram ao ar e os mais novos: post que some aparece como ausente entre duas publicações.
    const [now] = await db
      .select({ content: pgBuilderSite.content })
      .from(pgBuilderSite)
      .where(eq(pgBuilderSite.id, site.id));
    const posts = (now?.content.posts ?? []).filter(
      p => p.status === "published"
    );
    await recordPostEvents(site.id, user.id, [
      {
        action: "publicado",
        detail: {
          posts: posts.length,
          recentes: posts.slice(0, 15).map(p => p.slug),
          subconta: actor.member ? true : undefined,
        },
      },
    ]);
  }
  return result;
}
