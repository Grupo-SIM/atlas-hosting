"use client";

import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ICON_GROUPS, ICONS, iconSvg } from "../model/icon-set.js";
import { ColorPickerButton } from "./ColorPicker.js";
import { Icon, type IconName } from "./icons.js";
import { Modal } from "./Modal.js";

/**
 * Controles compactos do painel do item, no jeito do Elementor: cor com dois ícones (cores do site e seletor), linha
 * com lápis que abre uma janelinha (tipografia, sombras), quatro lados com cadeado (preenchimento, margem, raio da
 * borda), abas Normal / Ao passar o mouse e a biblioteca de ícones.
 */

/** Avisa as outras janelinhas que uma abriu (só uma fica aberta por vez). */
const POP_EVENT = "sbe-pop-open";

/**
 * Botão com janelinha flutuante embaixo dele; fecha ao clicar fora, com Esc (sem tirar a seleção do item) ou quando
 * outra abre. `children` como função recebe `close` (ex.: escolher uma cor fecha a lista).
 */
export function PopButton({
  active,
  children,
  icon,
  title,
  width = 264,
}: {
  /** Destaca o botão (há algo definido lá dentro). */
  active?: boolean;
  children: ReactNode | ((close: () => void) => ReactNode);
  icon: IconName;
  title: string;
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const id = useRef(Math.random());
  const [pos, setPos] = useState<{
    left: number;
    maxHeight: number;
    top: number;
  } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!(open && button.current)) return;
    const r = button.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - width, innerWidth - width - 8));
    const top = Math.max(8, Math.min(r.bottom + 6, innerHeight - 320));
    setPos({ left, maxHeight: innerHeight - top - 8, top });
  }, [open, width]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // Na captura: o Esc fecha só a janelinha (o do editor tiraria a seleção do item).
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    const other = (e: Event) => {
      if ((e as CustomEvent<number>).detail !== id.current) setOpen(false);
    };
    addEventListener("pointerdown", down);
    addEventListener("keydown", key, true);
    addEventListener(POP_EVENT, other);
    dispatchEvent(new CustomEvent(POP_EVENT, { detail: id.current }));
    return () => {
      removeEventListener("pointerdown", down);
      removeEventListener("keydown", key, true);
      removeEventListener(POP_EVENT, other);
    };
  }, [open]);

  return (
    <div className="sbe-popwrap" ref={root}>
      <button
        aria-expanded={open}
        aria-label={title}
        className={active ? "sbe-iconbtn on" : "sbe-iconbtn"}
        onClick={() => setOpen(o => !o)}
        ref={button}
        title={title}
        type="button"
      >
        <Icon name={icon} size={13} />
      </button>
      {open && pos ? (
        <div
          className="sbe-pop"
          style={{
            left: pos.left,
            maxHeight: pos.maxHeight,
            top: pos.top,
            width,
          }}
        >
          <div className="sbe-pop-head">
            <b>{title}</b>
            <button
              aria-label="Fechar"
              onClick={() => setOpen(false)}
              type="button"
            >
              <Icon name="x" size={12} />
            </button>
          </div>
          {typeof children === "function"
            ? children(() => setOpen(false))
            : children}
        </div>
      ) : null}
    </div>
  );
}

/** Linha "Nome ........ [lápis]": o lápis abre os ajustes daquilo numa janelinha. */
export function PopRow({
  active,
  children,
  label,
  onReset,
  width,
}: {
  active?: boolean;
  children: ReactNode;
  label: string;
  /** Limpa o que foi definido (aparece só com algo definido). */
  onReset?: () => void;
  width?: number;
}) {
  return (
    <div className="sbe-cf">
      <span className="sbe-cf-l">
        {label}
        {active && onReset ? (
          <button
            aria-label={`Voltar ao padrão: ${label}`}
            className="sbe-cf-reset"
            onClick={onReset}
            title="Voltar ao padrão do modelo"
            type="button"
          >
            <Icon name="undo-2" size={11} />
          </button>
        ) : null}
      </span>
      <div className="sbe-cf-tools">
        <PopButton active={active} icon="pencil" title={label} width={width}>
          {children}
        </PopButton>
      </div>
    </div>
  );
}

/** Cores do tema (o valor gravado é a variável: muda junto quando o tema muda). */
export const SITE_COLORS: { label: string; value: string }[] = [
  { label: "Cor principal", value: "var(--sb-accent)" },
  { label: "Texto", value: "var(--sb-fg)" },
  { label: "Texto secundário", value: "var(--sb-muted)" },
  { label: "Fundo da página", value: "var(--sb-bg)" },
  { label: "Superfície (cartões)", value: "var(--sb-card)" },
];

/** Quadradinho de quem ainda não tem cor escolhida (vale a do modelo). */
const EMPTY_PAINT = "linear-gradient(135deg,#fff 46%,#d9d5cc 46% 54%,#fff 54%)";

const hex6 = (v: string | undefined) =>
  /^#[0-9a-f]{6}$/i.test(v ?? "") ? (v as string) : undefined;

/**
 * Uma cor em uma linha: o nome, o "+" colorido e o quadradinho com a cor atual. Os dois abrem o mesmo seletor (qualquer
 * cor ou degradê); embaixo dele ficam as cores do site, que mudam junto quando o tema muda.
 */
export function ColorField({
  gradient = false,
  label,
  live,
  liveRaw,
  none = false,
  onChange,
  reset = "Voltar à cor do modelo",
  resolve,
  value,
}: {
  gradient?: boolean;
  label: string;
  /** Cor que o item mostra no canvas (a do modelo), quando não há uma definida aqui. */
  live?: string;
  /** Degradê que o item mostra no canvas (pinta o quadradinho quando não há cor definida aqui). */
  liveRaw?: string;
  /** Oferece "Sem cor" (fundo transparente). */
  none?: boolean;
  /** `""` = volta à cor do modelo. */
  onChange: (value: string) => void;
  /** Nome do ↺ ao lado do título; `null` = sem ele (cor que não pode ficar vazia). */
  reset?: string | null;
  /**
   * Converte a variável do tema na cor de verdade. Sem isto as cores do site não são oferecidas (as próprias cores do
   * tema não podem apontar para si mesmas, e há campo de bloco que só aceita hex).
   */
  resolve?: (value: string) => string;
  /** Cor definida à mão (vazio = vale a do modelo). */
  value?: string;
}) {
  const shown = (value ? (resolve?.(value) ?? value) : undefined) || live;
  const picker = hex6(shown?.slice(0, 7)) ?? hex6(live) ?? "#000000";
  const token = resolve && SITE_COLORS.find(c => c.value === value);
  // Cor com transparência (ou em outro formato) pinta o quadradinho como ela é; sem cor nenhuma, um traço.
  const paint = hex6(shown)
    ? undefined
    : shown && shown !== "transparent"
      ? shown
      : EMPTY_PAINT;
  return (
    <div className="sbe-cf">
      <span className="sbe-cf-l">
        {label}
        {value && reset ? (
          <button
            aria-label={`${reset}: ${label}`}
            className="sbe-cf-reset"
            onClick={() => onChange("")}
            title={reset}
            type="button"
          >
            <Icon name="undo-2" size={11} />
          </button>
        ) : null}
        {token ? <small>{token.label}</small> : null}
      </span>
      <div className="sbe-cf-tools">
        <ColorPickerButton
          extra={
            resolve
              ? close => (
                  <div className="sbe-gc">
                    <small>Cores do site</small>
                    <div className="sbe-gc-sw">
                      {SITE_COLORS.map(c => (
                        <button
                          aria-label={c.label}
                          className={value === c.value ? "on" : ""}
                          key={c.value}
                          onClick={() => {
                            onChange(c.value);
                            close();
                          }}
                          style={{ background: resolve(c.value) }}
                          title={c.label}
                          type="button"
                        />
                      ))}
                      {none ? (
                        <button
                          aria-label="Sem cor"
                          className={
                            value === "transparent" ? "none on" : "none"
                          }
                          onClick={() => {
                            onChange("transparent");
                            close();
                          }}
                          title="Sem cor"
                          type="button"
                        />
                      ) : null}
                    </div>
                  </div>
                )
              : undefined
          }
          gradient={gradient}
          label={label}
          onPick={onChange}
          paint={paint}
          raw={
            value && value !== "transparent"
              ? value
              : value
                ? undefined
                : liveRaw
          }
          value={picker}
          variant="both"
        />
      </div>
    </div>
  );
}

/** Abas "Normal" e "Ao passar o mouse" (cores do item e do hover). */
export function StateTabs({
  onPick,
  value,
}: {
  onPick: (v: "hover" | "normal") => void;
  value: "hover" | "normal";
}) {
  return (
    <div className="sbe-seg sbe-state" role="tablist">
      {(
        [
          ["normal", "Normal"],
          ["hover", "Ao passar o mouse"],
        ] as const
      ).map(([id, label]) => (
        <button
          aria-selected={value === id}
          className={value === id ? "on" : ""}
          key={id}
          onClick={() => onPick(id)}
          role="tab"
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const SIDE_TOKEN = /^(-?\d*\.?\d+)(px|%|em|rem)?$/;

/** Valor de 1 a 4 partes (`padding`, `margin`, `border-radius`) em 4 lados e a unidade; `null` = não dá para separar. */
export function parseSides(
  value: string | number | undefined
): { sides: string[]; unit: string } | null {
  if (value === undefined || value === "")
    return { sides: ["", "", "", ""], unit: "px" };
  if (typeof value === "number") {
    const n = String(value);
    return { sides: [n, n, n, n], unit: "px" };
  }
  const parts = value.trim().split(/\s+/);
  if (parts.length < 1 || parts.length > 4) return null;
  let unit = "";
  const nums: string[] = [];
  for (const p of parts) {
    if (p === "auto") {
      nums.push("auto");
      continue;
    }
    const m = SIDE_TOKEN.exec(p);
    if (!m) return null;
    const u = m[2] ?? (Number(m[1]) === 0 ? "" : "px");
    if (u && unit && u !== unit) return null;
    if (u) unit = u;
    nums.push(String(Number(m[1])));
  }
  const [a = "", b = a, c = a, d = b] = nums;
  return { sides: [a, b, c, d], unit: unit || "px" };
}

/** Os 4 lados de volta num valor só (todos iguais em px = número, como o resto do painel grava). */
export function formatSides(
  sides: string[],
  unit: string
): string | number | undefined {
  if (sides.every(s => s.trim() === "")) return undefined;
  const parts = sides.map(s => {
    const t = s.trim();
    if (t === "auto") return "auto";
    const n = Number.parseFloat(t);
    return Number.isFinite(n) ? n : 0;
  });
  const same = parts.every(p => p === parts[0]);
  if (same && typeof parts[0] === "number" && unit === "px") return parts[0];
  const css = parts.map(p =>
    typeof p === "number" ? (p === 0 ? "0" : `${p}${unit}`) : p
  );
  return same ? (css[0] as string) : css.join(" ");
}

const SIDE_LABELS = ["Superior", "Direita", "Inferior", "Esquerda"];
const CORNER_LABELS = ["Sup. esq.", "Sup. dir.", "Inf. dir.", "Inf. esq."];

/**
 * Quatro lados (ou cantos) com o cadeado: ligado, mudar um muda os quatro. A unidade (px, %, em) vale para todos.
 * Valor que não dá para separar (ex.: `calc(…)`) aparece como texto, para editar como está.
 */
export function SidesField({
  corners = false,
  label,
  live,
  negative = false,
  onChange,
  units = ["px", "%", "em"],
  value,
}: {
  corners?: boolean;
  label: string;
  /** O que o item mostra no canvas (template), em 4 lados: aparece nos campos enquanto não há valor gravado. */
  live?: string;
  /** Aceita valor negativo (margem). */
  negative?: boolean;
  onChange: (value: string | number | undefined) => void;
  units?: string[];
  value: string | number | undefined;
}) {
  const parsed = parseSides(value);
  const unset = value === undefined || value === "";
  // Sem valor gravado, os campos mostram o que o item já tem no canvas (o do template), em cinza.
  const fromLive = unset && live ? parseSides(live) : null;
  const [draft, setDraft] = useState<string[] | null>(null);
  const sides = draft ?? fromLive?.sides ?? parsed?.sides ?? ["", "", "", ""];
  const unit = fromLive?.unit ?? parsed?.unit ?? "px";
  const equal = sides.every(s => s === sides[0]);
  const [linked, setLinked] = useState(equal);
  useEffect(() => setDraft(null), [value]);
  // O valor do canvas chega depois de montar: o cadeado acompanha (lados diferentes = separados).
  const shownKey = sides.join(" ");
  useEffect(() => {
    if (draft === null)
      setLinked(shownKey.split(" ").every((s, _i, a) => s === a[0]));
  }, [shownKey]);

  if (!parsed && value !== undefined && value !== "")
    return (
      <div className="sbe-sides">
        <div className="sbe-sides-head">
          <span>{label}</span>
        </div>
        <input
          className="sbe-mono"
          onChange={e => onChange(e.target.value || undefined)}
          type="text"
          value={String(value)}
        />
      </div>
    );

  const commit = (next: string[], nextUnit = unit) => {
    setDraft(next);
    const ok = next.every(
      s =>
        s.trim() === "" ||
        s.trim() === "auto" ||
        (Number.isFinite(Number(s)) && (negative || Number(s) >= 0))
    );
    if (ok) onChange(formatSides(next, nextUnit));
  };

  return (
    <div className="sbe-sides">
      <div className="sbe-sides-head">
        <span>{label}</span>
        <select
          aria-label={`Unidade: ${label}`}
          onChange={e => commit(sides, e.target.value)}
          value={unit}
        >
          {units.map(u => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>
      <div className="sbe-sides-row">
        {sides.map((s, i) => (
          <label key={SIDE_LABELS[i]}>
            <input
              className={draft === null && fromLive ? "live" : undefined}
              inputMode="decimal"
              onChange={e => {
                const v = e.target.value;
                commit(
                  linked ? [v, v, v, v] : sides.map((x, j) => (j === i ? v : x))
                );
              }}
              title={
                draft === null && fromLive
                  ? "Valor do modelo (o que o item mostra agora)"
                  : undefined
              }
              type="text"
              value={s}
            />
            <small>{(corners ? CORNER_LABELS : SIDE_LABELS)[i]}</small>
          </label>
        ))}
        <button
          aria-label={linked ? "Separar os lados" : "Ligar os lados"}
          aria-pressed={linked}
          className={linked ? "sbe-iconbtn on" : "sbe-iconbtn"}
          onClick={() => {
            if (!linked && sides[0] !== undefined) {
              const v = sides[0];
              commit([v, v, v, v]);
            }
            setLinked(l => !l);
          }}
          title={
            linked
              ? "Lados ligados: mudar um muda os quatro"
              : "Lados separados: cada um com o seu valor"
          }
          type="button"
        >
          <Icon name={linked ? "link" : "unlink"} size={13} />
        </button>
      </div>
    </div>
  );
}

/** Ícone da biblioteca desenhado no painel (na cor do texto). */
export function LibIcon({ name, size = 18 }: { name: string; size?: number }) {
  const svg = useMemo(() => iconSvg(name, "currentColor"), [name]);
  if (!svg) return null;
  return (
    <span
      aria-hidden="true"
      className="sbe-libicon"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG da biblioteca fixa do editor (model/icon-set.ts)
      dangerouslySetInnerHTML={{ __html: svg }}
      style={{ height: size, width: size }}
    />
  );
}

/** Biblioteca de ícones: busca pelo nome e grupos (setas, contato, loja, mídia, marcas). */
export function IconLibrary({
  onClose,
  onPick,
  value,
}: {
  onClose: () => void;
  onPick: (name: string) => void;
  value?: string;
}) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string>("");
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const list = Object.entries(ICONS).filter(
    ([name, def]) =>
      (!group || def.group === group) &&
      (!q.trim() || norm(`${def.label} ${name}`).includes(norm(q.trim())))
  );
  return (
    <Modal
      className="sbe-iconlib"
      label="Biblioteca de ícones"
      onClose={onClose}
    >
      {({ leave }) => (
        <>
          <header>
            <div>
              <h3>Biblioteca de ícones</h3>
            </div>
          </header>
          <div className="body">
            <div className="sbe-iconlib-bar">
              <label className="sbe-iconlib-search">
                <Icon name="search" size={13} />
                <input
                  // biome-ignore lint/a11y/noAutofocus: a busca é o que se usa primeiro ao abrir a biblioteca
                  autoFocus
                  onChange={e => setQ(e.target.value)}
                  placeholder="Buscar ícone"
                  type="text"
                  value={q}
                />
              </label>
              <div className="sbe-iconlib-groups">
                {["", ...ICON_GROUPS].map(g => (
                  <button
                    className={group === g ? "on" : ""}
                    key={g || "todos"}
                    onClick={() => setGroup(g)}
                    type="button"
                  >
                    {g || "Todos"}
                  </button>
                ))}
              </div>
            </div>
            <div className="sbe-iconlib-grid">
              {list.map(([name, def]) => (
                <button
                  className={value === name ? "on" : ""}
                  key={name}
                  onClick={() => {
                    onPick(name);
                    leave(() => undefined);
                  }}
                  title={def.label}
                  type="button"
                >
                  <LibIcon name={name} size={22} />
                  <small>{def.label}</small>
                </button>
              ))}
              {list.length ? null : (
                <p className="sbe-hint">Nenhum ícone com esse nome.</p>
              )}
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
