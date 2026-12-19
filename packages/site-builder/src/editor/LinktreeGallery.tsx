"use client";

import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LINKTREE_MODELS, linktreeModelProps } from "../blocks/linktree.js";
import { getBlockDefinition } from "../blocks/registry.js";
import type { RenderContext } from "../blocks/types.js";
import { fontStylesheet } from "../renderer/fonts.js";
import { LINKTREE_CSS } from "../renderer/linktree.js";
import { previewCss } from "../renderer/preview-css.js";
import { Modal } from "./Modal.js";

/** Contexto mínimo para desenhar o bloco fora do site: o Linktree só olha o `mode` (a entrada animada dos botões). */
const PREVIEW_CTX = {
  basePath: "",
  current: {},
  mode: "view",
  query: {},
  renderBlocks: () => null,
} as never as RenderContext;

const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg
    aria-hidden="true"
    fill="none"
    height="22"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2.2"
    viewBox="0 0 24 24"
    width="22"
  >
    <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </svg>
);

/** CSS do bloco com as `@media` valendo pela largura do celular da prévia (a tela do celular é a moldura `sbf`). */
const PREVIEW_CSS = previewCss(LINKTREE_CSS);

/** Largura em que a prévia é desenhada (um celular comum); a tela do celular da galeria encolhe o desenho inteiro. */
const PHONE_W = 375;

/**
 * Tela do celular da prévia: o site sempre na largura de um celular de verdade (`PHONE_W`), com `zoom` para caber na
 * tela do celular da galeria — em tela baixa a prévia diminui por inteiro, sem espremer os botões.
 */
function Screen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const fit = () =>
      el.style.setProperty(
        "--ltg-zoom",
        String(Math.min(1.2, el.clientWidth / PHONE_W) || 1)
      );
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="sbe-ltg-screen" onClickCapture={stopNav} ref={ref}>
      <div className="sb sbe-ltg-site">{children}</div>
    </div>
  );
}

/** Clicar num link da prévia não navega (o hover continua, para ver o efeito do modelo). */
const stopNav = (e: MouseEvent) => {
  if ((e.target as HTMLElement).closest("a")) e.preventDefault();
};

/**
 * Galeria dos modelos da página de links (categoria "Linktree" do painel Elementos): prévia grande de cada modelo
 * num celular, desenhada pelo próprio bloco (`kitLinktree`), com setas, ← → do teclado e os nomes embaixo para
 * passar de um a outro. Só "Criar página" cria a página — clicar no modelo do painel não cria mais direto.
 */
export function LinktreeGallery({
  initial,
  onClose,
  onCreate,
}: {
  /** Modelo que abre primeiro (o clicado no painel). */
  initial: string;
  onClose: () => void;
  onCreate: (modelId: string) => void;
}) {
  const start = Math.max(
    0,
    LINKTREE_MODELS.findIndex(m => m.id === initial)
  );
  const [index, setIndex] = useState(start);
  const count = LINKTREE_MODELS.length;
  const go = (delta: number) => setIndex(i => (i + delta + count) % count);
  const def = getBlockDefinition("kitLinktree");
  const all = useMemo(
    () => LINKTREE_MODELS.map(m => linktreeModelProps(m.id)),
    []
  );
  // As fontes de todos os modelos de uma vez: passar de um a outro não pisca a fonte.
  const fonts = useMemo(() => {
    const probe = { models: all, theme: {} as Record<string, string> };
    return fontStylesheet(probe);
  }, [all]);
  const model = LINKTREE_MODELS[index];

  const phone = (i: number, where: "prev" | "cur" | "next"): ReactNode => {
    const m = LINKTREE_MODELS[i];
    const props = all[i];
    if (!(m && props && def)) return null;
    const side = where !== "cur";
    return (
      <div
        aria-hidden={side ? true : undefined}
        className={`sbe-ltg-phone sbe-ltg-${where}`}
        key={`${where}:${m.id}`}
        onClick={side ? () => go(where === "prev" ? -1 : 1) : undefined}
        title={side ? m.name : undefined}
      >
        <Screen>{def.render(props, PREVIEW_CTX, [])}</Screen>
      </div>
    );
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    }
  };

  return (
    <Modal
      className="sbe-ltg"
      label="Escolha o modelo da página de links"
      onClose={onClose}
    >
      {({ close, leave }) => (
        // biome-ignore lint/a11y/noStaticElementInteractions: ← → passam os modelos com o foco em qualquer lugar do modal
        <div className="sbe-ltg-wrap" onKeyDown={onKey}>
          {fonts ? <link href={fonts} rel="stylesheet" /> : null}
          <style>{PREVIEW_CSS}</style>
          <header>
            <div>
              <h3>Escolha o modelo da página de links</h3>
              <p>
                Passe pelos modelos e clique em <b>Criar página</b>. Depois você
                troca textos, links, ícones, fotos, fundo e cores.
              </p>
            </div>
            <button
              aria-label="Fechar"
              className="sbe-ltg-x"
              onClick={close}
              type="button"
            >
              ×
            </button>
          </header>
          <div className="sbe-ltg-stage">
            <button
              aria-label="Modelo anterior"
              className="sbe-ltg-arrow"
              onClick={() => go(-1)}
              type="button"
            >
              <Chevron dir="left" />
            </button>
            <div className="sbe-ltg-track">
              {phone((index - 1 + count) % count, "prev")}
              {phone(index, "cur")}
              {phone((index + 1) % count, "next")}
            </div>
            <button
              aria-label="Próximo modelo"
              className="sbe-ltg-arrow"
              onClick={() => go(1)}
              type="button"
            >
              <Chevron dir="right" />
            </button>
          </div>
          <div aria-label="Modelos" className="sbe-ltg-names" role="tablist">
            {LINKTREE_MODELS.map((m, i) => (
              <button
                aria-selected={i === index}
                className={i === index ? "on" : undefined}
                key={m.id}
                onClick={() => setIndex(i)}
                role="tab"
                type="button"
              >
                {m.name}
              </button>
            ))}
          </div>
          <footer>
            <span className="sbe-ltg-count">
              {index + 1} de {count} · <b>{model?.name}</b>
            </span>
            <button className="sbe-btn" onClick={close} type="button">
              Cancelar
            </button>
            <button
              className="sbe-lime"
              onClick={() => {
                const id = model?.id;
                if (id) leave(() => onCreate(id));
              }}
              type="button"
            >
              Criar página com este modelo
            </button>
          </footer>
        </div>
      )}
    </Modal>
  );
}
