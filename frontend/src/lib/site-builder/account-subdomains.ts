import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgBuilderPublication } from "@/lib/db/schema";
import { cloudflareApi } from "@/lib/server/apis/cloudflare";
import { findManagedParentDomain } from "@/lib/server/domains/cloudflare-dns";
import {
  type AccountSubdomain,
  describeSubdomains,
  dnsConflicts,
} from "./account-subdomain-rules";

export type {
  AccountSubdomain,
  SubdomainStatus,
} from "./account-subdomain-rules";

/** Zona e registros DNS do domínio da conta que contém `host` (ou `null` se não for da conta). */
async function zoneRecords(host: string, organizationId: string) {
  const managed = await findManagedParentDomain(host, organizationId);
  if (!managed?.cloudflareZoneId) return null;
  return {
    apex: managed.domain,
    records: await cloudflareApi.listDnsRecords(managed.cloudflareZoneId),
  };
}

/** Subdomínios já existentes de um domínio da conta, para escolher na tela de publicar. */
export async function listAccountSubdomains(args: {
  domain: string;
  organizationId: string;
  siteId: string;
}): Promise<AccountSubdomain[] | null> {
  const zone = await zoneRecords(args.domain, args.organizationId);
  // Só a raiz de um domínio da conta lista subdomínios.
  if (!zone || zone.apex !== args.domain.toLowerCase()) return null;
  const hosts = zone.records
    .map(record => record.name.toLowerCase())
    .filter(name => name.endsWith(`.${zone.apex}`));
  const publications = hosts.length
    ? await db
        .select({
          domain: pgBuilderPublication.domain,
          siteId: pgBuilderPublication.siteId,
        })
        .from(pgBuilderPublication)
        .where(inArray(pgBuilderPublication.domain, hosts))
    : [];
  return describeSubdomains(zone.apex, zone.records, publications, args.siteId);
}

/**
 * Conflito ao publicar `host` (subdomínio de um domínio da conta): o registro que seria substituído, ou `null`.
 * A raiz do domínio não entra (publicar na raiz sempre apontou a raiz e o www, como antes).
 */
export async function findSubdomainConflict(args: {
  host: string;
  organizationId: string;
  siteId: string;
}): Promise<{ points: string; type: string } | null> {
  const zone = await zoneRecords(args.host, args.organizationId);
  if (!zone || zone.apex === args.host.toLowerCase()) return null;
  const current = await db.query.pgBuilderPublication.findFirst({
    where: eq(pgBuilderPublication.siteId, args.siteId),
  });
  const allowed =
    current && current.domain.toLowerCase() === args.host.toLowerCase()
      ? [current.serverIp]
      : [];
  const [conflict] = dnsConflicts(args.host, zone.records, allowed);
  return conflict ? { points: conflict.content, type: conflict.type } : null;
}
