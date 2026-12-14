"use client";

import { isGradient } from "../model/style.js";
import { ColorPickerButton } from "./ColorPicker.js";
import {
  ANIMATIONS,
  formatShadow,
  parseShadow,
  presetOf,
  SHADOW_PRESETS,
  type Shadow,
} from "./effects.js";

type Style = Record<string, string | number | undefined>;
type OnStyle = (
  patch: Record<string, string | number | undefined>,
  what: string
) => void;

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number.parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

const Range = ({
  label,
  max,
  min = 0,
  onChange,
  suffix = "",
  value,
}: {
  label: string;
  max: number;
  min?: number;
  onChange: (v: number) => void;
  suffix?: string;
  value: number;
}) => (
  <label className="sbe-line">
    <span>{label}</span>
    <input
      max={max}
      min={min}
      onChange={e => onChange(Number(e.target.value))}
      type="range"
      value={value}
    />
    <span className="sbfx-val">
      {value}
      {suffix}
    </span>
  </label>
);

const BORDER_STYLES = [
  { label: "Sólida", value: "solid" },
  { label: "Tracejada", value: "dashed" },
  { label: "Pontilhada", value: "dotted" },
];

/**
 * Cor da borda escolhida. Borda em degradê num item sem fundo próprio escolhido, mas que mostra uma cor de fundo
 * (`liveBg`, a do template — ex.: um botão): o fundo vai junto, para a borda em degradê manter os cantos arredondados
 * (o renderer pinta borda e fundo em camadas; sem fundo, a borda em degradê fica com os cantos retos).
 */
export function borderColorPatch(
  color: string,
  style: Style,
  liveBg?: string
): Record<string, string | number | undefined> {
  return {
    borderColor: color,
    ...(isGradient(color) && !style.background && liveBg
      ? { background: liveBg }
      : {}),
  };
}

/** Borda (espessura, estilo e cor) e cantos arredondados do elemento. */
export function BorderControls({
  liveBg,
  onStyle,
  style,
}: {
  /** Fundo que o item mostra no canvas (só o dele mesmo): ver `borderColorPatch`. */
  liveBg?: string;
  onStyle: OnStyle;
  style: Style;
}) {
  const width = num(style.borderWidth);
  const radius = String(style.borderRadius ?? "").endsWith("%")
    ? 50
    : num(style.borderRadius);
  const color =
    typeof style.borderColor === "string" &&
    /^#[0-9a-f]{6}$/i.test(style.borderColor)
      ? style.borderColor
      : undefined;
  return (
    <div className="sbfx">
      <b>Borda</b>
      <Range
        label="Espessura"
        max={24}
        onChange={w =>
          onStyle(
            w
              ? {
                  borderColor: style.borderColor ?? "#1d1c1a",
                  borderStyle: style.borderStyle ?? "solid",
                  borderWidth: w,
                }
              : { borderWidth: undefined },
            "Borda"
          )
        }
        suffix="px"
        value={width}
      />
      {width > 0 ? (
        <div className="sbfx-row">
          <div className="sbfx-seg">
            {BORDER_STYLES.map(o => (
              <button
                className={
                  (style.borderStyle ?? "solid") === o.value ? "on" : ""
                }
                key={o.value}
                onClick={() =>
                  onStyle({ borderStyle: o.value }, "Estilo da borda")
                }
                type="button"
              >
                {o.label}
              </button>
            ))}
          </div>
          <ColorPickerButton
            gradient
            onPick={c =>
              onStyle(borderColorPatch(c, style, liveBg), "Cor da borda")
            }
            raw={
              typeof style.borderColor === "string"
                ? style.borderColor
                : undefined
            }
            value={color}
          />
        </div>
      ) : null}
      <b>Cantos</b>
      <Range
        label="Arredondar"
        max={64}
        onChange={r =>
          onStyle({ borderRadius: r || undefined }, "Arredondamento")
        }
        suffix="px"
        value={Math.min(64, radius)}
      />
      <div className="sbfx-row">
        <button
          className="sbfx-btn"
          onClick={() => onStyle({ borderRadius: undefined }, "Cantos retos")}
          type="button"
        >
          Retos
        </button>
        <button
          className="sbfx-btn"
          onClick={() => onStyle({ borderRadius: "50%" }, "Círculo")}
          type="button"
        >
          Círculo
        </button>
      </div>
    </div>
  );
}

/** Animação contínua do elemento (flutuar, pulsar, girar…). */
export function AnimationControl({
  onStyle,
  style,
}: {
  onStyle: OnStyle;
  style: Style;
}) {
  return (
    <div className="sbfx">
      <b>Animação contínua</b>
      <select
        onChange={e =>
          onStyle({ animation: e.target.value || undefined }, "Animação")
        }
        value={String(style.animation ?? "")}
      >
        {ANIMATIONS.map(a => (
          <option key={a.value} value={a.value}>
            {a.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Sombra: predefinições e ajuste fino de desfoque, distância, intensidade e cor. `text` = sombra de letra. */
export function ShadowControls({
  onStyle,
  style,
  text = false,
}: {
  onStyle: OnStyle;
  style: Style;
  text?: boolean;
}) {
  const key = text ? "textShadow" : "boxShadow";
  const css = style[key];
  const current = presetOf(css, text);
  const shadow = parseShadow(css);
  const set = (s: Shadow | undefined) =>
    onStyle({ [key]: s ? formatShadow(s, text) : undefined }, "Sombra");
  const patch = (p: Partial<Shadow>) => {
    if (shadow) set({ ...shadow, ...p });
  };
  return (
    <div className="sbfx">
      <b>{text ? "Sombra da letra" : "Sombra"}</b>
      <div className="sbfx-seg">
        {SHADOW_PRESETS.map(p => (
          <button
            className={current === p.id ? "on" : ""}
            key={p.id}
            onClick={() => set(p.shadow)}
            type="button"
          >
            {p.label}
          </button>
        ))}
      </div>
      {shadow ? (
        <>
          <Range
            label="Desfoque"
            max={80}
            onChange={blur => patch({ blur })}
            suffix="px"
            value={shadow.blur}
          />
          <Range
            label="Para baixo"
            max={50}
            min={-50}
            onChange={y => patch({ y })}
            suffix="px"
            value={shadow.y}
          />
          <Range
            label="Para o lado"
            max={50}
            min={-50}
            onChange={x => patch({ x })}
            suffix="px"
            value={shadow.x}
          />
          <Range
            label="Intensidade"
            max={100}
            onChange={a => patch({ alpha: a / 100 })}
            suffix="%"
            value={Math.round(shadow.alpha * 100)}
          />
          <div className="sbe-line">
            <span>Cor da sombra</span>
            <ColorPickerButton
              onPick={color => patch({ color })}
              value={shadow.color}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Px do `blur(Npx)` gravado (0 = sem desfoque). */
const blurOf = (v: unknown) =>
  Number.parseFloat(
    /blur\(\s*([\d.]+)px\s*\)/.exec(String(v ?? ""))?.[1] ?? "0"
  ) || 0;

/**
 * Opacidade, desfoque do próprio item e vidro fosco (desfoque do que está atrás). Vale para texto, imagem, botão,
 * caixa ou o bloco inteiro: cada um grava só no item selecionado.
 */
export function VisibilityControls({
  onStyle,
  style,
}: {
  onStyle: OnStyle;
  style: Style;
}) {
  const opacity = Math.round(
    (style.opacity === undefined || style.opacity === ""
      ? 1
      : num(style.opacity)) * 100
  );
  return (
    <div className="sbfx">
      <b>Opacidade e desfoque</b>
      <Range
        label="Opacidade"
        max={100}
        onChange={v =>
          onStyle({ opacity: v >= 100 ? undefined : v / 100 }, "Opacidade")
        }
        suffix="%"
        value={opacity}
      />
      <Range
        label="Desfoque"
        max={20}
        onChange={v =>
          onStyle({ filter: v > 0 ? `blur(${v}px)` : undefined }, "Desfoque")
        }
        suffix="px"
        value={blurOf(style.filter)}
      />
      <Range
        label="Vidro fosco"
        max={30}
        onChange={v =>
          onStyle(
            { backdropFilter: v > 0 ? `blur(${v}px)` : undefined },
            "Vidro fosco"
          )
        }
        suffix="px"
        value={blurOf(style.backdropFilter)}
      />
    </div>
  );
}
