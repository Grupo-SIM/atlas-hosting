import { and, eq } from "drizzle-orm";
import type { PublishSetup } from "@/app/(auth)/criador-de-sites/[siteId]/components/PublishSetupModal";
import { db } from "@/lib/db";
import {
  pgBuilderHostingSubscription,
  pgBuilderPublication,
  pgOrganizationDomains,
} from "@/lib/db/schema";
import { hasComplimentaryAtlasHosting } from "./access";
import { getAtlasHostingConfig } from "./config";
import { listPublishTargets } from "./eligibility";

/** Publicação atual e as opções do modal "Publicar seu site" (editor e Criador com IA), sempre da conta dona do site. */
export async function loadPublishSetup(
  siteId: string,
  owner: { id: string; organizationId?: string | null }
) {
  const config = getAtlasHostingConfig();
  const [publication, domains, targets, hosting] = await Promise.all([
    db.query.pgBuilderPublication.findFirst({
      where: eq(pgBuilderPublication.siteId, siteId),
    }),
    owner.organizationId
      ? db
          .select({ domain: pgOrganizationDomains.domain })
          .from(pgOrganizationDomains)
          .where(
            and(
              eq(pgOrganizationDomains.organizationId, owner.organizationId),
              eq(pgOrganizationDomains.active, true),
              eq(pgOrganizationDomains.dnsMode, "cloudflare")
            )
          )
      : Promise.resolve([]),
    // Só VPS contratadas no Atlas e com assinatura em dia podem receber o site.
    listPublishTargets(owner.id),
    db.query.pgBuilderHostingSubscription.findFirst({
      columns: { status: true },
      where: eq(pgBuilderHostingSubscription.siteId, siteId),
    }),
  ]);
  const setup: PublishSetup = {
    atlasVmMonthlyBrl: targets.atlasVm.enabled
      ? targets.atlasVm.monthlyBrl
      : null,
    baseDomain: config.subdomainEnabled ? config.baseDomain : null,
    complimentaryAtlasHosting: hasComplimentaryAtlasHosting(),
    domains: domains.map(d => d.domain),
    hostingPaid: Boolean(hosting && hosting.status !== "cancelled"),
    servers: targets.vpsNodes,
  };
  return { publication, setup };
}
