import {
  maintenancePageHtml,
  maintenancePageInput,
  type Site,
} from "@repo/site-builder";

import type { BuilderPublication } from "@/lib/db/schema";
import { isManagedApex } from "@/lib/server/domains/cloudflare-dns";
import { getAtlasHostingConfig } from "./config";
import {
  type DeployTarget,
  putSiteInMaintenance,
  restoreSiteFromMaintenance,
} from "./deploySite";
import { describeError, explainDeployError, publishLogger } from "./publishLog";
import { resolveTarget, sanitize } from "./target";

export type MaintenanceResult =
  | {
      /** `false` quando o site ainda não está no ar: o estado fica salvo e vale na próxima publicação. */
      applied: boolean;
      ok: true;
    }
  | {
      error: string;
      /** VPS do usuário que pede a senha SSH (a senha nunca é guardada): o editor pergunta e tenta de novo. */
      needPassword?: boolean;
      ok: false;
    };

/** O SSH recusou a autenticação (sem senha, ou senha errada). */
const AUTH_FAILED = /permission denied|authentication failed|password/i;

/** Página de manutenção do site, como é publicada (a mesma da prévia do editor). */
export function maintenanceHtml(site: Site, templateId: string): string {
  return maintenancePageHtml(maintenancePageInput(site, templateId));
}

/** Liga (ou atualiza a mensagem) ou desliga a manutenção no servidor onde o site está publicado. */
export async function applyMaintenance(args: {
  on: boolean;
  /** Dono do site (a VPS é procurada na conta dele). */
  ownerId: string;
  password?: string;
  publication: BuilderPublication | undefined;
  site: Site;
  templateId: string;
}): Promise<MaintenanceResult> {
  const { publication } = args;
  // Nunca publicado (ou a última tentativa falhou): não há o que trocar no servidor.
  if (!publication || publication.status === "failed")
    return { applied: false, ok: true };
  if (publication.status === "suspended") {
    return {
      error:
        "A hospedagem deste site está suspensa por falta de pagamento. Pague a fatura em aberto para mudar a manutenção.",
      ok: false,
    };
  }

  const log = publishLogger(publication.target);
  const ctx = {
    domain: publication.domain,
    on: args.on,
    passwordProvided: Boolean(args.password),
    siteId: publication.siteId,
    vpsNodeId: publication.vpsNodeId,
  };
  log.info(args.on ? "Ligando a manutenção" : "Desligando a manutenção", ctx);

  // VPS do usuário sem senha e sem chave do Atlas: o SSH vai falhar; pede a senha antes.
  if (
    publication.target === "user_vps" &&
    !args.password &&
    !getAtlasHostingConfig().keyPath
  ) {
    return {
      error: "Informe a senha SSH da sua VPS para mudar a manutenção.",
      needPassword: true,
      ok: false,
    };
  }

  const target = await resolveTarget(
    args.ownerId,
    {
      password: args.password,
      target: publication.target,
      vpsNodeId: publication.vpsNodeId ?? undefined,
    },
    // Tirar o site do ar por um tempo vale mesmo sem a assinatura da VPS em dia (como suspender).
    { allowIneligible: true }
  );
  if ("error" in target) return { error: target.error, ok: false };

  try {
    await runOnServer(args, publication, target.deploy);
  } catch (error) {
    log.error("Falha ao mudar a manutenção", {
      ...ctx,
      dica: explainDeployError(error),
      erro: describeError(error, [args.password]),
    });
    const message = sanitize(error, args.password);
    if (publication.target === "user_vps" && AUTH_FAILED.test(message)) {
      return {
        error: args.password
          ? "A VPS recusou a senha. Confira e tente de novo."
          : "Informe a senha SSH da sua VPS para mudar a manutenção.",
        needPassword: true,
        ok: false,
      };
    }
    return {
      error: `Não foi possível ${args.on ? "ligar" : "desligar"} a manutenção: ${message}`,
      ok: false,
    };
  }
  log.info(args.on ? "Manutenção ligada" : "Manutenção desligada", ctx);
  return { applied: true, ok: true };
}

async function runOnServer(
  args: { on: boolean; site: Site; templateId: string },
  publication: BuilderPublication,
  deploy: DeployTarget
) {
  // Só a raiz do domínio da conta atende também o www (subdomínio dele, não).
  const includeWww =
    publication.kind === "domain" && (await isManagedApex(publication.domain));
  if (args.on) {
    await putSiteInMaintenance({
      domain: publication.domain,
      html: maintenanceHtml(args.site, args.templateId),
      includeWww,
      target: deploy,
    });
  } else {
    await restoreSiteFromMaintenance({
      domain: publication.domain,
      includeWww,
      target: deploy,
    });
  }
}
