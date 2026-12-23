"use client";

import { format } from "date-fns";
import {
  ArrowRight,
  Crown,
  Eye,
  Info,
  Lock,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatBrl } from "@/lib/template-exclusivity/rules";
import { EditorLink } from "../../components/EditorLink";
import {
  BuyExclusivityButton,
  ExclusivityBadge,
  ExclusivityRulesButton,
  type ExclusivityView,
  ProposalButton,
} from "../../exclusividades/components/ExclusivityControls";
import MasterTemplateControls from "./MasterTemplateControls";
import TemplateFilter from "./TemplateFilter";
import { filterByTags } from "./template-filter";
import UseTemplateButton from "./UseTemplateButton";

export interface GalleryTemplate {
  /** Estado da exclusividade para quem está vendo (ausente = template livre). */
  exclusivity?: ExclusivityView;
  /** Template do WordPress excluído da lista (só visual): aparece só em "Excluídos". */
  hidden?: boolean;
  /**
   * Modo Dev: o template já foi editado à mão (mostra o selo e "Descartar edições") e, com rascunho, quando e por quem
   * ele foi salvo por último (ms e nome); ausente = quem vê não edita templates.
   */
  master?: {
    draft: boolean;
    draftAt?: number;
    draftBy?: string;
    edited: boolean;
  };
  id: string;
  name: string;
  /** Categoria Premium (selo roxo; grátis por enquanto). Definida pelo admin master em Admin → Exclusividade. */
  premium?: boolean;
  previewBackground: string;
  tags: string[];
  /** Template do WordPress (cópia para sites importados): só o admin master recebe. */
  wordpress?: boolean;
  /** Miniatura menor para a grade. */
  thumb: ReactNode;
}

type ExclusivityFilter = "all" | "available" | "mine" | "premium";

const chip = (active: boolean) =>
  `flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] ${
    active
      ? "border-[color:var(--sbx-ink)] bg-[color:var(--sbx-ink)] text-[color:var(--sbx-on-ink)]"
      : "border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] text-[color:var(--sbx-ink)]"
  }`;

/** Premium só aparece quando o template não está com a exclusividade ligada (Exclusivo tem o selo dele). */
const isPremium = (t: GalleryTemplate) =>
  Boolean(t.premium) && (!t.exclusivity || t.exclusivity.kind === "public");

/** Contorno do card conforme a categoria: Exclusivo dourado, Premium roxo. */
function cardFrame(state?: ExclusivityView, premium?: boolean): string {
  if (state?.kind === "available") {
    return "border-[#d4a017] shadow-[0_6px_20px_rgba(212,160,23,0.18)]";
  }
  if (state?.kind === "owned_by_me") {
    return "border-[#d4a017] shadow-[0_0_0_3px_rgba(247,215,116,0.45)]";
  }
  if (premium) {
    return "border-[#7c3aed] shadow-[0_6px_20px_rgba(124,58,237,0.16)]";
  }
  return "border-[color:var(--sbx-line-b)] hover:border-[color:var(--sbx-line-x)] hover:shadow-[0_4px_18px_rgba(30,28,24,0.06)]";
}

const DEV_KEY = "sb-dev-mode";
/** Lado do modo Dev ("clientes" ou "wp"), lembrado neste navegador. */
const DEV_SIDE_KEY = "sb-dev-side";
type DevSide = "clientes" | "wp";

export default function TemplateGallery({
  aiAvailable = false,
  devAvailable = false,
  templates: allTemplates,
}: {
  /** Criador com IA, em teste: só o admin master vê o botão. */
  aiAvailable?: boolean;
  /** Admin master e quem ele liberou: mostra a chave do modo Dev (editar os templates de demonstração). */
  devAvailable?: boolean;
  templates: GalleryTemplate[];
}) {
  // Modo Dev: lembra a escolha neste navegador. Começa desligado (como o cliente vê) e liga depois de ler a escolha.
  const [dev, setDev] = useState(false);
  const [devSide, setDevSide] = useState<DevSide>("clientes");
  useEffect(() => {
    if (!devAvailable) return;
    try {
      setDev(localStorage.getItem(DEV_KEY) === "1");
      setDevSide(
        localStorage.getItem(DEV_SIDE_KEY) === "wp" ? "wp" : "clientes"
      );
    } catch {
      // sem acesso ao armazenamento: segue desligado
    }
  }, [devAvailable]);
  const changeDevSide = (side: DevSide) => {
    setDevSide(side);
    setTag(null);
    setSub(null);
    setExclusivity("all");
    setTrash(false);
    try {
      localStorage.setItem(DEV_SIDE_KEY, side);
    } catch {
      // sem acesso ao armazenamento: vale só nesta visita
    }
  };
  const changeDev = (on: boolean) => {
    setDev(on);
    try {
      localStorage.setItem(DEV_KEY, on ? "1" : "0");
    } catch {
      // sem acesso ao armazenamento: vale só nesta visita
    }
  };
  const devOn = devAvailable && dev;
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [sub, setSub] = useState<string | null>(null);
  const [exclusivity, setExclusivity] = useState<ExclusivityFilter>("all");
  // Dois grupos: os templates de sempre e as cópias para sites importados do WordPress (só para quem tem acesso).
  const [wp, setWp] = useState(false);
  const hasWordpress = allTemplates.some(t => t.wordpress);
  // Modo Dev ligado: a chave de dois lados (Clientes | WordPress) escolhe o grupo; desligado, as abas de sempre.
  const showWp = hasWordpress && (devOn ? devSide === "wp" : wp);
  // Templates do WordPress excluídos da lista ficam só em "Excluídos" (nada é apagado).
  const [trash, setTrash] = useState(false);
  const hiddenCount = allTemplates.filter(t => t.wordpress && t.hidden).length;
  const showTrash = showWp && trash && hiddenCount > 0;
  const templates = useMemo(
    () =>
      allTemplates.filter(
        t =>
          Boolean(t.wordpress) === showWp &&
          (!showWp || Boolean(t.hidden) === showTrash)
      ),
    [allTemplates, showWp, showTrash]
  );
  const wordpressCount = allTemplates.filter(
    t => t.wordpress && !t.hidden
  ).length;
  const changeGroup = (value: boolean) => {
    setWp(value);
    setTag(null);
    setSub(null);
    setExclusivity("all");
    setTrash(false);
  };

  const availableCount = templates.filter(
    t => t.exclusivity?.kind === "available"
  ).length;
  const mineCount = templates.filter(
    t => t.exclusivity?.kind === "owned_by_me"
  ).length;
  const premiumCount = templates.filter(isPremium).length;

  const q = search.trim().toLowerCase();
  const matches = filterByTags(templates, tag, sub).filter(
    t =>
      (exclusivity === "all" ||
        (exclusivity === "available" && t.exclusivity?.kind === "available") ||
        (exclusivity === "mine" && t.exclusivity?.kind === "owned_by_me") ||
        (exclusivity === "premium" && isPremium(t))) &&
      (!q || `${t.name} ${t.tags.join(" ")}`.toLowerCase().includes(q))
  );

  const toggleExclusivity = (value: ExclusivityFilter) =>
    setExclusivity(current => (current === value ? "all" : value));

  return (
    <div className="flex flex-col gap-6">
      {devAvailable ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)] px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="rounded-md bg-[#1d1c1a] px-2 py-1 font-mono text-[#d6f34a] text-[13px]">
                {"</>"}
              </span>
              <div>
                <div className="font-medium text-sm">Modo Dev</div>
                <div className="text-[color:var(--sbx-mute)] text-xs">
                  Edite os templates de demonstração desta página.
                </div>
              </div>
            </div>
            <button
              aria-checked={devOn}
              aria-label="Modo Dev"
              className={`relative h-6 w-11 rounded-full transition-colors ${
                devOn
                  ? "bg-[color:var(--sbx-ink)]"
                  : "bg-[color:var(--sbx-line-strong)]"
              }`}
              onClick={() => changeDev(!devOn)}
              role="switch"
              type="button"
            >
              <span
                className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                  devOn ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
          {devOn && hasWordpress ? (
            <DevSideSwitch
              onChange={changeDevSide}
              side={devSide}
              wordpressCount={wordpressCount}
            />
          ) : null}
          {devOn ? (
            <div
              className="rounded-[14px] border border-[color:var(--sbx-warn-line)] bg-[color:var(--sbx-warn-bg)] px-4 py-3 text-[color:var(--sbx-warn-fg)] text-sm leading-[1.5]"
              role="status"
            >
              <strong className="font-medium">
                {"</>"} Modo Dev ligado ·{" "}
                {showWp
                  ? "editando os templates do WordPress."
                  : "editando os templates dos clientes."}
              </strong>{" "}
              Estes são <strong>templates de demonstração</strong>. Em{" "}
              <em>Editar template</em> o que você mexe fica em{" "}
              <strong>rascunho</strong> e só vira a versão que os clientes
              recebem quando você clica em <em>Publicar no template</em>, dentro
              do editor. Sites que já foram criados não mudam. Use{" "}
              <em>Descartar edições</em> para voltar ao original. Com o modo Dev
              ligado, clicar no template <strong>abre a edição dele</strong> e
              não cria um site; para criar um site, desligue o modo Dev.
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <h1 className="font-medium text-[28px] tracking-[-0.02em]">
          Escolha um ponto de partida
        </h1>
        <p className="text-[color:var(--sbx-mute)] text-sm">
          Tudo pode ser alterado depois, direto no editor. Alguns templates
          podem ser só seus:{" "}
          <Link className="underline" href="/criador-de-sites/exclusividades">
            minhas exclusividades e propostas
          </Link>
          .
        </p>
      </div>

      {aiAvailable && (
        <Link
          className="group flex flex-col gap-4 rounded-[14px] border border-[#2c2c30] bg-[#1e1e21] px-[22px] py-5 text-[#ededed] transition-colors hover:border-[#3a3a40] sm:flex-row sm:items-center sm:gap-[18px]"
          href="/criador-de-sites/novo/ia"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-[#26262a] text-[#d6f34a]">
            <Sparkles className="size-5" />
          </span>
          <span className="flex flex-1 flex-col gap-1">
            <span className="font-medium text-base">Criar com Atlas IA</span>
            <span className="text-[#8a8a90] text-[13.5px]">
              Descreva sua landing page em uma conversa e veja a prévia
              atualizar a cada pedido.
            </span>
          </span>
          <span className="inline-flex h-10 w-fit shrink-0 items-center gap-2 rounded-full bg-[#d6f34a] px-[18px] font-medium text-[#141416] text-sm transition-transform group-hover:translate-x-0.5">
            Criar com IA
            <ArrowRight className="size-[15px]" />
          </span>
        </Link>
      )}

      {hasWordpress && !devOn ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            className={chip(!wp)}
            onClick={() => changeGroup(false)}
            type="button"
          >
            Templates
          </button>
          <button
            className={chip(wp)}
            onClick={() => changeGroup(true)}
            type="button"
          >
            Importados do WordPress
            <span className="text-[11px] opacity-60">{wordpressCount}</span>
          </button>
          {wp ? (
            <span className="text-[color:var(--sbx-mute)] text-xs">
              Cópias de todos os templates, só para os admins master dos
              templates.
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-10 min-w-60 flex-1 items-center gap-2 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3.5">
          <Search className="size-[15px] text-[color:var(--sbx-faint)]" />
          <input
            className="flex-1 border-0 bg-transparent text-sm outline-none"
            onChange={e => setSearch(e.target.value)}
            placeholder="Pesquise por um template..."
            value={search}
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <TemplateFilter
            onChange={(nextTag, nextSub) => {
              setTag(nextTag);
              setSub(nextSub);
            }}
            sub={sub}
            tag={tag}
            templates={templates}
          />
          {showWp && hiddenCount > 0 ? (
            <button
              className={chip(showTrash)}
              onClick={() => {
                setTrash(value => !value);
                setTag(null);
                setSub(null);
              }}
              type="button"
            >
              <Trash2 className="size-[13px]" />
              Excluídos
              <span className="text-[11px] opacity-60">{hiddenCount}</span>
            </button>
          ) : null}
          {(availableCount > 0 || mineCount > 0 || premiumCount > 0) && (
            <span className="mx-1 my-2 w-px self-stretch bg-[color:var(--sbx-line)]" />
          )}
          {availableCount > 0 && (
            <button
              className={chip(exclusivity === "available")}
              onClick={() => toggleExclusivity("available")}
              type="button"
            >
              <Crown className="size-[13px]" />
              Com exclusividade
              <span className="text-[11px] opacity-60">{availableCount}</span>
            </button>
          )}
          {mineCount > 0 && (
            <button
              className={chip(exclusivity === "mine")}
              onClick={() => toggleExclusivity("mine")}
              type="button"
            >
              <Crown className="size-[13px]" />
              Meus exclusivos
              <span className="text-[11px] opacity-60">{mineCount}</span>
            </button>
          )}
          {premiumCount > 0 && (
            <button
              className={chip(exclusivity === "premium")}
              onClick={() => toggleExclusivity("premium")}
              type="button"
            >
              <Sparkles className="size-[13px]" />
              Premium
              <span className="text-[11px] opacity-60">{premiumCount}</span>
            </button>
          )}
        </div>
      </div>

      {matches.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[18px]">
          {matches.map(t => (
            <TemplateCard dev={devOn} key={t.id} template={t} />
          ))}
        </div>
      ) : (
        <div className="p-10 text-center text-[color:var(--sbx-mute)] text-sm">
          Nenhum template encontrado.
        </div>
      )}
    </div>
  );
}

/** Chave de dois lados do modo Dev: editar os templates dos clientes ou os do WordPress (só o admin master a vê). */
function DevSideSwitch({
  onChange,
  side,
  wordpressCount,
}: {
  onChange: (side: DevSide) => void;
  side: DevSide;
  wordpressCount: number;
}) {
  const option = (value: DevSide, label: string, count?: number) => (
    <button
      aria-pressed={side === value}
      className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] transition-colors ${
        side === value
          ? value === "wp"
            ? "bg-[#2563eb] font-medium text-white"
            : "bg-[color:var(--sbx-ink)] font-medium text-[color:var(--sbx-on-ink)]"
          : "text-[color:var(--sbx-ink)]"
      }`}
      onClick={() => onChange(value)}
      type="button"
    >
      {label}
      {count !== undefined ? (
        <span className="text-[11px] opacity-60">{count}</span>
      ) : null}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)] px-4 py-3">
      <span className="font-medium text-sm">Editar</span>
      <fieldset
        aria-label="Lado do modo Dev"
        className="m-0 flex min-w-[320px] flex-1 gap-1 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-fill-b)] p-1 sm:max-w-[460px]"
      >
        {option("clientes", "Templates dos clientes")}
        {option("wp", "Templates do WordPress", wordpressCount)}
      </fieldset>
      <Popover>
        <PopoverTrigger
          aria-label="Sobre os dois lados do modo Dev"
          className="flex size-7 items-center justify-center rounded-full text-[color:var(--sbx-mute)] hover:bg-[color:var(--sbx-fill-b)]"
        >
          <Info className="size-4" />
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 text-[13px] leading-[1.45]">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              <b>Templates dos clientes</b>: os da galeria, que todos recebem em
              “Usar este template”.
            </li>
            <li>
              <b>Templates do WordPress</b>: as cópias para sites importados, só
              dos admins master dos templates.
            </li>
            <li>
              Cada lado tem os próprios rascunhos e publicações: editar um não
              muda o outro.
            </li>
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function TemplateCard({
  dev,
  template: t,
}: {
  /** Modo Dev ligado: mostra "Editado" e os botões de editar o template. */
  dev: boolean;
  template: GalleryTemplate;
}) {
  const state = t.exclusivity;
  const locked = state?.kind === "owned_by_other" || state?.kind === "reserved";
  // Modo Dev: o cartão é do template, não de um site. Clicar abre a edição do template (nunca cria um site nem leva
  // para "Meus sites"); "Usar este template" some.
  const editing = dev && Boolean(t.master);

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-[14px] border bg-[color:var(--sbx-card)] [contain-intrinsic-size:auto_470px] [content-visibility:auto] ${cardFrame(state, isPremium(t))}`}
    >
      {/* O site da miniatura tem links: o link fica por cima, nunca em volta. */}
      <div
        className="relative aspect-[4/3] overflow-hidden border-[color:var(--sbx-line-soft)] border-b"
        style={{ background: t.previewBackground }}
      >
        <div
          className={
            locked ? "absolute inset-0 grayscale-[0.7]" : "absolute inset-0"
          }
        >
          {t.thumb}
        </div>
        {dev && (t.master?.edited || t.master?.draft) ? (
          <span className="absolute top-2.5 right-2.5 z-20 flex gap-1">
            {t.master?.edited ? (
              <span className="rounded-full bg-[color:var(--sbx-ink)] px-2.5 py-1 text-[11px] text-[color:var(--sbx-on-ink)]">
                Publicado
              </span>
            ) : null}
            {t.master?.draft ? (
              <span className="rounded-full bg-[#f59e0b] px-2.5 py-1 text-[#1d1c1a] text-[11px]">
                Rascunho
              </span>
            ) : null}
          </span>
        ) : null}
        {locked ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[linear-gradient(180deg,rgba(29,28,26,0.25),rgba(29,28,26,0.72))] px-6 text-center text-white">
            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15">
              <Lock className="size-[17px]" />
            </span>
            <span className="font-medium text-[13px]">
              {state?.kind === "reserved"
                ? "Reservado"
                : "Exclusivo de outro usuário"}
            </span>
            <span className="text-[12px] text-white/80 leading-[1.4]">
              {state?.kind === "reserved"
                ? "Outra pessoa está concluindo a compra da exclusividade."
                : "Faça uma proposta para comprar a exclusividade."}
            </span>
          </div>
        ) : (
          <>
            <ExclusivityBadge premium={isPremium(t)} state={state} />
            {editing ? (
              <EditorLink
                aria-label={`Editar o template ${t.name} (modo Dev)`}
                className="absolute inset-0"
                href={`/criador-de-sites/templates/${t.id}`}
              />
            ) : (
              <UseTemplateButton
                ariaLabel={`Usar o template ${t.name}`}
                className="absolute inset-0"
                templateId={t.id}
                templateName={t.name}
              />
            )}
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 px-4 py-3.5">
        <div className="font-medium text-sm">{t.name}</div>
        {dev && t.master?.draft ? (
          <div
            className="text-[#92400e] text-[12px] leading-[1.35]"
            suppressHydrationWarning
            title="O rascunho está guardado. Os clientes só recebem depois de Publicar no template, dentro do editor."
          >
            Rascunho salvo
            {t.master.draftAt
              ? ` ${format(new Date(t.master.draftAt), "dd/MM HH:mm")}`
              : ""}
            {t.master.draftBy ? ` por ${t.master.draftBy}` : ""} · não publicado
          </div>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {t.tags.map(tagName => (
            <span
              className="rounded-full bg-[color:var(--sbx-fill-b)] px-2 py-0.5 text-[11px] text-[color:var(--sbx-mid)]"
              key={tagName}
            >
              {tagName}
            </span>
          ))}
        </div>
        <div className="mt-auto flex flex-wrap gap-2 pt-1.5">
          {!locked && !editing && (
            <UseTemplateButton
              className="rounded-full bg-[#d6f34a] px-4 py-2 font-medium text-[#1d1c1a] text-[13px] disabled:opacity-60"
              templateId={t.id}
              templateName={t.name}
            >
              Usar este template
            </UseTemplateButton>
          )}
          {state?.kind === "owned_by_other" && (
            <ProposalButton
              className="flex items-center gap-1.5 rounded-full bg-[color:var(--sbx-ink)] px-3.5 py-2 font-medium text-[13px] text-[color:var(--sbx-on-ink)]"
              minOfferBrl={state.minOfferBrl}
              templateId={t.id}
              templateName={t.name}
            >
              Fazer proposta
            </ProposalButton>
          )}
          <Link
            className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3 py-2 text-[13px]"
            href={`/criador-de-sites/preview/${t.id}`}
            prefetch={false}
            rel="noopener"
            target="_blank"
          >
            <Eye className="size-[14px]" />
            Pré-visualizar
          </Link>
          {dev && t.master ? (
            <MasterTemplateControls
              edited={t.master.edited}
              hidden={Boolean(t.hidden)}
              templateId={t.id}
              templateName={t.name}
              wordpress={Boolean(t.wordpress)}
            />
          ) : null}
        </div>
      </div>

      <StatusStrip state={state} template={t} />
    </div>
  );
}

/** Faixa no rodapé do card com o resumo e a ação da exclusividade. */
function StatusStrip({
  state,
  template,
}: {
  state?: ExclusivityView;
  template: GalleryTemplate;
}) {
  const row = "flex items-center gap-2 border-t px-4 py-2.5 text-[12px]";
  const cta =
    "flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-[3px] font-medium underline underline-offset-2 disabled:opacity-60";

  if (state?.kind === "available") {
    return (
      <div
        className={`${row} border-[color:var(--sbx-ink)] bg-[color:var(--sbx-ink)] text-[color:var(--sbx-on-ink)]`}
      >
        <Crown className="size-[13px] shrink-0 text-[#f7d774]" />
        <span className="min-w-0 flex-1 leading-[1.35]">
          Exclusividade por {formatBrl(state.annualPriceBrl)}/ano
        </span>
        <BuyExclusivityButton
          className={`${cta} bg-[linear-gradient(135deg,#f7d774,#d4a017)] text-[#3a2a00]`}
          templateId={template.id}
        >
          Garantir
        </BuyExclusivityButton>
      </div>
    );
  }

  if (state?.kind === "owned_by_me") {
    return (
      <div
        className={`${row} border-[#d4a017]/40 bg-[#d4a017]/10 text-[color:var(--sbx-ink)]`}
      >
        <Crown className="size-[13px] shrink-0 text-[#b8860b]" />
        <span className="min-w-0 flex-1 leading-[1.35]">
          Só você pode usar
          {state.expiresAt
            ? ` até ${format(new Date(state.expiresAt), "dd/MM/yyyy")}`
            : ""}
        </span>
        <Link className={cta} href="/criador-de-sites/exclusividades">
          Gerenciar
        </Link>
      </div>
    );
  }

  if (state?.kind === "owned_by_other") {
    return (
      <div
        className={`${row} border-[color:var(--sbx-line-soft)] bg-[color:var(--sbx-bg-alt2)] text-[color:var(--sbx-ink)]`}
      >
        <Lock className="size-[13px] shrink-0" />
        <span className="min-w-0 flex-1 leading-[1.35]">
          Propostas a partir de {formatBrl(state.minOfferBrl)}
        </span>
        <ExclusivityRulesButton
          className={cta}
          minOfferBrl={state.minOfferBrl}
        />
      </div>
    );
  }

  return null;
}
