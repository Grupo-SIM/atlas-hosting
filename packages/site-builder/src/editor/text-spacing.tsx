/**
 * Espaçamento entre letras e entre linhas do texto, como no Canva: letras em milésimos de `em` (de −200 a 800; 0 é o
 * normal da fonte) e linhas como múltiplo do tamanho da letra (de 0,5 a 2,5). Gravado como `letterSpacing: "0.05em"`
 * e `lineHeight: 1.4`, que acompanham o tamanho da letra em qualquer aparelho.
 */

export const LETTER_MIN = -200;
export const LETTER_MAX = 800;
export const LINE_MIN = 0.5;
export const LINE_MAX = 2.5;

type Patch = Record<string, string | number | undefined>;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/**
 * Espaçamento entre letras gravado (ou o calculado pela tela, em px) em milésimos de `em`. `size` é o tamanho da
 * letra em px, para converter o que vier em px. Sem valor (ou `normal`): 0.
 */
export function letterUnits(
  value: string | number | undefined,
  size = 16
): number {
  if (value === undefined || value === "" || value === "normal") return 0;
  if (typeof value === "number") return Math.round((value / size) * 1000);
  const m = /^(-?\d*\.?\d+)(em|px)?$/.exec(value.trim());
  if (!m) return 0;
  const n = Number(m[1]);
  return Math.round(m[2] === "em" ? n * 1000 : (n / size) * 1000);
}

/** Milésimos de `em` → valor gravado (`"0.05em"`); fora da faixa, fica no limite. */
export const letterValue = (units: number): string =>
  `${Number((clamp(Math.round(units), LETTER_MIN, LETTER_MAX) / 1000).toFixed(3))}em`;

/**
 * Altura da linha gravada (ou a calculada pela tela) como múltiplo do tamanho da letra. `normal` vira 1,2 (o que os
 * navegadores usam); em px, divide pelo tamanho.
 */
export function lineRatio(
  value: string | number | undefined,
  size = 16
): number | undefined {
  if (value === undefined || value === "") return undefined;
  if (value === "normal") return 1.2;
  if (typeof value === "number") return Number(value.toFixed(2));
  const m = /^(\d*\.?\d+)(px|em|%)?$/.exec(value.trim());
  if (!m) return undefined;
  const n = Number(m[1]);
  const ratio = m[2] === "px" ? n / size : m[2] === "%" ? n / 100 : n;
  return Number(ratio.toFixed(2));
}

/** Múltiplo → valor gravado, com 2 casas e dentro da faixa. */
export const lineValue = (ratio: number): number =>
  Number(clamp(ratio, LINE_MIN, LINE_MAX).toFixed(2));

function SpacingRow({
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (v: number) => void;
  step: number;
  value: number;
}) {
  return (
    <div className="sbe-spacing">
      <span>{label}</span>
      <div className="sbe-line">
        <input
          aria-label={label}
          max={max}
          min={min}
          onChange={e => onChange(Number(e.target.value))}
          step={step}
          type="range"
          value={value}
        />
        <input
          aria-label={`${label} (valor)`}
          className="sbe-num"
          max={max}
          min={min}
          onChange={e => {
            if (e.target.value === "") return;
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(clamp(n, min, max));
          }}
          step={step}
          type="number"
          value={value}
        />
      </div>
    </div>
  );
}

/**
 * Os dois controles. `letters`/`lines` são o que o texto mostra agora (o gravado ou, sem ele, o da tela), para o
 * controle começar onde o texto está.
 */
export function TextSpacingControls({
  letters,
  lines,
  onStyle,
}: {
  letters: number;
  lines: number;
  onStyle: (patch: Patch, what: string) => void;
}) {
  return (
    <>
      <SpacingRow
        label="Espaçamento entre letras"
        max={LETTER_MAX}
        min={LETTER_MIN}
        onChange={v =>
          onStyle({ letterSpacing: letterValue(v) }, "Espaçamento entre letras")
        }
        step={10}
        value={letters}
      />
      <SpacingRow
        label="Espaçamento entre linhas"
        max={LINE_MAX}
        min={LINE_MIN}
        onChange={v =>
          onStyle({ lineHeight: lineValue(v) }, "Espaçamento entre linhas")
        }
        step={0.01}
        value={lines}
      />
    </>
  );
}

/** O que o texto mostra agora (estilo calculado): o ponto de partida dos controles quando o item não tem valor próprio. */
export function readLiveSpacing(el: Element): {
  letters: number;
  lines: number;
} {
  const cs = getComputedStyle(el);
  const size = Number.parseFloat(cs.fontSize) || 16;
  return {
    letters: letterUnits(cs.letterSpacing, size),
    lines: lineRatio(cs.lineHeight, size) ?? 1.2,
  };
}

/** Valores dos controles: o gravado no item, senão o que a tela mostra. */
export function spacingOf(
  style: Record<string, string | number | undefined>,
  live: { letters: number; lines: number } | undefined,
  size = 16
): { letters: number; lines: number } {
  return {
    letters:
      style.letterSpacing !== undefined
        ? letterUnits(style.letterSpacing, size)
        : (live?.letters ?? 0),
    lines: lineRatio(style.lineHeight, size) ?? live?.lines ?? 1.2,
  };
}
