"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import AtlasHostingLogo from "@/assets/atlas-hosting.svg";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../ui/tooltip";
import { isAdminPath, playAdminThemeTransition } from "../admin-mode";
import {
  adminEntryItem,
  getClientNavigation,
  type NavigationItem,
} from "../navigation";
import { BuilderChoiceDialog } from "./BuilderChoiceDialog";

export default function Sidebar({
  aiBuilderHome = false,
  aiBuilderPreview = false,
  canAccessSiteBuilder = false,
  clientAreas = null,
  emailPro = false,
  hasAdminAreas = false,
  isAdmin,
  manageSubaccounts = false,
}: {
  /** "Criador de Sites" abre a conversa da Atlas IA (todos menos o admin master). */
  aiBuilderHome?: boolean;
  /** Admin master: mostra "Criador com IA" (a tela do usuário comum). */
  aiBuilderPreview?: boolean;
  canAccessSiteBuilder?: boolean;
  /** Áreas do painel do cliente liberadas; `null` = sem restrição. */
  clientAreas?: string[] | null;
  /** E-mail profissional configurado no servidor: mostra o item no menu. */
  emailPro?: boolean;
  /** Usuário de equipe com acesso a alguma área de administração: mostra o botão do painel, sem virar admin. */
  hasAdminAreas?: boolean;
  isAdmin: boolean;
  /** Conta principal do Criador de Sites: mostra "Usuários e acessos". */
  manageSubaccounts?: boolean;
}) {
  const [isCompact, setIsCompact] = useState(true);
  const [choosingBuilder, setChoosingBuilder] = useState(false);

  /** A sidebar é sempre a mesma; o admin só ganha a porta de entrada do painel. */
  const filteredNavigation: NavigationItem[] = [
    ...getClientNavigation({
      aiBuilderHome,
      aiBuilderPreview,
      canAccessSiteBuilder,
      clientAreas,
      emailPro,
      isAdmin,
      manageSubaccounts,
    }),
    ...(isAdmin || hasAdminAreas ? [adminEntryItem] : []),
  ];

  return (
    <motion.div
      animate={{
        width: isCompact ? 60 : 256,
      }}
      className={cn(
        "z-10 hidden h-screen shrink-0 whitespace-nowrap border-border border-r bg-card md:flex md:flex-col",
        "relative overflow-hidden"
      )}
      data-app-chrome
      data-app-sidebar
      layout={true}
      onMouseEnter={() => setIsCompact(false)}
      onMouseLeave={() => setIsCompact(true)}
      transition={{
        duration: 0.25,
        ease: "easeInOut",
      }}
    >
      {/* Logo inteira (símbolo + nome): fechada, a barra de 60px mostra só o símbolo; ao abrir, o nome aparece junto.
          `currentColor`: escura no tema claro e branca no escuro. */}
      <div className="flex h-16 items-center px-3.5">
        <div className="min-w-0 overflow-hidden">
          <AtlasHostingLogo
            aria-label="Atlas Hosting"
            className="block h-7 w-[150px] min-w-[150px] text-foreground"
            role="img"
          />
        </div>
      </div>
      <motion.nav className="relative inset-shadow-[0_1px_0_0] inset-shadow-border z-90 m-0 box-border flex w-auto flex-1 flex-col space-y-1 overflow-y-auto px-2 py-4">
        <TooltipProvider delayDuration={0}>
          {filteredNavigation.map(item => (
            <NavItem
              isCompact={isCompact}
              item={item}
              key={item.name}
              onAskBuilder={() => setChoosingBuilder(true)}
            />
          ))}
        </TooltipProvider>
      </motion.nav>
      <BuilderChoiceDialog
        onOpenChange={setChoosingBuilder}
        open={choosingBuilder}
      />
    </motion.div>
  );
}

function NavItem({
  item,
  isCompact,
  onAskBuilder,
}: {
  isCompact: boolean;
  item: NavigationItem;
  /** Abre a pergunta "IA ou nativo" do Criador de Sites. */
  onAskBuilder: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const itemNameRef = useRef<HTMLSpanElement>(null);
  const itemWidth = itemNameRef.current?.scrollWidth;

  const inAdminMode = isAdminPath(pathname);
  const goesToAdmin = item.adminModeSwitch === "enter";
  /** Entrar no admin, ou sair dele clicando em qualquer outro item da sidebar. */
  const switchesAdminMode = goesToAdmin !== inAdminMode;
  const isActive = goesToAdmin
    ? inAdminMode
    : pathname === item.href ||
      Boolean(
        item.match &&
          pathname.startsWith(item.match) &&
          !item.matchExcept?.some(prefix => pathname.startsWith(prefix))
      );

  const handleAdminModeSwitch = (
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    playAdminThemeTransition({
      enable: goesToAdmin,
      origin: {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      },
    });
    router.push(item.href);
  };

  const content = (
    <MotionLink
      className={cn(
        "group relative box-border flex w-full items-center rounded-md px-3 py-2 font-medium text-sm transition-all",
        item.disabled
          ? "cursor-not-allowed opacity-50 grayscale-[0.5]"
          : isActive
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
      href={item.disabled ? "#" : item.href}
      initial={{ marginLeft: 0, marginRight: 0 }}
      key={item.name}
      layout={true}
      onClick={e => {
        if (item.disabled) {
          e.preventDefault();
          return;
        }
        if (item.asksBuilder && !(e.ctrlKey || e.metaKey || e.shiftKey)) {
          e.preventDefault();
          onAskBuilder();
          return;
        }
        if (switchesAdminMode) handleAdminModeSwitch(e);
      }}
      title={isCompact ? undefined : item.name}
    >
      <item.icon
        className={cn(
          "h-5 w-5 flex-shrink-0",
          item.disabled
            ? "text-muted-foreground"
            : isActive
              ? "text-accent-foreground"
              : "text-muted-foreground group-hover:text-accent-foreground"
        )}
      />
      <AnimatePresence mode="sync">
        {!isCompact && (
          <motion.span
            animate={{
              opacity: 1,
              paddingLeft: "0.5rem",
              width: itemWidth || "auto",
            }}
            className="box-border w-full flex-1 overflow-x-hidden whitespace-nowrap"
            exit={{ opacity: 0, paddingLeft: 0, width: 0 }}
            initial={{ opacity: 0, paddingLeft: 0, width: 0 }}
            ref={itemNameRef}
            transition={{
              duration: 0.3,
              ease: "easeOut",
            }}
          >
            {item.name}
          </motion.span>
        )}
      </AnimatePresence>
      {item.disabled && !isCompact && (
        <span className="ml-auto rounded bg-primary/10 px-1.5 py-0.5 font-bold text-[10px] text-primary/70 uppercase tracking-wider">
          Breve
        </span>
      )}
    </MotionLink>
  );

  if (item.disabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent className="font-medium" side="right">
          Em breve
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}

const MotionLink = motion.create(Link);
