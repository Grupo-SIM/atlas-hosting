import { type ReactNode, useState } from "react";
import { Icon, type IconName } from "./icons.js";

/**
 * Campo compacto do painel da direita: o nome curto ou ícone dentro da caixa, o valor e, se houver, a régua embaixo e o
 * × que limpa (volta ao automático). Enquanto a pessoa digita, mostra o que ela escreveu, mesmo que o valor ainda não
 * valha (ex.: o "1" de "150%"); quem recebe o texto decide o que gravar.
 */
export function PropField({
  children,
  icon,
  label,
  onReset,
  onText,
  placeholder,
  prefix,
  range,
  resetTitle = "Automático",
  suffix,
  value,
}: {
  children?: ReactNode;
  icon?: IconName;
  /** Nome completo (dica do mouse e leitor de tela). */
  label: string;
  /** Limpa o valor; sem isso, o × não aparece. */
  onReset?: () => void;
  onText: (raw: string) => void;
  placeholder?: string;
  prefix?: string;
  range?: {
    max: number;
    min: number;
    onChange: (v: number) => void;
    step?: number;
    value: number;
  };
  resetTitle?: string;
  suffix?: string;
  value: string | number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="sbe-prop">
      <label className="sbe-propbox" title={label}>
        {icon ? <Icon name={icon} size={14} /> : <span>{prefix}</span>}
        <input
          aria-label={label}
          onBlur={() => setDraft(null)}
          onChange={e => {
            setDraft(e.target.value);
            onText(e.target.value);
          }}
          onKeyDown={e => {
            // Setas do teclado mudam o número de passo em passo, como num campo de número.
            const dir = { ArrowDown: -1, ArrowUp: 1 }[e.key];
            if (!(range && dir)) return;
            e.preventDefault();
            setDraft(null);
            const next = range.value + dir * (range.step ?? 1);
            range.onChange(
              Number(Math.min(range.max, Math.max(range.min, next)).toFixed(2))
            );
          }}
          placeholder={placeholder}
          type="text"
          value={draft ?? value}
        />
        {suffix ? <span>{suffix}</span> : null}
        {onReset ? (
          <button
            aria-label={`${label}: ${resetTitle}`}
            onClick={() => {
              setDraft(null);
              onReset();
            }}
            title={resetTitle}
            type="button"
          >
            <Icon name="x" size={11} />
          </button>
        ) : null}
      </label>
      {range ? (
        <input
          aria-label={`${label} (régua)`}
          max={range.max}
          min={range.min}
          onChange={e => range.onChange(Number(e.target.value))}
          step={range.step}
          type="range"
          value={range.value}
        />
      ) : null}
      {children}
    </div>
  );
}

/** Texto digitado → número (aceita vírgula); `undefined` se vazio ou incompleto ("-", "1,"). */
export function typedNumber(raw: string): number | undefined {
  const v = raw.trim().replace(",", ".");
  return /^-?\d*\.?\d+$/.test(v) ? Number(v) : undefined;
}
