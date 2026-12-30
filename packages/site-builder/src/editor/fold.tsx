"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { LINK_ICONS, NO_ICON } from "../blocks/link-icons.js";
import type { FieldDef } from "../blocks/types.js";
import { Icon } from "./icons.js";

/**
 * Linha que abre e fecha: mostra o nome do campo e, recolhida, um resumo do valor. Começa sempre fechada. `focus`: ao
 * abrir, o cursor já vai para o campo de texto.
 */
export function Fold({
  children,
  focus,
  label,
  preview,
}: {
  children: ReactNode;
  focus?: boolean;
  label: string;
  preview?: string;
}) {
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // No toque, focar sozinho abriria o teclado por cima do painel.
    if (!(open && focus) || window.matchMedia("(pointer: coarse)").matches)
      return;
    const input = body.current?.querySelector<
      HTMLInputElement | HTMLTextAreaElement
    >("input[type=text], textarea");
    if (!input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, [open, focus]);
  return (
    <div className={open ? "sbe-fold open" : "sbe-fold"}>
      <button
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        type="button"
      >
        <b>{label}</b>
        {open ? null : <span>{preview}</span>}
        <Icon name={open ? "chevron-down" : "chevron-right"} size={13} />
      </button>
      {open ? (
        <div className="sbe-fold-body" ref={body}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** Nome do arquivo de uma imagem ou vídeo, para o resumo da linha fechada. */
export function fileName(url: string | null | undefined): string {
  if (!url) return "sem imagem";
  if (url.startsWith("data:")) return "imagem";
  return url.split(/[?#]/)[0]?.split("/").filter(Boolean).pop() ?? url;
}

/** Resumo do valor de um campo, mostrado na linha fechada. */
export function fieldPreview(field: FieldDef, value: unknown): string {
  if (field.kind === "list") {
    const n = Array.isArray(value) ? value.length : 0;
    return n === 0 ? "vazio" : n === 1 ? "1 item" : `${n} itens`;
  }
  if (field.kind === "checklist") {
    const known = new Set(field.options?.map(o => o.value));
    const picked = Array.isArray(value)
      ? value.filter(v => known.has(String(v)))
      : [];
    if (picked.length === 0) return field.allLabel ?? "Todas";
    return picked.length === 1 ? "1 escolhida" : `${picked.length} escolhidas`;
  }
  if (field.kind === "youtubeChannel") {
    const channel = (value ?? {}) as { input?: string; name?: string };
    return channel.name || channel.input || "";
  }
  const str = value == null ? "" : String(value);
  if (field.kind === "image" || field.kind === "media") return fileName(str);
  if (field.kind === "select")
    return (
      field.options?.find(o => o.value === str)?.label ??
      field.customLabel ??
      str
    );
  if (field.kind === "icon")
    return str === NO_ICON
      ? "Sem ícone"
      : (LINK_ICONS.find(i => i.id === str)?.label ?? "Automático");
  return str.replace(/\s+/g, " ").trim().slice(0, 80);
}

const TYPED = new Set<FieldDef["kind"]>(["number", "text", "textarea", "url"]);

/**
 * Campo do painel dentro de uma linha recolhida. Liga/desliga, cor (nome e quadradinho) e botão que abre modal já são
 * uma linha só: ficam como são.
 */
export function FieldFold({
  children,
  field,
  value,
}: {
  children: ReactNode;
  field: FieldDef;
  value: unknown;
}) {
  if (["color", "modal", "switch"].includes(field.kind)) return children;
  return (
    <Fold
      focus={TYPED.has(field.kind)}
      label={field.label}
      preview={fieldPreview(field, value)}
    >
      {children}
    </Fold>
  );
}
