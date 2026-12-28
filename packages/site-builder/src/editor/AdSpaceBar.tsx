import { adSpaceProps } from "../blocks/ad-space.js";
import type { Block } from "../model/index.js";
import { Icon } from "./icons.js";

/** Barra do espaço de anúncio selecionado (só o admin master): um ou dois quadrados, crescer, repetir no texto. */
export function AdSpaceBar({
  block,
  onChange,
}: {
  block: Block;
  onChange: (props: Record<string, unknown>) => void;
}) {
  const p = adSpaceProps(block);
  const toggle = (key: "auto" | "grow", label: string, title: string) => (
    <button
      aria-pressed={p[key] === "yes"}
      className={p[key] === "yes" ? "sbe-only on" : "sbe-only"}
      onClick={() => onChange({ [key]: p[key] === "yes" ? "no" : "yes" })}
      title={title}
      type="button"
    >
      <Icon name={key === "grow" ? "arrow-down" : "sparkles"} size={13} />
      {label}
    </button>
  );
  if (p.kind === "squares")
    return (
      <>
        <div className="sbe-seg">
          {(
            [
              ["1", "Um quadrado"],
              ["2", "Dois quadrados juntos (podem virar o retângulo)"],
            ] as const
          ).map(([value, title]) => (
            <button
              aria-pressed={p.count === value}
              className={p.count === value ? "on" : ""}
              key={value}
              onClick={() => onChange({ count: value })}
              title={title}
              type="button"
            >
              {value}
            </button>
          ))}
        </div>
        {toggle(
          "grow",
          "Crescer",
          "Entram mais quadrados embaixo, quantos couberem até o fim deste bloco"
        )}
      </>
    );
  if (p.kind !== "text") return null;
  const number = (key: "every" | "max", before: string, after: string) => (
    <label className="sbe-adnum">
      {before}
      <input
        max={key === "every" ? 20 : 10}
        min={1}
        onChange={e => {
          const n = Math.round(Number(e.target.value));
          if (n >= 1 && n <= (key === "every" ? 20 : 10))
            onChange({ [key]: n });
        }}
        type="number"
        value={p[key]}
      />
      {after}
    </label>
  );
  return (
    <>
      {toggle("auto", "Automático", "Repetir o anúncio pelo texto deste bloco")}
      {p.auto === "yes" ? (
        <>
          {number("every", "a cada", "parágrafos")}
          {number("max", "até", "anúncios")}
        </>
      ) : null}
    </>
  );
}
