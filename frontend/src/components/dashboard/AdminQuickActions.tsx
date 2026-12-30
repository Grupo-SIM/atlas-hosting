import {
  Crown,
  Globe,
  History,
  LayoutTemplate,
  Mail,
  Server,
  Sparkles,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import ClientSitesModal from "@/app/(auth)/criador-de-sites/components/ClientSitesModal";
import LiveCursorsModal from "@/app/(auth)/criador-de-sites/components/LiveCursorsModal";
import type { Level } from "@/lib/permissions/catalog";
import { MotionDiv } from "./MotionDiv";
import {
  containerVariants,
  itemVariants,
  QuickActionCard,
} from "./QuickActions";

/**
 * Mesma UI do dashboard do cliente — só troca os cards. Cada card é um dos itens
 * de admin que saíram da sidebar; as telas de destino continuam as mesmas.
 */
export function AdminQuickActions({
  allowed = "all",
  clientSites = "none",
  master = false,
}: {
  /** Áreas que aparecem como card; "all" = todas (admin completo). */
  allowed?: "all" | string[];
  /** Nível em `admin_templates`: "view" lista os sites dos clientes, "edit" também abre. */
  clientSites?: Level;
  /** Admin master: vê também os créditos da Atlas IA e os cursores ao vivo. */
  master?: boolean;
}) {
  const show = (area: string) => allowed === "all" || allowed.includes(area);
  // Histórico dos posts: só admin completo (mostra conteúdo e e-mails de todos os sites).
  const fullAdmin = allowed === "all";
  const infra =
    fullAdmin ||
    [
      "admin_vps",
      "admin_suppliers",
      "admin_finance",
      "admin_vps_plans",
      "admin_exclusivity",
    ].some(show);
  const clients =
    master ||
    ["admin_users", "admin_email", "admin_affiliates", "admin_vouchers"].some(
      show
    );
  return (
    <MotionDiv
      animate="visible"
      className="space-y-8"
      initial="hidden"
      variants={containerVariants}
    >
      {infra && (
        <MotionDiv variants={itemVariants}>
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-zinc-600 to-zinc-800 shadow-lg">
              <Server className="h-4 w-4 text-white" />
            </div>
            <h2 className="bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text font-bold text-2xl text-transparent">
              Infraestrutura
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {show("admin_vps") && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/admin/vps"
                Icon={Server}
                pattern="grid"
                subtitle="Gerencie os servidores VPS da plataforma"
                title="Administração de VPS"
              />
            )}

            {show("admin_suppliers") && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/admin/suppliers"
                Icon={Globe}
                pattern="grid"
                subtitle="Saldo Namecheap para domínios"
                title="Fornecedores"
              />
            )}

            {show("admin_finance") && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/admin/financeiro"
                Icon={Wallet}
                pattern="dots"
                subtitle="Custo dos fornecedores, preços do Atlas e margens"
                title="Financeiro"
              />
            )}

            {show("admin_vps_plans") && (
              <QuickActionCard
                gradient="from-neutral-500 to-neutral-700"
                href="/admin/vps-plans"
                Icon={Server}
                pattern="dots"
                subtitle="Assinaturas VPS e links de pagamento"
                title="Planos VPS"
              />
            )}

            {show("admin_exclusivity") && (
              <QuickActionCard
                gradient="from-stone-500 to-stone-700"
                href="/admin/exclusividade"
                Icon={Crown}
                pattern="waves"
                subtitle="Templates com exclusividade, preços e revendas"
                title="Categorias de templates"
              />
            )}

            {fullAdmin && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/criador-de-sites/historico"
                Icon={History}
                pattern="grid"
                subtitle="Quem criou, excluiu ou publicou cada post dos sites"
                title="Histórico dos posts"
              />
            )}
          </div>
        </MotionDiv>
      )}

      {clients && (
        <MotionDiv variants={itemVariants}>
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-zinc-500 to-neutral-700 shadow-lg">
              <Users className="h-4 w-4 text-white" />
            </div>
            <h2 className="bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text font-bold text-2xl text-transparent">
              Clientes
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {show("admin_users") && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/admin/users"
                Icon={Users}
                pattern="dots"
                subtitle="Gerencie contas de usuários da plataforma"
                title="Usuários"
              />
            )}

            {show("admin_email") && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/admin/email-profissional"
                Icon={Mail}
                pattern="grid"
                subtitle="Atribua e gerencie caixas com o domínio dos clientes"
                title="E-mail profissional"
              />
            )}

            {show("admin_affiliates") && (
              <QuickActionCard
                gradient="from-neutral-500 to-neutral-700"
                href="/admin/affiliates"
                Icon={Users}
                pattern="grid"
                subtitle="Acompanhe afiliados e suas indicações"
                title="Afiliados"
              />
            )}

            {show("admin_vouchers") && (
              <QuickActionCard
                gradient="from-stone-500 to-stone-700"
                href="/admin/vouchers"
                Icon={Ticket}
                pattern="waves"
                subtitle="Crie e gerencie vouchers de desconto"
                title="Vouchers"
              />
            )}

            {master && (
              <QuickActionCard
                gradient="from-zinc-500 to-zinc-700"
                href="/admin/creditos-ia"
                Icon={Sparkles}
                pattern="dots"
                subtitle="Coloque créditos na conta de um usuário"
                title="Créditos da Atlas IA"
              />
            )}
          </div>
        </MotionDiv>
      )}

      {(master || clientSites !== "none") && (
        <MotionDiv variants={itemVariants}>
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-stone-500 to-zinc-700 shadow-lg">
              <LayoutTemplate className="h-4 w-4 text-white" />
            </div>
            <h2 className="bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text font-bold text-2xl text-transparent">
              Criador de Sites
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {clientSites !== "none" && (
              <ClientSitesModal canEdit={clientSites === "edit"} />
            )}
            {master && <LiveCursorsModal />}
          </div>
        </MotionDiv>
      )}
    </MotionDiv>
  );
}
