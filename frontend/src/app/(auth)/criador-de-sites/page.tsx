import {
  canEditSite,
  isPostsOnly,
  LANDING_TEMPLATE_ID,
  permissionLabel,
} from "@repo/site-builder";
import { format } from "date-fns";
import { desc, eq, sql } from "drizzle-orm";
import {
  Crown,
  History,
  LayoutTemplate,
  PenLine,
  Plus,
  Sparkles,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getRealUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pgBuilderPublication, pgBuilderSite } from "@/lib/db/schema";
import { hasAreaAccess } from "@/lib/permissions/access";
import { isMasterAdmin } from "@/lib/permissions/master";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { activeAiSubscription } from "@/lib/site-builder/ai/access";
import { canUseAiBuilder } from "@/lib/site-builder/ai/gate";
import { pendingForReviewer } from "@/lib/site-builder/delegation";
import {
  isSubaccount,
  type MemberAccess,
  memberSites,
  readMemberAccess,
} from "@/lib/site-builder/members";
import { loadThumbSites } from "@/lib/site-builder/thumb-sites";
import ClientSitesModal from "./components/ClientSitesModal";
import { EditorLink } from "./components/EditorLink";
import { Frame } from "./components/Frame";
import LiveCursorsModal from "./components/LiveCursorsModal";
import PendingChanges from "./components/PendingChanges";
import SiteCard, { type SiteStatus } from "./components/SiteCard";
import SiteFilter, { parseSiteFilter } from "./components/SiteFilter";
import { SiteThumb } from "./components/SiteThumb";

export const metadata: Metadata = {
  description: "Crie e edite seus sites a partir de templates prontos",
  title: "Criador de Sites - Atlas Hosting",
};

export default async function SiteBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireBuilderUser();
  // Subconta "só posts": vê só os sites que a conta principal liberou, para escrever posts.
  if (await isSubaccount(user.id)) return <SubaccountSites userId={user.id} />;
  const filter = parseSiteFilter((await searchParams).status);
  // Admin master e quem ele liberou veem os sites de todos os clientes; as alterações que eles propõem nos MEUS sites
  // esperam a minha aprovação.
  const [canBrowse, canEditClients, pending, real] = await Promise.all([
    hasAreaAccess(user, "admin_templates", "view"),
    hasAreaAccess(user, "admin_templates", "edit"),
    pendingForReviewer(user),
    getRealUser(),
  ]);
  const allSites = await db
    .select({
      // Só a cor de fundo: o conteúdo inteiro de cada site não precisa vir para desenhar o cartão.
      background: sql<string | null>`${pgBuilderSite.content}->'theme'->>'bg'`,
      blockedAt: pgBuilderSite.exclusivityBlockedAt,
      deadlineAt: pgBuilderSite.exclusivityDeadlineAt,
      domain: pgBuilderPublication.domain,
      id: pgBuilderSite.id,
      name: pgBuilderSite.name,
      publicationStatus: pgBuilderPublication.status,
      templateId: pgBuilderSite.templateId,
    })
    .from(pgBuilderSite)
    .leftJoin(
      pgBuilderPublication,
      eq(pgBuilderPublication.siteId, pgBuilderSite.id)
    )
    .where(eq(pgBuilderSite.userId, user.id))
    .orderBy(desc(pgBuilderSite.updatedAt));

  // Os projetos da Atlas IA ficam nas conversas do criador, não aqui. Quem não tem mais acesso a ele (assinatura
  // encerrada) volta a vê-los nesta lista, para não perder o site.
  const aiBuilder =
    canUseAiBuilder(user) && Boolean(await activeAiSubscription(user.id));
  const mySites = aiBuilder
    ? allSites.filter(s => s.templateId !== LANDING_TEMPLATE_ID)
    : allSites;

  // Quem pode ver os sites dos clientes fica nesta tela mesmo sem site próprio (o botão "Sites de clientes" está aqui).
  // Conta vinculada como subconta de alguém: além dos próprios sites, os sites em que ela posta.
  const postSites = await memberSites(user.id);
  const postAccess = postSites.length ? await readMemberAccess(user.id) : null;
  if (allSites.length === 0 && !canBrowse && postSites.length === 0)
    redirect("/criador-de-sites/novo");

  const live = mySites.filter(s => s.publicationStatus === "published").length;
  const waiting = mySites.length - live;
  const visibleSites = mySites.filter(s =>
    filter === "todos"
      ? true
      : filter === "no-ar"
        ? s.publicationStatus === "published"
        : s.publicationStatus !== "published"
  );

  // Começa agora e a página não espera: cada miniatura entra por streaming quando isto resolver.
  const thumbContents = loadThumbSites(
    user.id,
    visibleSites.map(s => s.id)
  );

  return (
    <Frame
      crumbs={[{ label: "Sites" }]}
      icon={<LayoutTemplate className="size-[15px]" />}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-20 md:px-10">
        <div className="flex flex-col gap-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h1 className="font-medium text-[28px] tracking-[-0.02em]">
                Meus sites
              </h1>
              <p className="text-[color:var(--sbx-mute)] text-sm">
                {mySites.length === 0
                  ? "Você ainda não criou nenhum site."
                  : `${live} no ar · ${waiting} sem publicar`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isMasterAdmin(real) ? <LiveCursorsModal /> : null}
              {canBrowse ? <ClientSitesModal canEdit={canEditClients} /> : null}
              {mySites.length > 0 || user.isAdmin === true ? (
                <Link
                  className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-[18px] py-2.5 text-[color:var(--sbx-ink)] text-sm"
                  href="/criador-de-sites/historico"
                >
                  <History className="size-[15px]" />
                  Histórico dos posts
                </Link>
              ) : null}
              <Link
                className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-[18px] py-2.5 text-[color:var(--sbx-ink)] text-sm"
                href="/criador-de-sites/exclusividades"
              >
                <Crown className="size-[15px]" />
                Exclusividades
              </Link>
              {aiBuilder ? (
                <Link
                  className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-[18px] py-2.5 text-[color:var(--sbx-ink)] text-sm"
                  href="/criador-de-sites/novo/ia"
                >
                  <Sparkles className="size-[15px]" />
                  Conversas da Atlas IA
                </Link>
              ) : null}
              <Link
                className="flex items-center gap-1.5 rounded-full bg-[#d6f34a] px-[18px] py-2.5 font-medium text-[#1d1c1a] text-sm"
                href="/criador-de-sites/novo"
              >
                <Plus className="size-[15px]" />
                Criar site
              </Link>
            </div>
          </div>

          {postSites.length > 0 ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="font-medium text-lg">Sites da equipe</h2>
                <p className="text-[color:var(--sbx-mute)] text-sm">
                  Liberados por outra conta. {accessText(postAccess)}
                </p>
              </div>
              <PostSitesGrid access={postAccess} sites={postSites} />
            </div>
          ) : null}

          {pending.length > 0 ? (
            <PendingChanges
              items={pending.map(p => ({
                id: p.id,
                requesterEmail: p.requesterEmail,
                requesterName: p.requesterName,
                siteName: p.siteName,
                updatedAt: p.updatedAt.toISOString(),
              }))}
            />
          ) : null}

          <SiteFilter
            active={filter}
            counts={{
              "nao-publicado": waiting,
              "no-ar": live,
              todos: mySites.length,
            }}
          />

          {visibleSites.length > 0 ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-[18px]">
              {visibleSites.map(site => {
                const status: SiteStatus =
                  site.publicationStatus === "published"
                    ? "published"
                    : site.publicationStatus === "failed"
                      ? "failed"
                      : site.publicationStatus === "suspended"
                        ? "suspended"
                        : "draft";
                return (
                  <SiteCard
                    background={site.background ?? "#030712"}
                    domain={site.domain}
                    exclusivityNotice={
                      site.blockedAt
                        ? "Bloqueado: o template é exclusivo de outro usuário. Crie um site novo com outro template."
                        : site.deadlineAt
                          ? `O template ficou exclusivo de outro usuário: este site sai do ar em ${format(site.deadlineAt, "dd/MM/yyyy")}.`
                          : null
                    }
                    id={site.id}
                    key={site.id}
                    madeByAi={site.templateId === LANDING_TEMPLATE_ID}
                    name={site.name}
                    status={status}
                    thumb={
                      <SiteThumb contents={thumbContents} siteId={site.id} />
                    }
                  />
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-[14px] border border-[color:var(--sbx-line-strong)] border-dashed p-12 text-center text-[color:var(--sbx-mute)] text-sm">
              {mySites.length === 0
                ? "Você ainda não criou nenhum site."
                : filter === "no-ar"
                  ? "Nenhum site no ar ainda."
                  : "Nenhum site em desenvolvimento: todos já foram publicados."}
              {mySites.length === 0 ? (
                <Link
                  className="text-[color:var(--sbx-ink)] underline"
                  href="/criador-de-sites/novo"
                >
                  Criar o primeiro site
                </Link>
              ) : (
                <Link
                  className="text-[color:var(--sbx-ink)] underline"
                  href="/criador-de-sites"
                  replace
                >
                  Ver todos os sites
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}

/** "Sites" da subconta: os sites liberados pela conta principal, cada um com "Editar posts". */
async function SubaccountSites({ userId }: { userId: string }) {
  const sites = await memberSites(userId);
  const access = await readMemberAccess(userId);
  return (
    <Frame
      crumbs={[{ label: "Sites" }]}
      icon={<LayoutTemplate className="size-[15px]" />}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-20 md:px-10">
        <div className="flex flex-col gap-7">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-medium text-[28px] tracking-[-0.02em]">
              Sites da equipe
            </h1>
            <p className="text-[color:var(--sbx-mute)] text-sm">
              {accessText(access)} O resto de cada site é com a conta principal.
            </p>
          </div>
          {sites.length === 0 ? (
            <p className="rounded-xl border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-5 py-8 text-center text-[color:var(--sbx-mute)] text-sm">
              Nenhum site liberado ainda. Peça para a conta principal liberar um
              site para você.
            </p>
          ) : (
            <PostSitesGrid access={access} sites={sites} />
          )}
        </div>
      </div>
    </Frame>
  );
}

/** O que o nível de acesso deixa fazer nos sites da equipe, numa frase. */
function accessText(access: MemberAccess | null): string {
  if (!access || access.role === "viewer" || !canEditSite(access.permissions))
    return "Você vê estes sites, sem alterar.";
  if (access.role === "admin") return "Você edita tudo nestes sites.";
  if (isPostsOnly(access.permissions))
    return access.permissions.includes("publish")
      ? "Você cria, edita e publica posts nestes sites."
      : "Você cria e edita posts nestes sites.";
  return `Você pode mudar: ${access.permissions.map(permissionLabel).join(", ")}.`;
}

/** Cartões dos sites liberados por uma conta principal, com o botão conforme o nível de acesso. */
function PostSitesGrid({
  access,
  sites,
}: {
  access: MemberAccess | null;
  sites: Awaited<ReturnType<typeof memberSites>>;
}) {
  const label =
    !access || !canEditSite(access.permissions)
      ? "Ver site"
      : isPostsOnly(access.permissions)
        ? "Editar posts"
        : "Editar site";
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[18px]">
      {sites.map(site => (
        <div
          className="flex flex-col gap-3 rounded-2xl border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] p-5"
          key={site.id}
        >
          <div className="flex flex-col gap-1">
            <span className="font-medium text-[17px]">{site.name}</span>
            <span className="text-[13px] text-[color:var(--sbx-mute)]">
              De {site.ownerName} · atualizado em{" "}
              {format(site.updatedAt, "dd/MM/yyyy")}
            </span>
          </div>
          <EditorLink
            className="flex items-center justify-center gap-1.5 rounded-full bg-[#1d1c1a] px-4 py-2.5 font-medium text-sm text-white"
            href={`/criador-de-sites/${site.id}`}
            icon={<PenLine className="size-[15px]" />}
            spinnerClassName="size-[15px]"
          >
            {label}
          </EditorLink>
        </div>
      ))}
    </div>
  );
}
