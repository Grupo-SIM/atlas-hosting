import { isMaintenanceOn } from "@repo/site-builder";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  pgBuilderHostingSubscription,
  pgBuilderPublication,
  pgBuilderSite,
} from "@/lib/db/schema";
import { cloudflareApi } from "@/lib/server/apis/cloudflare";
import { normalizeDomainName } from "@/lib/server/domains/authorization";
import {
  configureSiteDns,
  findManagedParentDomain,
} from "@/lib/server/domains/cloudflare-dns";
import { getObjectBytes, storjBucket } from "@/lib/storj";
import { assertValidDomain } from "./caddy";
import { getAtlasHostingConfig } from "./config";
import { deploySite, IPV4_RE, putSiteInMaintenance } from "./deploySite";
import { withFreshHubVideos } from "./hub-videos";
import { maintenanceHtml } from "./maintenance";
import { metricsLive, siteMetrics } from "./metrics";
import { createPublishQueue } from "./publish-queue";
import { describeError, publishLogger } from "./publishLog";
import { shareImageFor } from "./share-image";
import { withFreshShorts } from "./shorts";
import { withSmallPhotos } from "./small-photos";
import { takeDown } from "./takedown";
import { resolveTarget, sanitize } from "./target";
import { withFreshWidgets } from "./widgets";

export type PublishResult =
  | { domain: string; ok: true }
  | { error: string; ok: false };

export const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,40}[a-z0-9])?$/;

export interface PublishInput {
  /** Domínio já na conta (kind = "domain"). */
  domain?: string;
  kind: "domain" | "subdomain";
  /** Parte antes do domínio base do Atlas (kind = "subdomain"). */
  label?: string;
  /** Senha SSH da VPS do usuário — usada só nesta chamada, nunca gravada. */
  password?: string;
  siteId: string;
  target: "atlas_vm" | "user_vps";
  vpsNodeId?: string;
}

export async function ownedSite(siteId: string, userId: string) {
  const [site] = await db
    .select()
    .from(pgBuilderSite)
    .where(and(eq(pgBuilderSite.id, siteId), eq(pgBuilderSite.userId, userId)))
    .limit(1);
  return site;
}

export async function currentPublication(siteId: string) {
  return db.query.pgBuilderPublication.findFirst({
    where: eq(pgBuilderPublication.siteId, siteId),
  });
}

interface PublishOptions {
  /**
   * Pula a conferência da assinatura de hospedagem. Só o fulfillment usa,
   * porque ele acabou de criar a assinatura na mesma transação de entrega.
   */
  skipHostingCheck?: boolean;
}

const publishQueue = createPublishQueue<PublishResult>();

/**
 * Publica o site de fato: valida endereço e servidor, gera o HTML estático,
 * envia para o servidor (pasta + bloco no Caddy), aponta o DNS e grava
 * `builder_publications`.
 *
 * Fica fora das server actions porque dois caminhos usam o mesmo corpo: o
 * publicar direto (VPS do cliente, sem cobrança) e a entrega depois do
 * pagamento (`fulfillSitePublishInvoice`). Autenticação é de quem chama.
 *
 * Uma publicação por site de cada vez (`publish-queue.ts`): a que chega durante outra espera e lê o site depois dela.
 */
export function runPublish(
  user: { id: string; organizationId?: string | null },
  input: PublishInput,
  options: PublishOptions = {}
): Promise<PublishResult> {
  // Com senha SSH não junta pedidos (a senha não vira chave em memória): cada um espera a vez e roda.
  const key = input.password
    ? crypto.randomUUID()
    : JSON.stringify([
        user.id,
        input.kind,
        input.domain ?? "",
        input.label ?? "",
        input.target,
        input.vpsNodeId ?? "",
        Boolean(options.skipHostingCheck),
      ]);
  return publishQueue(
    input.siteId,
    key,
    () => publishNow(user, input, options),
    joined =>
      publishLogger(input.target).info(
        joined
          ? "Publicação juntada à que já estava na fila deste site"
          : "Publicação na fila: espera a outra deste site terminar",
        { siteId: input.siteId, userId: user.id }
      )
  );
}

async function publishNow(
  user: { id: string; organizationId?: string | null },
  input: PublishInput,
  options: PublishOptions
): Promise<PublishResult> {
  const log = publishLogger(input.target);
  const startedAt = Date.now();
  // A senha SSH nunca é logada: só se ela veio ou não.
  const logCtx = {
    domain: input.domain ?? input.label,
    kind: input.kind,
    passwordProvided: Boolean(input.password),
    siteId: input.siteId,
    userId: user.id,
    vpsNodeId: input.vpsNodeId,
  };
  log.info("Publicação iniciada", logCtx);

  const site = await ownedSite(input.siteId, user.id);
  if (!site) {
    log.warn("Recusado: site não encontrado ou de outro usuário", logCtx);
    return { error: "Site não encontrado.", ok: false };
  }
  if (site.exclusivityBlockedAt) {
    log.warn("Recusado: site bloqueado pela exclusividade do template", logCtx);
    return {
      error:
        "Este site foi bloqueado porque o template agora é exclusivo de outro usuário.",
      ok: false,
    };
  }

  const config = getAtlasHostingConfig();

  // 1) Domínio: subdomínio grátis do Atlas ou domínio da organização com DNS no Atlas.
  let domain: string;
  let zoneId: string | undefined;
  /** Raiz do domínio da conta (ganha o `www`); subdomínio dele, não. */
  let apex = false;
  try {
    if (input.kind === "subdomain") {
      const label = (input.label ?? "").trim().toLowerCase();
      if (
        !(config.subdomainEnabled && config.baseDomain && config.zoneDomain)
      ) {
        log.warn("Recusado: subdomínios grátis não configurados", {
          baseDomain: config.baseDomain,
          subdomainEnabled: config.subdomainEnabled,
          zoneDomain: config.zoneDomain,
        });
        return {
          error: "Subdomínios grátis ainda não estão disponíveis.",
          ok: false,
        };
      }
      if (!LABEL_RE.test(label)) {
        log.warn("Recusado: nome do subdomínio inválido", { label });
        return {
          error:
            "Use só letras minúsculas, números e hífen (até 42 caracteres).",
          ok: false,
        };
      }
      domain = assertValidDomain(`${label}.${config.baseDomain}`);
      const zone = await cloudflareApi.findZone(config.zoneDomain);
      if (!zone) {
        log.error("Zona DNS do Atlas não encontrada no Cloudflare", {
          zoneDomain: config.zoneDomain,
        });
        return { error: "Zona DNS do Atlas não encontrada.", ok: false };
      }
      zoneId = zone.id;
    } else {
      domain = assertValidDomain(normalizeDomainName(input.domain ?? ""));
      // O domínio da conta ou um subdomínio dele (blog.exemplo.com).
      const owned = user.organizationId
        ? await findManagedParentDomain(domain, user.organizationId)
        : undefined;
      if (!owned) {
        log.warn(
          "Recusado: domínio não está na conta com DNS gerenciado pelo Atlas",
          { domain, organizationId: user.organizationId }
        );
        return {
          error:
            "Esse domínio não está na sua conta com DNS gerenciado pelo Atlas.",
          ok: false,
        };
      }
      apex = owned.domain === domain;
      log.info("Domínio validado na conta", {
        cloudflareZoneId: owned.cloudflareZoneId,
        domain,
        dominioDaConta: owned.domain,
      });
    }
  } catch (error) {
    log.error("Falha ao validar o domínio", {
      domain: input.domain ?? input.label,
      erro: describeError(error),
    });
    return { error: sanitize(error), ok: false };
  }

  // 2) O domínio não pode pertencer a outro site.
  const taken = await db.query.pgBuilderPublication.findFirst({
    where: eq(pgBuilderPublication.domain, domain),
  });
  if (taken && taken.siteId !== site.id) {
    log.warn("Recusado: domínio já usado por outro site", {
      domain,
      siteDonoDoDominio: taken.siteId,
    });
    return { error: "Esse endereço já está em uso por outro site.", ok: false };
  }

  // 3) Hospedagem na VM do Atlas é paga: exige assinatura em dia deste site.
  if (
    input.target === "atlas_vm" &&
    config.hostingMonthlyBrl !== null &&
    !options.skipHostingCheck
  ) {
    const hosting = await db.query.pgBuilderHostingSubscription.findFirst({
      where: eq(pgBuilderHostingSubscription.siteId, site.id),
    });
    if (!hosting || hosting.status === "cancelled") {
      log.warn("Recusado: sem assinatura de hospedagem ativa", {
        domain,
        hostingStatus: hosting?.status ?? "sem assinatura",
      });
      return {
        error:
          "Este site precisa da assinatura mensal da hospedagem. Assine em Meus sites → Publicar.",
        ok: false,
      };
    }
    if (hosting.status === "suspended") {
      log.warn("Recusado: hospedagem suspensa por falta de pagamento", {
        domain,
      });
      return {
        error:
          "A hospedagem deste site está suspensa por falta de pagamento. Pague a fatura em aberto para publicar de novo.",
        ok: false,
      };
    }
  }

  const previous = await currentPublication(site.id);

  // 4) Servidor de destino.
  const target = await resolveTarget(user.id, input);
  if ("error" in target) {
    log.warn("Recusado: servidor de destino indisponível", {
      domain,
      motivo: target.error,
      vpsNodeId: input.vpsNodeId,
    });
    return { error: target.error, ok: false };
  }
  log.info("Servidor de destino resolvido", {
    autenticacao: target.deploy.local
      ? "local"
      : target.deploy.password
        ? "senha"
        : target.deploy.keyPath
          ? "chave do Atlas"
          : "nenhuma",
    domain,
    ip: target.ip,
    vpsNodeId: target.vpsNodeId,
  });

  const includeWww = input.kind === "domain" && apex;

  const pointDns = async () => {
    if (input.kind === "subdomain" && zoneId) {
      await cloudflareApi.upsertDnsRecord(zoneId, {
        content: target.ip,
        name: domain,
        proxied: false,
        ttl: 1,
        // IP → registro A; hostname (ex.: o CNAME vps.simintermediacoes.com) → CNAME.
        type: IPV4_RE.test(target.ip) ? "A" : "CNAME",
      });
      log.info("DNS do subdomínio apontado", { domain, ip: target.ip });
    } else {
      await configureSiteDns(domain, target.ip);
      log.info(
        apex
          ? "DNS do domínio apontado (raiz e www)"
          : "DNS do subdomínio da conta apontado",
        {
          domain,
          ip: target.ip,
        }
      );
    }
  };
  // Republicação no mesmo endereço e servidor: o DNS já aponta para cá, então a conferência vai junto com a geração do
  // HTML em vez de esperar o envio. Na primeira publicação (ou mudança de endereço/servidor) o DNS só aponta depois do
  // site estar servindo, para o certificado sair de primeira. O erro guardado (não rejeitado) evita "unhandled
  // rejection" enquanto o resto roda; ele derruba a publicação no passo 6 igual antes.
  const dnsAhead =
    previous?.status === "published" &&
    previous.domain === domain &&
    previous.kind === input.kind &&
    previous.serverIp === target.ip
      ? pointDns().then(
          () => null,
          (error: unknown) => error
        )
      : null;

  try {
    // 5) Gera o HTML estático e envia. Só o conteúdo salvo é publicado.
    const { exportSiteToStatic } = await import("@repo/site-builder/static");
    // Vídeos curtos e "Vídeos em alta" ligados a um canal do YouTube: buscam os últimos vídeos na hora de publicar.
    // "Mais lidos": o HTML sai com o ranking de agora e o script conta as visitas e atualiza a ordem ao vivo. As duas
    // buscas correm juntas.
    const fetchStartedAt = Date.now();
    const [content, metrics] = await Promise.all([
      withFreshShorts(site.content)
        .then(withFreshHubVideos)
        .then(withFreshWidgets),
      siteMetrics(site.id),
    ]);
    const exportStartedAt = Date.now();
    const pages = await exportSiteToStatic(content, {
      live: metricsLive(site.id),
      metrics,
      // CSS base e script dos efeitos num arquivo só, em vez de ~200 KB repetidos em cada página.
      sharedAssets: true,
      // Prévia do link (WhatsApp, Facebook…): capa do post em JPEG 1200×630 pela rota do Atlas e o endereço do site.
      shareImage: shareImageFor(process.env.PUBLIC_URL, storjBucket()),
      siteUrl: `https://${domain}`,
    });
    // Círculos de colunistas e categorias: versões nítidas no tamanho em que aparecem.
    const files = await withSmallPhotos(pages, storjBucket(), getObjectBytes);
    log.info("HTML estático gerado", {
      arquivos: files.length,
      domain,
      msBuscas: exportStartedAt - fetchStartedAt,
      msHtml: Date.now() - exportStartedAt,
    });
    const deployStartedAt = Date.now();
    await deploySite({
      domain,
      files,
      includeWww,
      logTag: input.target,
      target: target.deploy,
    });
    log.info("Site enviado ao servidor", {
      domain,
      ip: target.ip,
      ms: Date.now() - deployStartedAt,
    });

    // Manutenção ligada: os arquivos novos ficam prontos, mas o endereço continua mostrando a página de manutenção.
    if (isMaintenanceOn(site.content)) {
      await putSiteInMaintenance({
        domain,
        html: maintenanceHtml(site.content, site.templateId),
        includeWww,
        target: target.deploy,
      });
      log.info("Site em manutenção: a página de manutenção continua no ar", {
        domain,
      });
    }

    // 6) Aponta o DNS depois do site já estar servindo (republicação: já foi conferido em paralelo).
    if (dnsAhead) {
      const dnsError = await dnsAhead;
      if (dnsError) throw dnsError;
    } else {
      await pointDns();
    }
  } catch (error) {
    const message = sanitize(error, input.password);
    log.error("Falha ao publicar", {
      domain,
      erro: describeError(error, [input.password]),
      ip: target.ip,
      ms: Date.now() - startedAt,
      vpsNodeId: target.vpsNodeId,
    });
    await savePublication(site.id, {
      domain,
      ip: target.ip,
      kind: input.kind,
      lastError: message,
      status: "failed",
      target: input.target,
      vpsNodeId: target.vpsNodeId,
    });
    return { error: `Falha ao publicar: ${message}`, ok: false };
  }

  log.info("Gravando a publicação no banco", { domain, siteId: site.id });
  await savePublication(site.id, {
    domain,
    ip: target.ip,
    kind: input.kind,
    lastError: null,
    status: "published",
    target: input.target,
    vpsNodeId: target.vpsNodeId,
  });

  // Mudou de endereço ou de servidor: o endereço antigo sairia do banco, mas continuaria no ar. Libera o antigo.
  if (
    previous &&
    (previous.domain !== domain || previous.vpsNodeId !== target.vpsNodeId)
  ) {
    // A linha do banco é a mesma (um registro por site) e já foi atualizada: só limpa o servidor e o DNS antigos.
    log.info("Endereço ou servidor mudou: limpando a publicação antiga", {
      dominioAntigo: previous.domain,
      dominioNovo: domain,
      servidorAntigo: previous.vpsNodeId,
      servidorNovo: target.vpsNodeId,
    });
    const cleanup = await takeDown(user.id, previous, input.password, {
      keepRecord: true,
    });
    if (!cleanup.ok) {
      log.error("Não foi possível limpar a publicação antiga", {
        dominioAntigo: previous.domain,
        erro: cleanup.error,
      });
    }
  }

  log.info("Publicação concluída", {
    domain,
    ms: Date.now() - startedAt,
    siteId: site.id,
  });
  return { domain, ok: true };
}

export async function savePublication(
  siteId: string,
  data: {
    domain: string;
    ip: string;
    kind: "domain" | "subdomain";
    lastError: string | null;
    status: "failed" | "published" | "suspended";
    target: "atlas_vm" | "user_vps";
    vpsNodeId: string | null;
  }
) {
  const now = new Date();
  const values = {
    domain: data.domain,
    kind: data.kind,
    lastError: data.lastError,
    publishedAt: data.status === "published" ? now : null,
    serverIp: data.ip,
    status: data.status,
    suspendedAt: data.status === "suspended" ? now : null,
    target: data.target,
    updatedAt: now,
    vpsNodeId: data.vpsNodeId,
  };
  await db
    .insert(pgBuilderPublication)
    .values({ ...values, siteId })
    .onConflictDoUpdate({
      set: values,
      target: pgBuilderPublication.siteId,
    });
}
