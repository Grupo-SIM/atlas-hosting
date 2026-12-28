"use client";

import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DEVICE_NAMES } from "../model/device.js";
import type { Block, Site } from "../model/index.js";
import { SEAT_DEVICES, type SeatDevice } from "../model/seat.js";
import type { SiteMetrics } from "../renderer/metrics.js";
import { ensureSeats } from "../renderer/SeatFit.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { type Neighbor, type SeatOption, seatOptions } from "./seat-suggest.js";
import { ancestorsOf, applySeatOptions, rootOf } from "./tree.js";

/** Largura do aparelho na prévia e a do quadrinho em que ela aparece. */
const FRAMES: Record<SeatDevice, { show: number; width: number }> = {
  mobile: { show: 168, width: 390 },
  tablet: { show: 236, width: 820 },
};
const SHOW_H = 200;

export type SeatChoices = Partial<Record<SeatDevice, SeatOption>>;

/** O site só com o bloco em que o item está e os vizinhos dele: é o que a prévia precisa desenhar. */
function onlyBlock(site: Site, itemId: string): Site {
  const root = rootOf(site, itemId);
  const outer = ancestorsOf(site, itemId)?.ancestors[0]?.id;
  if (!(root && outer)) return site;
  const only = (key: string, list: Block[]) => {
    if (key !== root) return [];
    const at = list.findIndex(b => b.id === outer);
    return list.slice(Math.max(0, at - 1), at + 2);
  };
  return {
    ...site,
    categoryLayout: only("categoryLayout", site.categoryLayout),
    footer: only("footer", site.footer),
    header: only("header", site.header),
    pages: site.pages.map(p => ({
      ...p,
      blocks: only(`page:${p.id}`, p.blocks),
    })),
    // O corpo de um post só aparece dentro do layout dele.
    postLayout: root.startsWith("post:")
      ? site.postLayout
      : only("postLayout", site.postLayout),
  };
}

function DevicePreview({
  basePath,
  choice,
  color,
  device,
  hostId,
  itemId,
  metrics,
  neighbors,
  onOptions,
  path,
  site,
  text,
  width,
}: {
  basePath: string;
  choice: SeatOption | undefined;
  color?: string;
  device: SeatDevice;
  hostId: string;
  itemId: string;
  metrics?: SiteMetrics;
  neighbors: () => Neighbor[];
  onOptions: (device: SeatDevice, options: SeatOption[]) => void;
  path: string;
  site: Site;
  text: boolean;
  /** Largura do item no computador (px). */
  width: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shift, setShift] = useState(0);
  const { show, width: frameW } = FRAMES[device];
  const scale = show / frameW;
  const shown = useMemo(
    () =>
      choice ? applySeatOptions(site, itemId, { [device]: choice }) : site,
    [choice, device, itemId, site]
  );

  const parts = () => {
    const frame = ref.current;
    const root = frame?.querySelector<HTMLElement>(".sb");
    const host = frame?.querySelector<HTMLElement>(
      `[data-block-id="${hostId}"]`
    );
    const item = frame?.querySelector<HTMLElement>(
      `[data-block-id="${itemId}"]`
    );
    const wrap = item?.parentElement;
    return root && host && item && wrap?.classList.contains("sb-free")
      ? { host, item, root, wrap }
      : null;
  };

  const measure = useRef(() => {});
  measure.current = () => {
    const p = parts();
    if (!p) return;
    ensureSeats();
    const kept = p.wrap.getAttribute("data-sb-seat");
    const put = (value: string | null) => {
      if (value) p.wrap.setAttribute("data-sb-seat", value);
      else p.wrap.removeAttribute("data-sb-seat");
      window.sbSeats?.(p.root);
    };
    const options = seatOptions({
      apply: seat => put(seat ? JSON.stringify({ [device]: seat }) : null),
      color,
      host: p.host,
      near: neighbors(),
      px: width,
      text,
      wrap: p.wrap,
    });
    put(kept);
    onOptions(device, options);
  };

  // O bloco mudou (o texto foi escrito, a foto carregou): os lugares são calculados de novo, sem ser a cada letra.
  useEffect(() => {
    const host = parts()?.host;
    let timer = setTimeout(() => measure.current(), 60);
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => measure.current(), 200);
    });
    if (host) ro.observe(host);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [site, width]);

  // Leva a prévia até o item.
  useLayoutEffect(() => {
    const frame = ref.current;
    const p = parts();
    if (!(frame && p)) return;
    const f = frame.getBoundingClientRect();
    const r = p.item.getBoundingClientRect();
    const mid = r.top - f.top + r.height / 2;
    setShift(
      Math.round(Math.max(0, Math.min(f.height - SHOW_H, mid - SHOW_H / 2)))
    );
  }, [shown]);

  return (
    <div className={`view ${device}`} style={{ height: SHOW_H, width: show }}>
      <div
        className="frame"
        inert
        ref={ref}
        style={
          {
            background: site.theme.bg,
            transform: `translateY(${-shift}px) scale(${scale})`,
            width: frameW,
          } as CSSProperties
        }
      >
        <SiteRenderer
          basePath={basePath}
          frameQueries
          metrics={metrics}
          mode="edit"
          path={path}
          site={shown}
          skipFonts
          skipFxRuntime
        />
      </div>
    </div>
  );
}

/** Os lugares que servem, um por vez, com as setas: a prévia acima mostra o escolhido. */
function SeatPicker({
  choice,
  onPick,
  options,
}: {
  choice: SeatOption | undefined;
  onPick: (key: string) => void;
  options: SeatOption[];
}) {
  const at = options.findIndex(o => o.key === choice?.key);
  const step = (dir: number) => {
    const next = options[(at + dir + options.length) % options.length];
    if (next) onPick(next.key);
  };
  return (
    <div className="picks">
      <button
        aria-label="Lugar anterior"
        disabled={options.length < 2}
        onClick={() => step(-1)}
        type="button"
      >
        <Icon name="chevron-left" size={14} />
      </button>
      <span aria-live="polite" title={choice?.label}>
        <b>{choice?.label ?? "Calculando…"}</b>
        <small>
          {at === 0 && !choice?.hide
            ? "Sugerido"
            : choice
              ? `Opção ${at + 1} de ${options.length}`
              : "\u00a0"}
        </small>
      </span>
      <button
        aria-label="Próximo lugar"
        disabled={options.length < 2}
        onClick={() => step(1)}
        type="button"
      >
        <Icon name="chevron-right" size={14} />
      </button>
    </div>
  );
}

/**
 * "No tablet e no celular": aparece quando um item solto é posto ou movido no computador, com a prévia dos dois
 * aparelhos já no lugar sugerido e os outros lugares que servem. Nada muda no site até aceitar.
 */
export function SeatCard({
  basePath,
  color,
  fold,
  hostId,
  item,
  metrics,
  neighbors,
  onApply,
  onClose,
  path,
  site,
  style,
  text,
  width,
}: {
  basePath: string;
  /** Caixa de texto: a cor das letras no computador. */
  color?: string;
  /** Começa recolhido: aberto, cobriria o item. */
  fold?: boolean;
  hostId: string;
  item: Block;
  metrics?: SiteMetrics;
  neighbors: () => Neighbor[];
  /** `open` = aplicar e abrir a visualização deste aparelho, para ajustar à mão. */
  onApply: (choices: SeatChoices, open?: SeatDevice) => void;
  onClose: () => void;
  path: string;
  site: Site;
  /** Canto do canvas em que o cartão não cobre o item. */
  style: CSSProperties;
  text: boolean;
  width: number;
}) {
  const mini = useMemo(() => onlyBlock(site, item.id), [item.id, site]);
  const [folded, setFolded] = useState(Boolean(fold));
  const [options, setOptions] = useState<
    Partial<Record<SeatDevice, SeatOption[]>>
  >({});
  /** O que a pessoa escolheu (chave da opção); sem escolha, vale a primeira. */
  const [picked, setPicked] = useState<Partial<Record<SeatDevice, string>>>({});
  const choiceOf = (d: SeatDevice) =>
    options[d]?.find(o => o.key === picked[d]) ?? options[d]?.[0];
  const choices: SeatChoices = {
    mobile: choiceOf("mobile"),
    tablet: choiceOf("tablet"),
  };
  const ready = Boolean(choices.mobile && choices.tablet);

  return (
    <section
      aria-label="No tablet e no celular"
      className={folded ? "sbe-seat folded" : "sbe-seat"}
      style={style}
    >
      <style>{`.sbe-seat .frame [data-block-id="${item.id}"]{outline:6px solid #6a5ad8;outline-offset:6px;border-radius:4px}`}</style>
      <header>
        <Icon name="sparkles" size={14} />
        <h4>No tablet e no celular</h4>
        <Tip
          items={[
            "A posição que você escolheu vale no computador. Nas telas menores o item fica junto do que estava perto dele, sem cobrir nada.",
            "O primeiro lugar é o sugerido. As setas mostram os outros em que ele cabe, e a opção de esconder.",
            "Usar grava os dois. Ajustar abre a tela do aparelho, para arrastar até onde quiser.",
          ]}
        />
        <button
          aria-expanded={!folded}
          aria-label={folded ? "Ver a sugestão" : "Recolher"}
          className="x"
          onClick={() => setFolded(f => !f)}
          title={folded ? "Ver a sugestão" : "Recolher"}
          type="button"
        >
          <Icon name={folded ? "chevron-up" : "chevron-down"} size={14} />
        </button>
        <button
          aria-label="Fechar"
          className="x"
          onClick={onClose}
          type="button"
        >
          <Icon name="x" size={14} />
        </button>
      </header>
      {folded ? null : (
        <>
          <div className="devices">
            {SEAT_DEVICES.map(d => (
              <div
                className="device"
                key={d}
                style={{ width: FRAMES[d].show + 2 }}
              >
                <DevicePreview
                  basePath={basePath}
                  choice={choiceOf(d)}
                  color={color}
                  device={d}
                  hostId={hostId}
                  itemId={item.id}
                  metrics={metrics}
                  neighbors={neighbors}
                  onOptions={(id, list) =>
                    setOptions(o =>
                      JSON.stringify(o[id]) === JSON.stringify(list)
                        ? o
                        : { ...o, [id]: list }
                    )
                  }
                  path={path}
                  site={mini}
                  text={text}
                  width={width}
                />
                <SeatPicker
                  choice={choiceOf(d)}
                  onPick={key => setPicked(p => ({ ...p, [d]: key }))}
                  options={options[d] ?? []}
                />
                <button
                  className="adjust"
                  disabled={!ready}
                  onClick={() => onApply(choices, d)}
                  type="button"
                >
                  <Icon
                    name={d === "mobile" ? "smartphone" : "tablet"}
                    size={13}
                  />
                  Ajustar no {DEVICE_NAMES[d]}
                </button>
              </div>
            ))}
          </div>
          <button
            className="use"
            disabled={!ready}
            onClick={() => onApply(choices)}
            type="button"
          >
            <Icon name="check" size={15} />
            Usar nos dois
          </button>
        </>
      )}
    </section>
  );
}
