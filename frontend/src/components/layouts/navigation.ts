import {
  FileText,
  Globe,
  LayoutDashboard,
  LayoutTemplate,
  type LucideIcon,
  Package,
  Server,
  Shield,
  ShoppingCart,
  Sparkles,
  Ticket,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

export interface NavigationItem {
  href: string;
  icon: LucideIcon;
  name: string;
  /** Item só existe para admin (e some do cliente). */
  adminOnly?: boolean;
  /** Item só existe para usuários autorizados a usar o Criador de Sites. */
  builderOnly?: boolean;
  /** Item só existe com o e-mail profissional (Purelymail) configurado no servidor. */
  emailProOnly?: boolean;
  /** Item aparece pro admin mesmo na navegação de cliente. */
  showForAdmin?: boolean;
  disabled?: boolean;
  /** Alterna o tema cinza/preto do modo admin com a transição circular. */
  adminModeSwitch?: "enter" | "exit";
  /** Prefixo que mantém o item ativo em rotas internas (ex.: o editor), além do `href`. */
  match?: string;
  /** Prefixos dentro do `match` que pertencem a outros itens da sidebar (não marcam este como ativo). */
  matchExcept?: readonly string[];
  /** Item só existe para o admin master: a tela que o usuário comum abre em "Criador de Sites". */
  aiBuilderPreviewOnly?: boolean;
  /** Item só existe para quem gerencia usuários do Criador de Sites (a conta principal ou quem ela liberou). */
  subaccountsOnly?: boolean;
  /** Área do painel do cliente que libera o item para contas com acesso de equipe (sem área, todo mundo vê). */
  area?: string;
  /** O clique pergunta antes qual criador abrir (IA ou nativo); o `href` só vale para abrir em outra aba. */
  asksBuilder?: boolean;
}

/** Conversa da Atlas IA (estilo Lovable): para onde "Criador de Sites" leva quem não é o admin master. */
export const AI_BUILDER_HREF = "/criador-de-sites/novo/ia";

/** Criador nativo: a lista de sites (sem nenhum site, ela leva à galeria de templates). */
export const NATIVE_BUILDER_HREF = "/criador-de-sites";

/** Sidebar padrão — o que todo cliente vê. */
export const clientNavigation: NavigationItem[] = [
  { href: "/home", icon: LayoutDashboard, name: "Painel", showForAdmin: true },
  {
    area: "client_hosting",
    href: "/manage/vps",
    icon: Server,
    name: "Hospedagem",
    showForAdmin: true,
  },
  {
    area: "client_hosting",
    href: "/vps-plans",
    icon: ShoppingCart,
    name: "Contratar Servidor",
  },
  {
    area: "client_hosting",
    href: "/minhas-assinaturas",
    icon: Package,
    name: "Minhas Assinaturas",
  },
  {
    area: "client_domains",
    href: "/domains",
    icon: Globe,
    name: "Domínios",
    showForAdmin: true,
  },
  {
    area: "client_billing",
    href: "/billing",
    icon: FileText,
    name: "Faturas",
    showForAdmin: true,
  },
  {
    builderOnly: true,
    href: NATIVE_BUILDER_HREF,
    icon: LayoutTemplate,
    match: "/criador-de-sites",
    matchExcept: ["/criador-de-sites/subcontas", AI_BUILDER_HREF],
    name: "Criador de Sites",
  },
  {
    aiBuilderPreviewOnly: true,
    href: AI_BUILDER_HREF,
    icon: Sparkles,
    match: AI_BUILDER_HREF,
    name: "Criador com IA",
  },
  {
    href: "/criador-de-sites/subcontas",
    icon: UserPlus,
    match: "/criador-de-sites/subcontas",
    name: "Usuários e acessos",
    showForAdmin: true,
    subaccountsOnly: true,
  },
  // E-mail profissional (Purelymail): desativado por enquanto. Para voltar, descomente o item (e o import de `Mail`
  // do lucide-react) e ligue `ENABLED` em `app/(auth)/email-profissional/layout.tsx`.
  // {
  //   area: "client_email",
  //   emailProOnly: true,
  //   href: "/email-profissional",
  //   icon: Mail,
  //   match: "/email-profissional",
  //   name: "E-mail profissional",
  //   showForAdmin: true,
  // },
  {
    area: "client_affiliate",
    href: "/affiliate",
    icon: Users,
    name: "Afiliados",
  },
  { area: "client_billing", href: "/carteira", icon: Wallet, name: "Carteira" },
  {
    area: "client_affiliate",
    href: "/vouchers",
    icon: Ticket,
    name: "Vouchers",
  },
];

export function getClientNavigation({
  aiBuilderHome = false,
  aiBuilderPreview = false,
  canAccessSiteBuilder,
  clientAreas = null,
  emailPro = false,
  isAdmin,
  manageSubaccounts = false,
}: {
  /** "Criador de Sites" abre a conversa da Atlas IA em vez da lista de sites (todos menos o admin master). */
  aiBuilderHome?: boolean;
  /** Admin master: mostra "Criador com IA", a tela que o usuário comum abre em "Criador de Sites". */
  aiBuilderPreview?: boolean;
  canAccessSiteBuilder: boolean;
  /** E-mail profissional configurado (`PURELYMAIL_API_TOKEN` e `PURELYMAIL_PROFIT_FEE`). */
  emailPro?: boolean;
  /** Áreas do painel do cliente liberadas para a conta; `null` = sem restrição (cliente comum e admin). */
  clientAreas?: readonly string[] | null;
  isAdmin: boolean;
  /** Conta principal do Criador de Sites (não é subconta): mostra "Usuários e acessos". */
  manageSubaccounts?: boolean;
}): NavigationItem[] {
  return clientNavigation
    .filter(item => {
      if (item.aiBuilderPreviewOnly) return aiBuilderPreview;
      if (item.adminOnly) return isAdmin;
      if (item.subaccountsOnly) return manageSubaccounts;
      if (item.builderOnly) return canAccessSiteBuilder || isAdmin;
      if (item.emailProOnly && !emailPro) return false;
      if (item.area && clientAreas && !clientAreas.includes(item.area))
        return false;
      return !isAdmin || item.showForAdmin;
    })
    .map(item =>
      item.builderOnly && (aiBuilderHome || aiBuilderPreview)
        ? {
            ...item,
            asksBuilder: true,
            href: aiBuilderHome ? AI_BUILDER_HREF : item.href,
          }
        : item
    );
}

/** Porta de entrada do modo admin — substitui os antigos itens soltos de admin. */
export const adminEntryItem: NavigationItem = {
  adminModeSwitch: "enter",
  href: "/admin",
  icon: Shield,
  name: "Administração",
};

/**
 * Itens que antes ficavam soltos na sidebar. Agora eles são os cards do painel
 * de administração — a sidebar em si não muda ao entrar no modo admin.
 */
export const adminNavigation: NavigationItem[] = [
  { href: "/admin/vps", icon: Shield, name: "Administração" },
  { href: "/admin/users", icon: Users, name: "Usuários Admin" },
  { href: "/admin/suppliers", icon: Globe, name: "Fornecedores" },
  { href: "/admin/financeiro", icon: Wallet, name: "Financeiro" },
  { href: "/admin/vps-plans", icon: Server, name: "Planos VPS" },
  { href: "/admin/affiliates", icon: Users, name: "Afiliados Admin" },
  { href: "/admin/vouchers", icon: Ticket, name: "Vouchers Admin" },
];

/** Todas as raízes de navegação — telas que não ganham botão de voltar. */
export const navigation: NavigationItem[] = [
  ...clientNavigation,
  adminEntryItem,
];
