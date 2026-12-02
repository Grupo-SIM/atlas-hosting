"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { linkProblem, normalizeLink } from "./link-rules.js";
import { type LinkTarget, menuPath } from "./menu-places.js";

/** Páginas e categorias do site aberto, para o seletor de links (o editor fornece; fora dele, só texto livre). */
export const LinkTargetsContext = createContext<LinkTarget[]>([]);

/** O destino da lista que corresponde ao endereço (`/sobre`, `/sobre/`, `/sobre/?x` = a mesma página). */
export const matchTarget = (targets: LinkTarget[], href: string) => {
  if (!href.trim()) return undefined;
  const path = menuPath(href);
  return targets.find(t => menuPath(t.href) === path);
};

/**
 * Todo link do editor: um switch decide de onde ele vem.
 * - **Ligado (azul):** "Página ou categoria do site" — escolhe numa lista as páginas e categorias do template (o
 *   endereço é montado pelo sistema e acompanha a página).
 * - **Desligado (cinza):** link livre — qualquer endereço (outro site, WhatsApp, e-mail…), digitado.
 *
 * Começa ligado quando o endereço já é de uma página ou categoria do site. Ligar não apaga o link atual: ele fica até
 * uma página ser escolhida. `extraOptions` acrescenta opções à lista (ex.: "+ Criar a categoria" no Menu) e
 * `onExtra` recebe a escolhida; `autoTarget` sugere o destino ao ligar o switch (ex.: a página com o nome do item).
 */
export function LinkInput({
  autoFocus,
  autoTarget,
  extraOptions,
  onChange,
  onEnter,
  onExtra,
  placeholder = "https://outro-site.com.br",
  value,
}: {
  autoFocus?: boolean;
  autoTarget?: () => string | undefined;
  extraOptions?: { label: string; value: string }[];
  onChange: (href: string) => void;
  /** Enter no campo de texto (ex.: aplicar o link na barra). */
  onEnter?: () => void;
  onExtra?: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  const targets = useContext(LinkTargetsContext);
  const current = matchTarget(targets, value);
  const [internal, setInternal] = useState(() => Boolean(current));
  const problem = internal ? undefined : (linkProblem(value) ?? undefined);

  // Sem páginas para escolher (fora do editor): só o campo de texto.
  if (targets.length === 0)
    return (
      <TextLink
        autoFocus={autoFocus}
        onChange={onChange}
        onEnter={onEnter}
        placeholder={placeholder}
        problem={problem}
        value={value}
      />
    );

  return (
    <div className="sbe-linkinput">
      <div className="sbe-line sbe-linkinput-switch">
        <span>Página ou categoria do site</span>
        <button
          aria-checked={internal}
          aria-label="Página ou categoria do site"
          className={internal ? "sbe-toggle on" : "sbe-toggle"}
          onClick={() => {
            const next = !internal;
            setInternal(next);
            if (next && !current) {
              const auto = autoTarget?.();
              if (auto) onChange(auto);
            }
          }}
          role="switch"
          title={
            internal
              ? "Ligado: o link é uma página ou categoria deste site. Desligue para colar um link externo."
              : "Desligado: link externo (outro site, WhatsApp…). Ligue para escolher uma página ou categoria do site."
          }
          type="button"
        >
          <span />
        </button>
      </div>
      {internal ? (
        <select
          onChange={e => {
            const v = e.target.value;
            if (extraOptions?.some(o => o.value === v)) onExtra?.(v);
            else onChange(v);
          }}
          value={current ? current.href : value.trim() ? "__atual__" : ""}
        >
          {current ? null : (
            <option disabled value="">
              Escolha a página ou categoria…
            </option>
          )}
          {!current && value.trim() ? (
            <option disabled value="__atual__">
              Link atual: {value}
            </option>
          ) : null}
          {(["Páginas", "Categorias"] as const).map(group =>
            targets.some(t => t.group === group) ? (
              <optgroup key={group} label={group}>
                {targets
                  .filter(t => t.group === group)
                  .map(t => (
                    <option key={t.href} value={t.href}>
                      {t.label || t.href}
                    </option>
                  ))}
              </optgroup>
            ) : null
          )}
          {extraOptions?.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <TextLink
          autoFocus={autoFocus}
          onChange={onChange}
          onEnter={onEnter}
          placeholder={placeholder}
          problem={problem}
          value={value}
        />
      )}
    </div>
  );
}

function TextLink({
  autoFocus,
  onChange,
  onEnter,
  placeholder,
  problem,
  value,
}: {
  autoFocus?: boolean;
  onChange: (href: string) => void;
  onEnter?: () => void;
  placeholder: string;
  problem?: string;
  value: string;
}): ReactNode {
  return (
    <>
      <input
        aria-invalid={Boolean(problem)}
        // biome-ignore lint/a11y/noAutofocus: o campo abre porque a pessoa pediu para editar o link
        autoFocus={autoFocus}
        onBlur={() => {
          const fixed = normalizeLink(value);
          if (fixed !== value) onChange(fixed);
        }}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        placeholder={placeholder}
        type="text"
        value={value}
      />
      {problem ? <small className="sbe-fielderr">{problem}</small> : null}
    </>
  );
}
