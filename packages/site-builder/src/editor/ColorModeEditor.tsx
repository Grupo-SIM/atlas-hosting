"use client";

import {
  type CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AltEl,
  altColorsOf,
  altElsOf,
  altHexOf,
  altNameOf,
  type ColorBase,
  colorsIn,
  flipColor,
  KEEP_ATTR,
  markKeepZones,
  paintColors,
  parseColor,
  toHex,
} from "../model/color-mode.js";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { ColorPickerButton } from "./ColorPicker.js";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";

type Role = "bg" | "border" | "text";
const ROLE_LABEL: Record<Role, string> = {
  bg: "Fundo",
  border: "Borda",
  text: "Letras",
};

interface PaletteRow {
  alt: string;
  originals: string[];
  role: Role;
  weight: number;
}

const hexOf = (css: string) => {
  const c = parseColor(css);
  return c && c.a > 0.05 ? toHex(c) : undefined;
};

/** Caminho de um elemento dentro do bloco (o mesmo dos estilos por elemento). */
function pathIn(el: Element, block: Element): string {
  const parts: number[] = [];
  for (let cur: Element | null = el; cur && cur !== block; ) {
    const parent: Element | null = cur.parentElement;
    if (!parent) return "";
    parts.unshift(Array.prototype.indexOf.call(parent.children, cur) + 1);
    cur = parent;
  }
  return parts.join(".");
}

function elementAt(block: Element, path: string): HTMLElement | null {
  if (!path) return block as HTMLElement;
  let cur: Element | null = block;
  for (const n of path.split(".")) cur = cur?.children[Number(n) - 1] ?? null;
  return cur as HTMLElement | null;
}

/**
 * Janela de edição das cores do outro modo de cor (o que o template não é): a prévia do site já no outro modo,
 * as cores que aparecem nela (trocar uma muda todos os lugares que a usam) e as cores do item clicado. Só cores,
 * e só desse modo — o canvas do editor continua sendo onde se mexe em textos, imagens e layout dos dois.
 */
export function ColorModeEditor({
  base,
  basePath,
  onClose,
  onTheme,
  path,
  site,
  width: FRAME_W = 1280,
}: {
  base: ColorBase;
  basePath?: string;
  onClose: () => void;
  onTheme: (patch: Record<string, string>, what: string) => void;
  path: string;
  site: Site;
  /** Largura da moldura da prévia (a do computador no editor: a da janela). */
  width?: number;
}) {
  const altName = altNameOf(base);
  const baseName = base === "light" ? "claro" : "escuro";
  const map = useMemo(() => altColorsOf(site.theme), [site.theme]);
  const els = useMemo(() => altElsOf(site.theme), [site.theme]);
  const [showAlt, setShowAlt] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);
  const [palette, setPalette] = useState<PaletteRow[]>([]);
  const [live, setLive] = useState<{
    bg?: string;
    border?: string;
    color?: string;
    gradient: boolean;
  } | null>(null);
  const [zoom, setZoom] = useState(0.6);
  const view = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  // Prévia do tamanho da coluna: a moldura (largura do computador) encolhe para caber.
  useEffect(() => {
    const box = view.current;
    if (!box) return;
    const fit = () =>
      setZoom(Math.min(1, Math.max(0.3, (box.clientWidth - 32) / FRAME_W)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [FRAME_W]);

  // Depois de cada desenho: áreas com foto, a lista de cores que aparecem e o item escolhido.
  useEffect(() => {
    const root = frame.current;
    if (!root) return;
    const id = requestAnimationFrame(() => {
      markKeepZones(root);
      // Cores do template (CSS e estilos inline) → como ficam no outro modo.
      const originals = new Set<string>();
      for (const st of Array.from(root.querySelectorAll("style")))
        for (const c of paintColors(st.textContent ?? "")) originals.add(c);
      for (const el of Array.from(root.querySelectorAll("[style]")))
        for (const c of colorsIn(el.getAttribute("style") ?? ""))
          originals.add(c);
      const byAlt = new Map<string, string[]>();
      for (const o of originals) {
        // A mesma cor como fundo e como letra (que ganha o contraste mínimo) pode dar duas cores no outro modo.
        for (const a of new Set([
          altHexOf(o, map, { toDark: base === "light" }),
          altHexOf(o, map, { text: true, toDark: base === "light" }),
        ]))
          byAlt.set(a, [...(byAlt.get(a) ?? []), o]);
      }
      // O que a prévia mostra de cada cor: área de fundo, letras e bordas (fora das áreas com foto).
      const tally = new Map<string, Record<Role, number>>();
      const add = (hex: string | undefined, role: Role, w: number) => {
        if (!(hex && w > 0 && byAlt.has(hex))) return;
        const t = tally.get(hex) ?? { bg: 0, border: 0, text: 0 };
        t[role] += w;
        tally.set(hex, t);
      };
      if (showAlt)
        for (const el of Array.from(
          root.querySelectorAll<HTMLElement>(".sb, .sb *")
        )) {
          if (el.closest(`[${KEEP_ATTR}]`)) continue;
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          if (!(r.width && r.height)) continue;
          add(hexOf(cs.backgroundColor), "bg", (r.width * r.height) / 400);
          const text = Array.from(el.childNodes)
            .filter(n => n.nodeType === Node.TEXT_NODE)
            .map(n => n.textContent ?? "")
            .join("")
            .trim().length;
          if (text) add(hexOf(cs.color), "text", text * 4);
          if (Number.parseFloat(cs.borderTopWidth) > 0)
            add(hexOf(cs.borderTopColor), "border", (r.width + r.height) / 10);
        }
      const rows: PaletteRow[] = [...tally.entries()].map(([alt, t]) => ({
        alt,
        originals: byAlt.get(alt) ?? [],
        role: (Object.keys(t) as Role[]).reduce((a, b) =>
          t[b] > t[a] ? b : a
        ),
        weight: t.bg + t.text + t.border,
      }));
      rows.sort((a, b) => b.weight - a.weight);
      setPalette(rows.slice(0, 18));
      // Item escolhido: marca e lê as cores que ele mostra agora.
      for (const el of Array.from(root.querySelectorAll("[data-cm-sel]")))
        el.removeAttribute("data-cm-sel");
      if (!picked) {
        setLive(null);
        return;
      }
      const [blockId, elPath] = picked.split("|") as [string, string];
      const block = root.querySelector(
        `[data-block-id="${CSS.escape(blockId)}"]`
      );
      const el = block ? elementAt(block, elPath) : null;
      if (!el) {
        setLive(null);
        return;
      }
      el.setAttribute("data-cm-sel", "");
      const cs = getComputedStyle(el);
      setLive({
        bg: hexOf(cs.backgroundColor),
        border:
          Number.parseFloat(cs.borderTopWidth) > 0
            ? hexOf(cs.borderTopColor)
            : undefined,
        color: hexOf(cs.color),
        gradient: /gradient\(/.test(cs.backgroundImage),
      });
    });
    return () => cancelAnimationFrame(id);
  }, [site, showAlt, picked, map, zoom]);

  const setColor = (row: PaletteRow, value: string | undefined) => {
    const next = { ...map };
    for (const o of row.originals) {
      if (value) next[o] = value;
      else delete next[o];
    }
    onTheme({ altColors: JSON.stringify(next) }, `Cor do modo ${altName}`);
  };

  const setEl = (patch: Partial<AltEl>) => {
    if (!picked) return;
    const cur = { ...(els[picked] ?? {}), ...patch };
    for (const k of Object.keys(cur) as (keyof AltEl)[])
      if (cur[k] === undefined) delete cur[k];
    const next = { ...els };
    if (cur.bg || cur.border || cur.color) next[picked] = cur;
    else delete next[picked];
    onTheme(
      { altEls: JSON.stringify(next) },
      `Cor de um item no modo ${altName}`
    );
  };

  const pick = (target: EventTarget | null) => {
    const el = target instanceof Element ? target : null;
    const block = el?.closest("[data-block-id]");
    if (!(el && block)) return;
    setPicked(`${block.getAttribute("data-block-id")}|${pathIn(el, block)}`);
  };

  const hover = (target: EventTarget | null, on: boolean) => {
    if (!(target instanceof Element && frame.current?.contains(target))) return;
    if (on) target.setAttribute("data-cm-hover", "");
    else target.removeAttribute("data-cm-hover");
  };

  const own = picked ? els[picked] : undefined;
  const frameBg = showAlt
    ? (flipColor(site.theme.bg ?? "", map, { toDark: base === "light" }) ??
      site.theme.bg)
    : site.theme.bg;
  const altCount = Object.keys(map).length + Object.keys(els).length;

  return (
    <Modal
      className="sbe-cmode"
      label={`Cores do modo ${altName}`}
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <header className="cm-head">
            <Icon name={base === "light" ? "moon" : "sun"} size={18} />
            <h3>Cores do modo {altName}</h3>
            <span className="sbe-chip">Só cores</span>
            <div className="sbe-seg cm-switch">
              <button
                className={showAlt ? "on" : ""}
                onClick={() => setShowAlt(true)}
                type="button"
              >
                Modo {altName}
              </button>
              <button
                className={showAlt ? "" : "on"}
                onClick={() => setShowAlt(false)}
                type="button"
              >
                Modo {baseName} (comparar)
              </button>
            </div>
            <button className="sbe-btn dark" onClick={close} type="button">
              Concluir
            </button>
          </header>
          <div className="cm-note">
            <Icon name="info" size={14} />
            <b>
              O que mudar aqui vale só no modo {altName}. O modo {baseName} não
              muda.
            </b>
          </div>
          <div className="cm-body">
            <div className="cm-view" ref={view}>
              <div
                className="sbe-cm-frame"
                data-sb-mode={showAlt ? "alt" : undefined}
                onClickCapture={e => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (showAlt) pick(e.target);
                }}
                onPointerOut={e => hover(e.target, false)}
                onPointerOver={e => showAlt && hover(e.target, true)}
                ref={frame}
                style={
                  {
                    background: frameBg,
                    width: FRAME_W,
                    zoom,
                  } as CSSProperties
                }
              >
                <SiteRenderer
                  basePath={basePath}
                  frameQueries
                  mode="edit"
                  path={path}
                  site={site}
                />
              </div>
            </div>
            <aside className="cm-side">
              {showAlt ? (
                <>
                  <section>
                    <h4 className="sbe-h">Cores do site</h4>
                    <Tip
                      items={[
                        `As cores que aparecem nesta página no modo ${altName}. Trocar uma muda todos os lugares que a usam, em todas as páginas.`,
                        `O quadradinho menor é a cor no modo ${baseName}, para comparar.`,
                        "Fotos e banners com imagem ficam com as cores originais.",
                      ]}
                    />
                    <div className="cm-list">
                      {palette.map(row => {
                        const overridden = row.originals.some(o => map[o]);
                        return (
                          <div className="cm-row" key={row.alt}>
                            <span
                              className="cm-was"
                              style={{ background: row.originals[0] }}
                              title={`No modo ${baseName}: ${row.originals.join(", ")}`}
                            />
                            <ColorPickerButton
                              onPick={v => setColor(row, v)}
                              value={row.alt}
                            />
                            <span className="cm-label">
                              {ROLE_LABEL[row.role]}
                              <small>{row.alt}</small>
                            </span>
                            {overridden ? (
                              <button
                                className="sbe-ibtn"
                                onClick={() => setColor(row, undefined)}
                                title="Voltar à cor automática"
                                type="button"
                              >
                                <Icon name="undo-2" size={13} />
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                  <section>
                    <h4 className="sbe-h">Item clicado</h4>
                    {picked && live ? (
                      <div className="cm-list">
                        {(
                          [
                            ["color", "Letras", live.color],
                            ["bg", "Fundo", live.bg],
                            ["border", "Borda", live.border],
                          ] as [keyof AltEl, string, string | undefined][]
                        )
                          .filter(([k, , v]) => v || k !== "border")
                          .map(([k, label, v]) => (
                            <div className="cm-row" key={k}>
                              <ColorPickerButton
                                onPick={value =>
                                  setEl(
                                    k === "bg"
                                      ? {
                                          bg: value,
                                          flat: live.gradient || undefined,
                                        }
                                      : { [k]: value }
                                  )
                                }
                                value={v ?? "#ffffff"}
                              />
                              <span className="cm-label">
                                {label}
                                <small>{v ?? "sem cor"}</small>
                              </span>
                            </div>
                          ))}
                        {own ? (
                          <button
                            className="sbe-btn"
                            onClick={() =>
                              setEl({
                                bg: undefined,
                                border: undefined,
                                color: undefined,
                                flat: undefined,
                              })
                            }
                            type="button"
                          >
                            <Icon name="undo-2" size={13} />
                            Voltar às cores automáticas
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <Tip
                        items={[
                          `Clique num item da prévia para escolher as cores só dele no modo ${altName}.`,
                        ]}
                        label="Escolher um item"
                      />
                    )}
                  </section>
                  {altCount ? (
                    <button
                      className="sbe-btn"
                      onClick={() =>
                        onTheme(
                          { altColors: "", altEls: "" },
                          `Cores automáticas do modo ${altName}`
                        )
                      }
                      type="button"
                    >
                      <Icon name="undo-2" size={13} />
                      Voltar tudo ao automático
                    </button>
                  ) : null}
                </>
              ) : (
                <Tip
                  items={[
                    `Esta é a prévia do modo ${baseName}, só para comparar: ele se edita no editor, fora desta janela.`,
                  ]}
                  label="Modo do template"
                  open
                />
              )}
            </aside>
          </div>
        </>
      )}
    </Modal>
  );
}
