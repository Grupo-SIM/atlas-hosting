"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SECTION_LAYOUTS, type SectionLayout } from "../blocks/section.js";
import { Icon } from "./icons.js";

interface Props {
  /** Centro do "+" clicado (px de tela): o menu abre embaixo dele, ou em cima se não couber. */
  at: { x: number; y: number };
  /** Abre a aba Elementos com o lugar já escolhido. */
  onBrowse: () => void;
  onClose: () => void;
  onPick: (layout: SectionLayout) => void;
}

/** Menu do "+": as divisões prontas da seção nova (como a estrutura do Elementor) e o atalho dos elementos prontos. */
export function SectionMenu({ at, onBrowse, onClose, onPick }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const below = at.y + 22;
    setPos({
      left: Math.max(8, Math.min(at.x - w / 2, window.innerWidth - w - 8)),
      top:
        below + h <= window.innerHeight - 8
          ? below
          : Math.max(8, at.y - 22 - h),
    });
    el.querySelector("button")?.focus({ preventScroll: true });
  }, [at.x, at.y]);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      closeRef.current();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key, true);
    };
  }, []);

  return (
    <div
      aria-label="Nova seção"
      className="sbe-secmenu"
      ref={ref}
      role="dialog"
      style={pos ?? { left: 0, top: 0, visibility: "hidden" }}
    >
      <h4 className="sbe-h">Nova seção</h4>
      <div className="grid">
        {SECTION_LAYOUTS.map(l => (
          <button
            aria-label={l.label}
            key={l.value}
            onClick={() => onPick(l.value)}
            title={l.label}
            type="button"
          >
            <span className="cols">
              {l.tracks.map((n, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: colunas do desenho, sem identidade própria
                <i key={i} style={{ flex: n }} />
              ))}
            </span>
            {l.label}
          </button>
        ))}
      </div>
      <button className="browse" onClick={onBrowse} type="button">
        <Icon name="layout-template" size={15} />
        Elementos prontos
      </button>
    </div>
  );
}
