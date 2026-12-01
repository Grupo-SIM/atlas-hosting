"use client";

import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export interface ModalApi {
  /** Fecha com a animação de saída. */
  close: () => void;
  /** Fecha com a animação e, no fim dela, roda `then` (ex.: confirmar uma ação). */
  leave: (then: () => void) => void;
}

const ModalCtx = createContext<ModalApi>({
  close: () => undefined,
  leave: then => then(),
});

/** Fechar o modal em volta (Cancelar, Concluir…) com a mesma animação do Esc e do clique no fundo. */
export const useModal = () => useContext(ModalCtx);

const EXIT_MS = 170;

/** Abaixo desta largura de tela (celular) os modais ocupam a tela inteira. */
export const PHONE_MAX_W = 640;
/** Tela baixa (celular deitado): o modal do tamanho da área não cabe na altura; também ocupa a tela inteira. */
const SHORT_MAX_H = 560;
const isPhone = () =>
  typeof window !== "undefined" &&
  (window.innerWidth < PHONE_MAX_W || window.innerHeight < SHORT_MAX_H);

/**
 * Modal do editor, igual para todos: fundo escuro sobre a tela inteira (painéis e menu do Atlas inclusive),
 * janela que entra e sai com animação, Esc e clique no fundo fecham. Fica na página inteira (`document.body`),
 * com a classe `sbe` para manter as cores e fontes do editor.
 *
 * `area` (a coluna do meio do editor) deixa a janela do tamanho dela; sem isso, `className` dá o tamanho.
 */
export function Modal({
  area,
  backdropClassName,
  children,
  className,
  label,
  onClose,
}: {
  area?: HTMLElement | null;
  /** Classe extra no fundo (ex.: o player de vídeo usa fundo mais escuro). */
  backdropClassName?: string;
  /** Conteúdo; como função, recebe `close`/`leave` para os botões fecharem com a animação. */
  children: ReactNode | ((api: ModalApi) => ReactNode);
  /** Classe da janela (`sbe-dialog` já vem), que dá o tamanho dela. */
  className?: string;
  label: string;
  onClose: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const leave = (then: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setTimeout(
      () => {
        onCloseRef.current();
        then();
      },
      reduced ? 0 : EXIT_MS
    );
  };
  const api: ModalApi = { close: () => leave(() => undefined), leave };
  const apiRef = useRef(api);
  apiRef.current = api;

  // Janela do tamanho da área do meio (acompanha a janela do navegador).
  const [rect, setRect] = useState<DOMRect | null>(
    () => area?.getBoundingClientRect() ?? null
  );
  const [phone, setPhone] = useState(isPhone);
  useEffect(() => {
    const measure = () => {
      setPhone(isPhone());
      if (area) setRect(area.getBoundingClientRect());
    };
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [area]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Modal aberto por cima de outro (ex.: recortar a imagem no Novo post): o Esc fecha só o de cima.
      const open = document.querySelectorAll(".sbe-modal");
      if (backdropRef.current && open[open.length - 1] !== backdropRef.current)
        return;
      e.stopPropagation();
      apiRef.current.close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // No celular, o modal do tamanho da área ocupa a tela inteira (a área do meio é a tela toda menos as barras).
  const style: CSSProperties | undefined =
    rect && phone
      ? {
          borderRadius: 0,
          height: "100%",
          left: 0,
          position: "fixed",
          top: 0,
          width: "100%",
        }
      : rect
        ? {
            height: Math.max(420, rect.height - 24),
            left: rect.left + 12,
            position: "fixed",
            top: rect.top + 12,
            width: Math.max(360, rect.width - 24),
          }
        : undefined;

  const modal = (
    // biome-ignore lint/a11y/noStaticElementInteractions: clicar no fundo fecha o modal
    <div
      className={[
        "sbe-modal",
        rect ? "sbe-modal-area" : "",
        closing ? "closing" : "",
        backdropClassName ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={e => e.target === e.currentTarget && api.close()}
      ref={backdropRef}
    >
      <div
        aria-label={label}
        aria-modal="true"
        className={`sbe-dialog ${className ?? ""}`.trim()}
        role="dialog"
        style={style}
      >
        <ModalCtx.Provider value={api}>
          {typeof children === "function" ? children(api) : children}
        </ModalCtx.Provider>
      </div>
    </div>
  );

  return typeof document === "undefined"
    ? modal
    : createPortal(
        <div className="sbe sbe-layer" data-local-feedback="off">
          {modal}
        </div>,
        document.body
      );
}
