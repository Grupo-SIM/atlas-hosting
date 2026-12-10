import { query } from "dns-query";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgOrganizationDomains } from "@/lib/db/schema";
import {
  type CloudflareZone,
  cloudflareApi,
} from "@/lib/server/apis/cloudflare";

export async function hasPublishedDsRecords(domain: string): Promise<boolean> {
  try {
    const responses = await Promise.all(
      ["1.1.1.1", "8.8.8.8"].map(endpoint =>
        query(
          { question: { name: domain, type: "DS" } },
          { endpoints: [endpoint] }
        )
      )
    );
    return responses.some(response =>
      (response.answers || []).some(answer => answer.type === "DS")
    );
  } catch {
    return false;
  }
}

export function formatAtlasDnsError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  return message.replace(/cloudflare/gi, "serviço de DNS do Atlas");
}

function normalizeNameserver(nameserver: string) {
  return nameserver.trim().toLowerCase().replace(/\.$/, "");
}

export function matchesExpectedNameservers(
  expected: string[],
  published: string[]
) {
  const expectedSet = new Set(expected.map(normalizeNameserver));
  const publishedSet = new Set(published.map(normalizeNameserver));
  return (
    expectedSet.size > 0 &&
    expectedSet.size === publishedSet.size &&
    [...expectedSet].every(nameserver => publishedSet.has(nameserver))
  );
}

export async function lookupPublishedNameservers(domain: string) {
  const responses = await Promise.all(
    ["1.1.1.1", "8.8.8.8"].map(endpoint =>
      query(
        { question: { name: domain, type: "NS" } },
        { endpoints: [endpoint] }
      ).catch(() => null)
    )
  );
  return [
    ...new Set(
      responses
        .flatMap(response => response?.answers || [])
        .filter(answer => answer.type === "NS")
        .map(answer => normalizeNameserver(String(answer.data)))
        .filter(Boolean)
    ),
  ].sort();
}

export async function provisionCloudflareZone(
  domain: string,
  scanExistingRecords: boolean
): Promise<CloudflareZone> {
  const zone = await cloudflareApi.ensureZone(domain);
  if (scanExistingRecords) await cloudflareApi.triggerDnsScan(zone.id);
  return zone;
}

export async function persistCloudflareZone(
  domainId: string,
  zone: CloudflareZone,
  options: { importStatus: string; connectionStatus: string }
) {
  await db
    .update(pgOrganizationDomains)
    .set({
      cloudflareZoneId: zone.id,
      cloudflareZoneStatus: zone.status,
      connectionStatus: options.connectionStatus,
      dnsImportStatus: options.importStatus,
      dnsMode: "cloudflare",
      dnsScanStartedAt:
        options.importStatus === "scanning" ? new Date() : undefined,
      expectedNameservers: zone.name_servers,
      lastDnsCheckAt: new Date(),
      lastDnsError: null,
    })
    .where(eq(pgOrganizationDomains.id, domainId));
}

export async function refreshCloudflareZone(domainId: string, zoneId: string) {
  const zone = await cloudflareApi.getZone(zoneId);
  await db
    .update(pgOrganizationDomains)
    .set({
      cloudflareZoneStatus: zone.status,
      connectionStatus:
        zone.status === "active" ? "connected" : "awaiting_activation",
      expectedNameservers: zone.name_servers,
      lastDnsCheckAt: new Date(),
      lastDnsError: null,
    })
    .where(eq(pgOrganizationDomains.id, domainId));
  return zone;
}

export async function getManagedCloudflareZone(domain: string) {
  const managed = await db.query.pgOrganizationDomains.findFirst({
    where: and(
      eq(pgOrganizationDomains.domain, domain.toLowerCase()),
      eq(pgOrganizationDomains.dnsMode, "cloudflare"),
      eq(pgOrganizationDomains.active, true)
    ),
  });
  if (!managed?.cloudflareZoneId)
    throw new Error(
      `O domínio ${domain} não possui uma zona DNS gerenciada pelo Atlas.`
    );
  return { domain: managed, zoneId: managed.cloudflareZoneId };
}

/**
 * Domínio com DNS no Atlas que contém `host`: o próprio domínio ou o pai mais próximo (`blog.exemplo.com.br` →
 * `exemplo.com.br`). Com `organizationId`, só os domínios daquela conta. `undefined` = nenhum.
 */
export async function findManagedParentDomain(
  host: string,
  organizationId?: string
) {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  const candidates = labels
    .slice(0, -1)
    .map((_, index) => labels.slice(index).join("."));
  if (!candidates.length) return undefined;
  const rows = await db.query.pgOrganizationDomains.findMany({
    where: and(
      inArray(pgOrganizationDomains.domain, candidates),
      eq(pgOrganizationDomains.dnsMode, "cloudflare"),
      eq(pgOrganizationDomains.active, true),
      organizationId
        ? eq(pgOrganizationDomains.organizationId, organizationId)
        : undefined
    ),
  });
  return rows.sort((a, b) => b.domain.length - a.domain.length)[0];
}

/** Endereço de site na raiz de um domínio com DNS no Atlas: ganha também o `www`. Subdomínio (`blog.…`) não. */
export async function isManagedApex(host: string): Promise<boolean> {
  return (await findManagedParentDomain(host))?.domain === host.toLowerCase();
}

/**
 * DNS de um site publicado num domínio da conta: na raiz, aponta a raiz e o `www`; num subdomínio do domínio da conta
 * (`blog.exemplo.com`), só ele, na zona do domínio pai.
 */
export async function configureSiteDns(host: string, target: string) {
  const managed = await findManagedParentDomain(host);
  if (!managed?.cloudflareZoneId)
    throw new Error(
      `O domínio ${host} não possui uma zona DNS gerenciada pelo Atlas.`
    );
  if (managed.domain === host.toLowerCase())
    return configureWebHostingDns(host, target);
  const zoneId = managed.cloudflareZoneId;
  const type = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(target) ? "A" : "CNAME";
  // Subdomínio que já apontava para outro lugar (o cliente confirmou substituir): A, AAAA e CNAME de outro tipo
  // com o mesmo nome saem antes, porque o DNS não aceita um CNAME junto de outro registro.
  const stale = (await cloudflareApi.listDnsRecords(zoneId)).filter(
    record =>
      record.name.toLowerCase() === host.toLowerCase() &&
      ["A", "AAAA", "CNAME"].includes(record.type) &&
      record.type !== type
  );
  for (const record of stale)
    await cloudflareApi.deleteDnsRecord(zoneId, record.id);
  await cloudflareApi.upsertDnsRecord(zoneId, {
    content: target,
    name: host,
    proxied: false,
    ttl: 1,
    type,
  });
}

/** `target` é o IP (registro A) ou um hostname (CNAME; no apex o Cloudflare faz o "flattening"). */
export async function configureWebHostingDns(domain: string, target: string) {
  const { zoneId } = await getManagedCloudflareZone(domain);
  const type = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(target) ? "A" : "CNAME";
  await Promise.all([
    cloudflareApi.upsertDnsRecord(zoneId, {
      content: target,
      name: domain,
      proxied: false,
      ttl: 1,
      type,
    }),
    cloudflareApi.upsertDnsRecord(zoneId, {
      content: target,
      name: `www.${domain}`,
      proxied: false,
      ttl: 1,
      type,
    }),
  ]);
}
