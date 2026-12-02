import { desc, eq } from "drizzle-orm";
import { Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pgBuilderSite } from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { isSubaccount, listSubaccounts } from "@/lib/site-builder/members";
import { Frame } from "../components/Frame";
import SubaccountsManager from "./SubaccountsManager";

export const metadata: Metadata = {
  title: "Subcontas - Atlas Hosting",
};

/**
 * Subcontas "só posts": a conta principal cria contas que só criam, editam, excluem e publicam posts nos sites que ela
 * escolher. Layout, páginas, tema, menu, categorias, domínio e manutenção continuam só com a conta principal.
 */
export default async function SubaccountsPage() {
  const user = await requireBuilderUser();
  if (await isSubaccount(user.id)) redirect("/criador-de-sites");
  const [subaccounts, sites] = await Promise.all([
    listSubaccounts(user.id),
    db
      .select({ id: pgBuilderSite.id, name: pgBuilderSite.name })
      .from(pgBuilderSite)
      .where(eq(pgBuilderSite.userId, user.id))
      .orderBy(desc(pgBuilderSite.updatedAt)),
  ]);

  return (
    <Frame
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Subcontas" },
      ]}
      icon={<Users className="size-[15px]" />}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-20 md:px-10">
        <div className="flex max-w-3xl flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-medium text-[28px] tracking-[-0.02em]">
              Subcontas
            </h1>
            <p className="text-[color:var(--sbx-mute)] text-sm">
              Contas da sua equipe que só criam, editam e publicam posts nos
              sites que você escolher. Elas não mexem no layout, nas páginas, no
              tema, no menu, nas categorias nem no domínio.
            </p>
          </div>
          <SubaccountsManager sites={sites} subaccounts={subaccounts} />
        </div>
      </div>
    </Frame>
  );
}
