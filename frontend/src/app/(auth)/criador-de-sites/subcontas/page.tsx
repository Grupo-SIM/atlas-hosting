import { desc, eq, inArray } from "drizzle-orm";
import { Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pgBuilderSite } from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { listSubaccounts, teamContexts } from "@/lib/site-builder/members";
import { Frame } from "../components/Frame";
import SubaccountsManager from "./SubaccountsManager";

export const metadata: Metadata = {
  title: "Usuários e acessos - Atlas Hosting",
};

/**
 * Usuários da conta e níveis de acesso: a conta principal (e quem ela fez Administrador, ou liberou "Usuários e
 * acessos") cria usuários que entram nos sites escolhidos como Administrador, Editor (só as funções marcadas) ou
 * Visualizador. Vale para qualquer template: o servidor grava só o que as funções liberam.
 */
export default async function SubaccountsPage() {
  const user = await requireBuilderUser();
  const contexts = await teamContexts(user);
  if (contexts.length === 0) redirect("/criador-de-sites");
  const teams = await Promise.all(
    contexts.map(async ctx => {
      const [subaccounts, sites] = await Promise.all([
        listSubaccounts(ctx),
        ctx.siteIds && ctx.siteIds.length === 0
          ? Promise.resolve([])
          : db
              .select({ id: pgBuilderSite.id, name: pgBuilderSite.name })
              .from(pgBuilderSite)
              .where(
                ctx.siteIds
                  ? inArray(pgBuilderSite.id, ctx.siteIds)
                  : eq(pgBuilderSite.userId, ctx.principalId)
              )
              .orderBy(desc(pgBuilderSite.updatedAt)),
      ]);
      return { ctx, sites, subaccounts };
    })
  );

  return (
    <Frame
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Usuários e acessos" },
      ]}
      icon={<Users className="size-[15px]" />}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-20 md:px-10">
        <div className="flex max-w-3xl flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-medium text-[28px] tracking-[-0.02em]">
              Usuários e acessos
            </h1>
            <p className="text-[color:var(--sbx-mute)] text-sm">
              Crie usuários para a sua equipe e escolha o que cada um pode fazer
              nos seus sites: <b>Administrador</b> faz tudo e gerencia os outros
              usuários; <b>Editor</b> só o que você marcar (posts, anúncios,
              cores, textos, blocos, páginas…); <b>Visualizador</b> só vê. Vale
              para qualquer template. Endereço do site, manutenção, tirar do ar
              e excluir continuam só com a conta principal.
            </p>
          </div>
          {teams.map(({ ctx, sites, subaccounts }) => (
            <section className="flex flex-col gap-3" key={ctx.principalId}>
              {teams.length > 1 || ctx.granter.role !== "owner" ? (
                <h2 className="font-medium text-lg">
                  {ctx.granter.role === "owner"
                    ? "Sua equipe"
                    : `Equipe de ${ctx.principalName || "outra conta"}`}
                </h2>
              ) : null}
              <SubaccountsManager
                granter={ctx.granter}
                principalId={ctx.principalId}
                sites={sites}
                subaccounts={subaccounts}
              />
            </section>
          ))}
        </div>
      </div>
    </Frame>
  );
}
