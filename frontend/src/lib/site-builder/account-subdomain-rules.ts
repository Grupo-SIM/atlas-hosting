/** Regras puras dos subdomínios de um domínio da conta (sem banco nem rede), usadas em `account-subdomains.ts`. */

interface DnsRecordLike {
  content: string;
  name: string;
  type: string;
}

/** Registros que apontam um nome para um servidor (os que publicar um site substitui). */
const POINTER_TYPES = new Set(["A", "AAAA", "CNAME"]);
/** Parte antes do domínio da conta: um nível só (mesma regra de `LABEL_RE` em `runPublish.ts`). */
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,40}[a-z0-9])?$/;

export type SubdomainStatus = "free" | "in_use" | "other_site" | "this_site";

export interface AccountSubdomain {
  host: string;
  label: string;
  /** Para onde o DNS aponta hoje (IP ou nome). */
  points: string;
  /** `this_site`: já é deste site; `other_site`: outro site do Atlas; `in_use`: outra coisa (e-mail, VPS…). */
  status: Exclude<SubdomainStatus, "free">;
}

/**
 * Subdomínios de `apex` que já existem no DNS (registros A/AAAA/CNAME de um nível, sem curinga), com o que cada um é.
 * `publications`: sites do Atlas publicados nesses endereços.
 */
export function describeSubdomains(
  apex: string,
  records: DnsRecordLike[],
  publications: { domain: string; siteId: string }[],
  siteId: string
): AccountSubdomain[] {
  const suffix = `.${apex.toLowerCase()}`;
  const byHost = new Map<string, AccountSubdomain>();
  for (const record of records) {
    const host = record.name.toLowerCase();
    if (!POINTER_TYPES.has(record.type) || !host.endsWith(suffix)) continue;
    const label = host.slice(0, -suffix.length);
    if (!LABEL_RE.test(label) || byHost.has(host)) continue;
    const site = publications.find(p => p.domain.toLowerCase() === host);
    byHost.set(host, {
      host,
      label,
      points: record.content,
      status: !site
        ? "in_use"
        : site.siteId === siteId
          ? "this_site"
          : "other_site",
    });
  }
  return [...byHost.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Registros que publicar em `host` substituiria: A/AAAA/CNAME com esse nome que apontam para outro lugar.
 * `allowed`: destinos que já são deste site (o servidor da publicação atual dele), que não contam como conflito.
 */
export function dnsConflicts(
  host: string,
  records: DnsRecordLike[],
  allowed: string[]
) {
  const ok = new Set(allowed.map(value => value.toLowerCase()));
  return records.filter(
    record =>
      POINTER_TYPES.has(record.type) &&
      record.name.toLowerCase() === host.toLowerCase() &&
      !ok.has(record.content.toLowerCase())
  );
}
