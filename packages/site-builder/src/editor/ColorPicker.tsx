"use client";

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type Hsv, hexToHsv, hsvToHex, normalizeHex } from "./color-math.js";
import {
  colorAt,
  DEFAULT_GRADIENT,
  GRADIENT_PRESETS,
  type Gradient,
  type GradientStop,
  gradientCss,
  parseGradient,
  reverseGradient,
  stopColor,
} from "./gradient.js";
import { Icon } from "./icons.js";

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

/** Chama `fn` no máximo uma vez por quadro: arrastar no seletor não refaz o site mais vezes do que a tela mostra. */
function useFrameThrottle<T>(fn: (value: T) => void) {
  const latest = useRef(fn);
  latest.current = fn;
  const pending = useRef<{ value: T } | null>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (value: T, flush = false) => {
    pending.current = { value };
    if (flush) {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      latest.current(value);
      pending.current = null;
      return;
    }
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      if (pending.current) latest.current(pending.current.value);
      pending.current = null;
    });
  };
}

/** Arrasta dentro de uma área: devolve a posição (0–1) a cada movimento. */
function useDrag(onMove: (x: number, y: number) => void) {
  const at = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove(
      Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))),
      Math.min(1, Math.max(0, (e.clientY - r.top) / (r.height || 1)))
    );
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      at(e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e);
    },
  };
}

/** Cor completa em outro formato (hex com transparência ou `rgb()`/`hsl()`); palavra solta não vale. */
const isCssColor = (v: string) =>
  /^(#[0-9a-f]{8}|(rgb|hsl)a?\([^)]*\))$/i.test(v.trim()) &&
  CSS.supports("color", v.trim());

/**
 * Seletor de cor como o do Canva: um quadrado em degradê onde se escolhe a cor e a intensidade (saturação e brilho),
 * a barra de matiz, o código da cor e o conta-gotas (onde o navegador tem).
 */
export function ColorPicker({
  onChange,
  value,
}: {
  onChange: (hex: string) => void;
  value: string;
}) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [text, setText] = useState(normalizeHex(value) ?? value);
  const emit = useFrameThrottle<string>(onChange);

  // Mudança que veio de fora (outro seletor, "voltar ao padrão"): acompanha, sem perder o matiz em cinza e preto.
  useEffect(() => {
    const next = normalizeHex(value);
    if (!next || next === hsvToHex(hsv)) return;
    const parsed = hexToHsv(next);
    setHsv(h => ({
      h: parsed.s === 0 || parsed.v === 0 ? h.h : parsed.h,
      s: parsed.s,
      v: parsed.v,
    }));
    setText(next);
  }, [value]);

  const apply = (next: Hsv, flush = false) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setText(hex);
    emit(hex, flush);
  };

  const box = useDrag((x, y) => apply({ ...hsv, s: x, v: 1 - y }));
  const hue = useDrag(x => apply({ ...hsv, h: x * 360 }));
  const hex = hsvToHex(hsv);
  const dropper = (globalThis as unknown as { EyeDropper?: EyeDropperCtor })
    .EyeDropper;

  return (
    <div className="sbp">
      <div
        className="sbp-box"
        // Só a cor de fundo: o atalho `background` zeraria os dois degradês do CSS (branco → pastel/claro e preto →
        // escuro), e o quadrado ficava liso, sem dar para escolher a intensidade.
        style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
        title="Cor e intensidade"
        {...box}
      >
        <i
          className="sbp-dot"
          style={
            {
              background: hex,
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
            } as CSSProperties
          }
        />
      </div>
      <div className="sbp-hue" title="Matiz" {...hue}>
        <i
          className="sbp-dot"
          style={{
            background: `hsl(${hsv.h} 100% 50%)`,
            left: `${(hsv.h / 360) * 100}%`,
          }}
        />
      </div>
      <div className="sbp-row">
        <label className="sbp-hex">
          <i style={{ background: hex }} />
          <input
            aria-label="Código da cor"
            onChange={e => {
              setText(e.target.value);
              const n = normalizeHex(e.target.value);
              if (n) apply(hexToHsv(n), true);
              // Cor com transparência (`#00000080`, `rgba(…)`): vai como foi digitada.
              else if (isCssColor(e.target.value))
                onChange(e.target.value.trim());
            }}
            spellCheck={false}
            type="text"
            value={text}
          />
        </label>
        {dropper ? (
          <button
            aria-label="Conta-gotas: pegar uma cor da tela"
            className="sbp-eye"
            onClick={() => {
              new dropper()
                .open()
                .then(r => {
                  const n = normalizeHex(r.sRGBHex);
                  if (n) apply(hexToHsv(n), true);
                })
                .catch(() => {});
            }}
            title="Conta-gotas: pegar uma cor da tela"
            type="button"
          >
            <Icon name="pipette" size={15} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Botão que abre o seletor: o quadradinho com a cor atual (`square`) ou o círculo de arco-íris "Adicionar nova cor"
 * (`add`). `both` = os dois lado a lado, abrindo a mesma janela (a linha de cor do painel). A janela abre ao lado do botão e fecha ao clicar fora.
 */
export function ColorPickerButton({
  extra,
  gradient = false,
  label,
  onPick,
  paint,
  raw,
  value,
  variant = "square",
}: {
  /** Fica embaixo do seletor (as cores do site); recebe `close`. */
  extra?: (close: () => void) => ReactNode;
  /** Mostra as abas "Cor sólida" e "Gradiente" (fundo, texto e borda; não em sombra nem nas cores do tema). */
  gradient?: boolean;
  /** Recebe a cor (hex) ou, na aba Gradiente, o `linear-gradient(…)`. */
  onPick: (value: string) => void;
  /** Nome da cor, para leitores de tela. */
  label?: string;
  /** Como pintar o quadradinho quando a cor não é um hex simples (transparência, sem cor). */
  paint?: string;
  /** Valor guardado como está (pode ser um degradê): abre na aba certa e pinta o botão com ele. */
  raw?: string;
  /** Cor atual (hex); sem valor o seletor começa em branco. */
  value?: string;
  variant?: "add" | "both" | "square";
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const current = normalizeHex(value ?? "") ?? "#ffffff";

  // Encostada no botão (embaixo; sem espaço, em cima). Mede a própria janela: a aba Gradiente é bem mais alta que a da
  // cor sólida, e a posição acompanha a troca.
  useLayoutEffect(() => {
    const box = pop.current;
    if (!(open && button.current && box)) return;
    const place = () => {
      const r = button.current?.getBoundingClientRect();
      if (!r) return;
      const { offsetHeight: h, offsetWidth: w } = box;
      const below = r.bottom + 6;
      setPos({
        left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)),
        top:
          below + h <= window.innerHeight - 8
            ? below
            : r.top - h - 6 >= 8
              ? r.top - h - 6
              : Math.max(8, window.innerHeight - h - 8),
      });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: globalThis.PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", down);
    return () => window.removeEventListener("pointerdown", down);
  }, [open]);

  return (
    <div className="sbp-wrap" ref={root}>
      {variant === "square" ? null : (
        <button
          aria-expanded={open}
          aria-label={label ? `Escolher outra cor: ${label}` : undefined}
          className="sbp-add"
          onClick={() => setOpen(o => !o)}
          ref={button}
          title={
            variant === "add" ? "Adicionar nova cor" : "Escolher outra cor"
          }
          type="button"
        >
          <Icon name="plus" size={13} />
        </button>
      )}
      {variant === "add" ? null : (
        <button
          aria-expanded={open}
          aria-label={label ? `Cor atual: ${label}` : undefined}
          className="sbp-square"
          onClick={() => setOpen(o => !o)}
          ref={variant === "square" ? button : undefined}
          style={{
            background: raw && parseGradient(raw) ? raw : (paint ?? current),
          }}
          title="Escolher a cor no seletor"
          type="button"
        />
      )}
      {open ? (
        <div
          className={gradient ? "sbp-pop sbp-pop-grad" : "sbp-pop"}
          ref={pop}
          style={{ left: pos?.left ?? 0, top: pos?.top ?? 0 }}
        >
          {gradient ? (
            <PickerTabs onPick={onPick} raw={raw} value={current} />
          ) : (
            <ColorPicker onChange={onPick} value={current} />
          )}
          {extra?.(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Abas "Cor sólida" e "Gradiente" (como no Canva). Trocar para o Gradiente já aplica o degradê; voltar para a sólida
 * aplica a cor do quadrado.
 */
function PickerTabs({
  onPick,
  raw,
  value,
}: {
  onPick: (value: string) => void;
  raw?: string;
  value: string;
}) {
  const initial = parseGradient(raw ?? "");
  const [tab, setTab] = useState<"gradient" | "solid">(
    initial ? "gradient" : "solid"
  );
  const [g, setG] = useState<Gradient>(
    () =>
      initial ?? {
        ...DEFAULT_GRADIENT,
        stops: [
          { alpha: 1, color: value, pos: 0 },
          ...DEFAULT_GRADIENT.stops.slice(1),
        ],
      }
  );
  return (
    <div className="sbp sbp-tabbed">
      <div className="sbp-tabs" role="tablist">
        {(
          [
            ["solid", "Cor sólida"],
            ["gradient", "Gradiente"],
          ] as const
        ).map(([id, label]) => (
          <button
            aria-selected={tab === id}
            className={tab === id ? "on" : ""}
            key={id}
            onClick={() => {
              setTab(id);
              if (id === "gradient") onPick(gradientCss(g));
              else onPick(value);
            }}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "solid" ? (
        <ColorPicker onChange={onPick} value={value} />
      ) : (
        <GradientEditor
          onChange={next => {
            setG(next);
            onPick(gradientCss(next));
          }}
          value={g}
        />
      )}
    </div>
  );
}

/** Direções rápidas do degradê linear (o ângulo exato fica no controle deslizante). */
const DIRECTIONS: { angle: number; label: string; arrow: string }[] = [
  { angle: 315, arrow: "↖", label: "Para cima e à esquerda" },
  { angle: 0, arrow: "↑", label: "Para cima" },
  { angle: 45, arrow: "↗", label: "Para cima e à direita" },
  { angle: 270, arrow: "←", label: "Para a esquerda" },
  { angle: 90, arrow: "→", label: "Para a direita" },
  { angle: 225, arrow: "↙", label: "Para baixo e à esquerda" },
  { angle: 180, arrow: "↓", label: "Para baixo" },
  { angle: 135, arrow: "↘", label: "Para baixo e à direita" },
];

/** Centros do degradê radial (grade 3×3). */
const CENTERS = [0, 50, 100].flatMap(y => [0, 50, 100].map(x => ({ x, y })));

/**
 * Editor do degradê, totalmente customizável: prontos, tipo (linear ou radial), a barra com as cores (clique na
 * barra = nova cor ali; arraste as alças para mudar a posição; duas vezes numa alça = tira a cor), a cor e a
 * opacidade da cor escolhida, ângulo/direção ou forma/centro, inverter e o código CSS (colar um degradê também vale).
 */
function GradientEditor({
  onChange,
  value,
}: {
  onChange: (g: Gradient) => void;
  value: Gradient;
}) {
  const [sel, setSel] = useState(0);
  const [code, setCode] = useState(gradientCss(value));
  const typing = useRef(false);
  const bar = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const emit = useFrameThrottle<Gradient>(onChange);
  const g = value;
  const stop = g.stops[Math.min(sel, g.stops.length - 1)] as GradientStop;
  const at = Math.min(sel, g.stops.length - 1);

  useEffect(() => {
    if (!typing.current) setCode(gradientCss(value));
  }, [value]);

  const set = (next: Gradient, flush = true) => emit(next, flush);
  const patchStop = (patch: Partial<GradientStop>, flush = true) =>
    set(
      {
        ...g,
        stops: g.stops.map((s, i) => (i === at ? { ...s, ...patch } : s)),
      },
      flush
    );
  const posOf = (clientX: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r) return 0;
    return Math.round(
      Math.min(100, Math.max(0, ((clientX - r.left) / (r.width || 1)) * 100))
    );
  };
  const barCss = `linear-gradient(90deg, ${[...g.stops]
    .sort((a, b) => a.pos - b.pos)
    .map(s => `${stopColor(s)} ${s.pos}%`)
    .join(", ")})`;

  return (
    <div className="sbp-grad">
      <div className="sbp-presets" title="Degradês prontos">
        {GRADIENT_PRESETS.map(p => (
          <button
            aria-label={p.label}
            key={p.label}
            onClick={() => {
              setSel(0);
              set({
                ...p.value,
                angle: g.type === "linear" ? p.value.angle : g.angle,
                shape: g.shape,
                type: g.type,
                x: g.x,
                y: g.y,
              });
            }}
            style={{ background: gradientCss(p.value) }}
            title={p.label}
            type="button"
          />
        ))}
      </div>

      <div className="sbp-seg">
        {(
          [
            ["linear", "Linear"],
            ["radial", "Radial"],
          ] as const
        ).map(([id, label]) => (
          <button
            className={g.type === id ? "on" : ""}
            key={id}
            onClick={() => set({ ...g, type: id })}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="sbp-grad-preview sbp-checker">
        <i style={{ background: gradientCss(g) }} />
      </div>

      <div
        className="sbp-gbar sbp-checker"
        onPointerDown={e => {
          if (e.button !== 0 || e.target !== e.currentTarget) return;
          // Clique na barra (fora das alças): uma cor nova ali, com a cor que o degradê já tem nesse ponto.
          const pos = posOf(e.clientX);
          const next = { ...g, stops: [...g.stops, colorAt(g, pos)] };
          setSel(next.stops.length - 1);
          set(next);
        }}
        ref={bar}
        title="Clique na barra para pôr mais uma cor"
      >
        <i style={{ background: barCss }} />
        {g.stops.map((s, i) => (
          <button
            aria-label={`Cor ${i + 1} (${s.pos}%)`}
            className={i === at ? "sbp-gstop on" : "sbp-gstop"}
            // biome-ignore lint/suspicious/noArrayIndexKey: a parada é identificada pela posição na lista
            key={i}
            onDoubleClick={() => {
              if (g.stops.length <= 2) return;
              setSel(0);
              set({ ...g, stops: g.stops.filter((_, j) => j !== i) });
            }}
            onPointerDown={e => {
              if (e.button !== 0) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = i;
              setSel(i);
            }}
            onPointerMove={e => {
              if (drag.current !== i) return;
              const pos = posOf(e.clientX);
              emit(
                {
                  ...g,
                  stops: g.stops.map((x, j) => (j === i ? { ...x, pos } : x)),
                },
                false
              );
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            style={{ left: `${s.pos}%` }}
            title="Arraste para mudar a posição · duas vezes para tirar esta cor"
            type="button"
          >
            <i style={{ background: stopColor(s) }} />
          </button>
        ))}
      </div>

      <div className="sbp-grad-row">
        <span>
          Cor {at + 1} de {g.stops.length}
        </span>
        <button
          className="sbp-mini"
          onClick={() => {
            const pos = Math.round(
              ((g.stops[at]?.pos ?? 0) +
                ([...g.stops]
                  .map(s => s.pos)
                  .filter(p => p > (g.stops[at]?.pos ?? 0))
                  .sort((a, b) => a - b)[0] ?? 100)) /
                2
            );
            const next = { ...g, stops: [...g.stops, colorAt(g, pos)] };
            setSel(next.stops.length - 1);
            set(next);
          }}
          title="Mais uma cor no degradê"
          type="button"
        >
          + Cor
        </button>
        <button
          className="sbp-mini"
          disabled={g.stops.length <= 2}
          onClick={() => {
            setSel(0);
            set({ ...g, stops: g.stops.filter((_, j) => j !== at) });
          }}
          title="Tirar esta cor (o degradê precisa de pelo menos duas)"
          type="button"
        >
          Tirar
        </button>
      </div>

      <ColorPicker
        key={`${at}-${g.stops.length}`}
        onChange={hex => patchStop({ color: hex }, false)}
        value={stop.color}
      />

      <label className="sbp-angle">
        <span>Opacidade</span>
        <input
          max={100}
          min={0}
          onChange={e => patchStop({ alpha: Number(e.target.value) / 100 })}
          step={1}
          type="range"
          value={Math.round(stop.alpha * 100)}
        />
        <b>{Math.round(stop.alpha * 100)}%</b>
      </label>
      <label className="sbp-angle">
        <span>Posição</span>
        <input
          max={100}
          min={0}
          onChange={e => patchStop({ pos: Number(e.target.value) })}
          step={1}
          type="range"
          value={stop.pos}
        />
        <b>{stop.pos}%</b>
      </label>

      {g.type === "linear" ? (
        <>
          <div className="sbp-dirs">
            {DIRECTIONS.map(d => (
              <button
                aria-label={d.label}
                className={g.angle === d.angle ? "on" : ""}
                key={d.angle}
                onClick={() => set({ ...g, angle: d.angle })}
                title={d.label}
                type="button"
              >
                {d.arrow}
              </button>
            ))}
            <button
              aria-label="Inverter as cores"
              onClick={() => set(reverseGradient(g))}
              title="Inverter as cores"
              type="button"
            >
              ⇄
            </button>
          </div>
          <label className="sbp-angle">
            <span>Ângulo</span>
            <input
              max={359}
              min={0}
              onChange={e =>
                set({ ...g, angle: Number(e.target.value) }, false)
              }
              step={1}
              type="range"
              value={g.angle}
            />
            <b>{g.angle}°</b>
          </label>
        </>
      ) : (
        <>
          <div className="sbp-seg">
            {(
              [
                ["circle", "Círculo"],
                ["ellipse", "Elipse"],
              ] as const
            ).map(([id, label]) => (
              <button
                className={g.shape === id ? "on" : ""}
                key={id}
                onClick={() => set({ ...g, shape: id })}
                type="button"
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => set(reverseGradient(g))}
              title="Inverter as cores (o centro vira a borda)"
              type="button"
            >
              ⇄
            </button>
          </div>
          <div className="sbp-center">
            <span>Centro</span>
            <div>
              {CENTERS.map(c => (
                <button
                  aria-label={`Centro em ${c.x}% ${c.y}%`}
                  className={g.x === c.x && g.y === c.y ? "on" : ""}
                  key={`${c.x}-${c.y}`}
                  onClick={() => set({ ...g, x: c.x, y: c.y })}
                  type="button"
                />
              ))}
            </div>
          </div>
        </>
      )}

      <label className="sbp-code">
        <span>Código CSS (dá para colar um degradê)</span>
        <input
          onBlur={() => {
            typing.current = false;
            setCode(gradientCss(g));
          }}
          onChange={e => {
            setCode(e.target.value);
            const parsed = parseGradient(e.target.value);
            if (parsed) {
              setSel(0);
              set(parsed);
            }
          }}
          onFocus={() => {
            typing.current = true;
          }}
          spellCheck={false}
          type="text"
          value={code}
        />
      </label>
    </div>
  );
}
