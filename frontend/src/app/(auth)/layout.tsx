import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import ImpersonationBanner from "@/components/admin/ImpersonationBanner";
import { AdminThemeSync } from "@/components/layouts/components/AdminThemeSync";
import { PageBackButton } from "@/components/layouts/components/PageBackButton";
import Sidebar from "@/components/layouts/components/Sidebar";
import Topbar from "@/components/layouts/components/Topbar";
import { getUser } from "@/lib/auth";
import { isEmailProEnabled } from "@/lib/email-pro/service";
import { hasAnyAdminArea, hasAreaAccess } from "@/lib/permissions/access";
import { clientAreasFor } from "@/lib/permissions/client";
import { isMasterAdmin } from "@/lib/permissions/master";
import {
  builderNavigation,
  getBuilderUser,
  mayUseBuilder,
} from "@/lib/site-builder/access";
import { isSubaccount, teamContexts } from "@/lib/site-builder/members";
import { RenewalPendingBanner } from "./components";

export const metadata: Metadata = {
  description:
    "Serviços de hospedagem profissional com gerenciamento fácil e preços acessíveis",
  title: "Atlas Hosting - Serviços de Web Hosting",
};

export const dynamic = "force-dynamic"; // Force dynamic rendering for this layout

export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  // Usuário de equipe com alguma área de administração (admin completo já tem o botão por `isAdmin`).
  const hasAdminAreas = !user.isAdmin && (await hasAnyAdminArea(user));
  const showBuilder = await mayUseBuilder(user);
  // Conta com acesso de equipe só vê as áreas do painel do cliente que foram liberadas (`null` = vê tudo).
  const areas = await clientAreasFor(user);
  const clientAreas = areas ? [...areas] : null;
  const emailPro = await isEmailProEnabled();
  // "Usuários e acessos" na sidebar: quem gerencia alguma equipe — a conta principal (que não é subconta) ou um
  // usuário da equipe com "Usuários e acessos" (a mesma regra da página).
  const builderUser = showBuilder ? await getBuilderUser() : null;
  const manageSubaccounts = Boolean(
    builderUser && (await teamContexts(builderUser)).length > 0
  );
  // "Criador de Sites" abre a conversa da Atlas IA para o cliente comum; quem recebeu a área "Criador de Sites" (ou
  // "Editar templates"), o admin master e a subconta "só posts" ficam no criador em blocos (lista de sites / galeria).
  const { aiBuilderHome, aiBuilderItem } = builderNavigation({
    builder: Boolean(builderUser),
    grantedArea:
      (await hasAreaAccess(user, "client_site_builder", "view")) ||
      (await hasAreaAccess(user, "admin_templates", "view")),
    master: isMasterAdmin(user),
    subaccount: Boolean(builderUser && (await isSubaccount(builderUser.id))),
  });

  return (
    <div
      className="flex max-h-screen min-h-screen overflow-hidden bg-background"
      data-app-shell
    >
      {/* Aplica a paleta de admin antes da primeira pintura — sem piscar tema claro. */}
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: script inline anti-flash de tema
        dangerouslySetInnerHTML={{
          __html: `(function(){try{var p=location.pathname;if(p==="/admin"||p.indexOf("/admin/")===0){document.documentElement.classList.add("admin-theme")}}catch(e){}})()`,
        }}
      />
      <AdminThemeSync />
      <Sidebar
        aiBuilderHome={aiBuilderHome}
        aiBuilderItem={aiBuilderItem}
        canAccessSiteBuilder={showBuilder}
        clientAreas={clientAreas}
        emailPro={emailPro}
        hasAdminAreas={hasAdminAreas}
        isAdmin={user.isAdmin || false}
        manageSubaccounts={manageSubaccounts}
      />
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <ImpersonationBanner />
        <Topbar
          aiBuilderHome={aiBuilderHome}
          aiBuilderItem={aiBuilderItem}
          canAccessSiteBuilder={showBuilder}
          clientAreas={clientAreas}
          emailPro={emailPro}
          hasAdminAreas={hasAdminAreas}
          isAdmin={user.isAdmin || false}
          manageSubaccounts={manageSubaccounts}
        />

        <main
          className="flex-1 overflow-y-auto border-border bg-background md:border-l"
          data-app-main
        >
          <Suspense fallback={null}>
            <RenewalPendingBanner />
          </Suspense>
          <Suspense fallback={null}>
            <PageBackButton />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
