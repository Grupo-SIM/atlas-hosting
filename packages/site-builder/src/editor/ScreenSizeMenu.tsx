"use client";

import { useEffect, useRef, useState } from "react";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import {
  clampWidth,
  SCREEN_PRESETS,
  SCREEN_RANGE,
  type ScreenDevice,
  screenLabel,
} from "./screen-sizes.js";

const NAMES: Record<ScreenDevice, string> = {
  desktop: "Computador",
  mobile: "Celular",
  tablet: "Tablet",
};

/**
 * Tamanho da tela do canvas: o botão mostra a largura e o zoom; o menu tem o Padrão, os modelos do aparelho e uma
 * largura personalizada. `width` é a largura atual; `value` a escolhida (`undefined` = Padrão).
 */
export function ScreenSizeMenu({
  defaultWidth,
  device,
  onChange,
  value,
  width,
  zoom,
}: {
  /** Largura do Padrão (no computador, a da janela). */
  defaultWidth: number;
  device: ScreenDevice;
  onChange: (width: number | undefined) => void;
  value: number | undefined;
  width: number;
  zoom: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { max, min } = SCREEN_RANGE[device];
  const [custom, setCustom] = useState(String(width));
  useEffect(() => {
    if (open) setCustom(String(width));
  }, [open, width]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  const pick = (w: number | undefined) => {
    onChange(w);
    setOpen(false);
  };
  const applyCustom = () => {
    const n = Number(custom);
    if (!Number.isFinite(n) || custom.trim() === "") return;
    pick(clampWidth(device, n));
  };
  const label = screenLabel(
    device,
    value === undefined ? {} : { [device]: value }
  );
  const presets = SCREEN_PRESETS[device];
  const isPreset = value !== undefined && presets.some(p => p.width === value);

  return (
    <div className="sbe-screen" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbe-screen-btn on" : "sbe-screen-btn"}
        onClick={() => setOpen(o => !o)}
        title={`Tamanho da tela do ${NAMES[device].toLowerCase()}: ${label}`}
        type="button"
      >
        <span>{label}</span>
        <span className="sbe-muted">
          {width}px · {Math.round(zoom * 100)}%
        </span>
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbe-screen-pop" role="menu">
          <b>{NAMES[device]}</b>
          <button
            aria-checked={value === undefined}
            className={value === undefined ? "on" : ""}
            onClick={() => pick(undefined)}
            role="menuitemradio"
            type="button"
          >
            <span>
              Padrão
              {device === "desktop" ? (
                <small>largura desta janela</small>
              ) : null}
            </span>
            <em>{defaultWidth}px</em>
          </button>
          {presets.map(p => (
            <button
              aria-checked={value === p.width}
              className={value === p.width ? "on" : ""}
              key={p.label}
              onClick={() => pick(p.width)}
              role="menuitemradio"
              type="button"
            >
              <span>{p.label}</span>
              <em>{p.width}px</em>
            </button>
          ))}
          <b>Personalizado</b>
          {/* Sem a validação do navegador: fora da faixa, a largura vai para o limite (`clampWidth`). */}
          <form
            className={
              value !== undefined && !isPreset
                ? "sbe-screen-custom on"
                : "sbe-screen-custom"
            }
            noValidate
            onSubmit={e => {
              e.preventDefault();
              applyCustom();
            }}
          >
            <input
              aria-label="Largura personalizada (px)"
              max={max}
              min={min}
              onChange={e => setCustom(e.target.value)}
              type="number"
              value={custom}
            />
            <span>px</span>
            <button type="submit">Aplicar</button>
          </form>
          <Tip
            items={[
              `${NAMES[device]}: de ${min} a ${max} px de largura, a mesma faixa do site no ar e do "Só neste aparelho".`,
              "A escolha fica guardada neste navegador, para cada aparelho.",
            ]}
          />
        </div>
      ) : null}
    </div>
  );
}
