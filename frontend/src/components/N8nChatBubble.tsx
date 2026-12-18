"use client";

import { useEffect } from "react";
import "@n8n/chat/style.css";
import { createChat } from "@n8n/chat";
import {
  CHAT_PLACE_EVENT,
  type ChatDock,
  defaultChatDock,
  fitChatDock,
  parseChatDock,
  revealChatDock,
  settleChatDock,
} from "./chat-dock";

const WEBHOOK_URL = "/api/chat";
/** Onde o balão ficou (por navegador). */
const DOCK_KEY = "atlas-chat-dock";

const readDock = (): ChatDock | null => {
  try {
    return parseChatDock(localStorage.getItem(DOCK_KEY));
  } catch {
    return null;
  }
};
const saveDock = (dock: ChatDock) => {
  try {
    localStorage.setItem(DOCK_KEY, JSON.stringify(dock));
  } catch {
    // Sem armazenamento (aba anônima etc.): só não lembra.
  }
};

/**
 * Deixa o balão do chat arrastável (mouse ou dedo): solto, fica onde a pessoa largou; perto ou além de uma borda,
 * se esconde nela deixando uma tira à vista, e tocar na tira traz de volta. Um toque sem arrastar abre o chat, que
 * abre no canto de sempre (inteiro na tela) e, ao fechar, o balão volta para onde estava. Devolve a limpeza.
 */
function makeChatDraggable(container: HTMLElement): () => void {
  let wrapper: HTMLElement | null = null;
  let dock: ChatDock | null = readDock();
  let drag: {
    id: number;
    moved: boolean;
    px: number;
    py: number;
    x: number;
    y: number;
  } | null = null;
  let suppressClick = false;
  let suppressTimer: ReturnType<typeof setTimeout> | undefined;

  const view = () => ({ height: window.innerHeight, width: window.innerWidth });
  const toggle = () =>
    wrapper?.querySelector<HTMLElement>(".chat-window-toggle") ?? null;
  const pageBottom = () => {
    const v = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--atlas-chat-bottom"
      )
    );
    return Number.isFinite(v) ? v : undefined;
  };
  const size = () => toggle()?.offsetWidth || 64;
  const isOpen = () => {
    const win = wrapper?.querySelector<HTMLElement>(".chat-window");
    return Boolean(win && getComputedStyle(win).display !== "none");
  };
  /** Posiciona o balão (`right`/`bottom` do invólucro: a janela do chat cresce para cima e para a esquerda dele). */
  const place = (x: number, y: number) => {
    if (!wrapper) return;
    const s = size();
    wrapper.style.setProperty("right", `${view().width - x - s}px`);
    wrapper.style.setProperty("bottom", `${view().height - y - s}px`);
  };
  const apply = () => {
    if (!wrapper) return;
    if (isOpen()) {
      // Chat aberto: canto de sempre, para a janela caber inteira.
      wrapper.style.removeProperty("right");
      wrapper.style.removeProperty("bottom");
      wrapper.classList.remove("atlas-chat-docked");
      return;
    }
    const s = size();
    // Sem posição escolhida pelo usuário, o canto padrão é recalculado a cada vez (a página pode pedir outro: a
    // landing usa `--atlas-chat-bottom`) e não é guardado.
    if (dock) dock = fitChatDock(dock, view(), s);
    const cur =
      dock ?? fitChatDock(defaultChatDock(view(), s, pageBottom()), view(), s);
    place(cur.x, cur.y);
    wrapper.classList.toggle("atlas-chat-docked", Boolean(cur.edge));
    wrapper.dataset.edge = cur.edge ?? "";
  };
  const swallowNextClick = () => {
    suppressClick = true;
    clearTimeout(suppressTimer);
    suppressTimer = setTimeout(() => {
      suppressClick = false;
    }, 400);
  };

  const onPointerDown = (e: PointerEvent) => {
    const t = toggle();
    if (!(t && e.button === 0 && t.contains(e.target as Node)) || isOpen())
      return;
    // Prende o ponteiro no botão: o mouse pode sair dele no primeiro movimento (o dedo já fica preso sozinho).
    t.setPointerCapture?.(e.pointerId);
    const r = t.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      moved: false,
      px: e.clientX,
      py: e.clientY,
      x: r.left,
      y: r.top,
    };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!(drag && e.pointerId === drag.id && wrapper)) return;
    const dx = e.clientX - drag.px;
    const dy = e.clientY - drag.py;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      wrapper.classList.add("atlas-chat-dragging");
      wrapper.classList.remove("atlas-chat-docked");
    }
    e.preventDefault();
    const s = size();
    // Pode passar um pouco da borda (é assim que se esconde), mas não sumir.
    const x = Math.min(Math.max(drag.x + dx, -s / 2), view().width - s / 2);
    const y = Math.min(Math.max(drag.y + dy, -s / 2), view().height - s / 2);
    place(x, y);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (!(drag && e.pointerId === drag.id && wrapper)) return;
    const current = drag;
    drag = null;
    wrapper.classList.remove("atlas-chat-dragging");
    const s = size();
    if (current.moved) {
      const r = toggle()?.getBoundingClientRect();
      dock = settleChatDock(
        { x: r?.left ?? current.x, y: r?.top ?? current.y },
        view(),
        s
      );
    } else if (dock?.edge) {
      // Toque no balão escondido: traz de volta (não abre o chat).
      dock = revealChatDock(dock, view(), s);
    } else {
      return;
    }
    saveDock(dock);
    swallowNextClick();
    apply();
  };
  const onPointerCancel = () => {
    drag = null;
    wrapper?.classList.remove("atlas-chat-dragging");
    apply();
  };
  // Depois de arrastar (ou de tocar para trazer de volta), o clique não abre o chat.
  const onClickCapture = (e: MouseEvent) => {
    if (!suppressClick) return;
    suppressClick = false;
    e.stopPropagation();
    e.preventDefault();
  };

  const attach = (el: HTMLElement) => {
    wrapper = el;
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerCancel);
    el.addEventListener("click", onClickCapture, true);
    apply();
  };

  // O widget monta sozinho (e abre/fecha a janela): acha o invólucro e reposiciona a cada mudança.
  const observer = new MutationObserver(records => {
    if (!wrapper) {
      const found = container.querySelector<HTMLElement>(
        ".chat-window-wrapper"
      );
      if (found) attach(found);
      return;
    }
    // As mudanças de posição feitas aqui (no próprio invólucro) não contam.
    if (records.every(r => r.target === wrapper)) return;
    if (!drag) apply();
  });
  observer.observe(container, {
    attributeFilter: ["style", "class"],
    attributes: true,
    childList: true,
    subtree: true,
  });
  const existing = container.querySelector<HTMLElement>(".chat-window-wrapper");
  if (existing) attach(existing);
  window.addEventListener("resize", apply);
  // A página avisa quando muda o canto padrão (a landing ao montar e ao sair).
  window.addEventListener(CHAT_PLACE_EVENT, apply);

  return () => {
    observer.disconnect();
    window.removeEventListener("resize", apply);
    window.removeEventListener(CHAT_PLACE_EVENT, apply);
    clearTimeout(suppressTimer);
    if (!wrapper) return;
    wrapper.removeEventListener("pointerdown", onPointerDown);
    wrapper.removeEventListener("pointermove", onPointerMove);
    wrapper.removeEventListener("pointerup", onPointerUp);
    wrapper.removeEventListener("pointercancel", onPointerCancel);
    wrapper.removeEventListener("click", onClickCapture, true);
  };
}

export function N8nChatBubble() {
  useEffect(() => {
    createChat({
      i18n: {
        en: {
          closeButtonTooltip: "Fechar",
          footer: "",
          getStarted: "Nova Conversa",
          inputPlaceholder: "Digite sua pergunta...",
          subtitle: "Suporte 24/7",
          title: "Atlas IA",
        },
      },
      initialMessages: ["Olá! 👋", "Sou o Atlas, como posso te ajudar?"],
      mode: "window",
      target: "#n8n-chat-bubble",
      webhookUrl: WEBHOOK_URL,
    });
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "TEXTAREA" &&
        (target.closest("#n8n-chat-bubble") ||
          target.closest("#n8n-chat-embed")) &&
        e.key === "Enter" &&
        !e.shiftKey
      ) {
        e.preventDefault();
        const sendButton = target
          .closest("form")
          ?.querySelector('button[class*="send"]') as HTMLButtonElement | null;
        if (sendButton && !sendButton.disabled) {
          sendButton.click();
        }
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      const bubble = document.getElementById("n8n-chat-bubble");
      if (!bubble) return;
      const chatWindow = bubble.querySelector(
        '[class*="n8n-chat-ui-window"]'
      ) as HTMLElement | null;
      if (!chatWindow) return;
      const isOpen =
        chatWindow.offsetParent !== null ||
        getComputedStyle(chatWindow).display !== "none";
      if (!isOpen) return;
      if (!bubble.contains(e.target as Node)) {
        const toggle = bubble.querySelector(
          '[class*="n8n-chat-ui-toggle"]'
        ) as HTMLButtonElement | null;
        toggle?.click();
      }
    };

    const container = document.getElementById("n8n-chat-bubble");
    const undrag = container ? makeChatDraggable(container) : () => undefined;

    return () => {
      undrag();
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <>
      <style>{`
        #n8n-chat-bubble {
          --chat--color--primary: #008DE0;
          --chat--color--primary-shade-50: #007bc4;
          --chat--color--primary--shade-100: #006aa9;
          --chat--color--secondary: #008DE0;
          --chat--color-secondary-shade-50: #007bc4;
          --chat--color-light: #111827;
          --chat--color-light-shade-50: #1a2535;
          --chat--color-light-shade-100: #1e2d40;
          --chat--color-medium: #2d3a4f;
          --chat--color-dark: #e5e7eb;
          --chat--color-disabled: #374151;
          --chat--color-typing: #9ca3af;

          --chat--body--background: #060b17;
          --chat--header--background: #060b17;
          --chat--header--color: #ffffff;
          --chat--header--border-bottom: none;

          --chat--message--bot--background: rgba(26, 32, 44, 0.7);
          --chat--message--bot--color: #e2e8f0;
          --chat--message--bot--border: none;
          --chat--message--user--background: #008DE0;
          --chat--message--user--color: #ffffff;
          --chat--message--border-radius: 1.25rem;

          --chat--input--background: rgba(255, 255, 255, 0.1);
          --chat--input--text-color: #ffffff;
          --chat--input--border: none;
          --chat--input--border-active: none;
          --chat--input--container--background: transparent;
          --chat--input--container--border: none;
          --chat--input--container--border-radius: 9999px;
          --chat--input--container--padding: 0;

          --chat--footer--background: transparent;
          --chat--window--border-radius: 1.5rem;

          --chat--toggle--background: #ffffff;
          --chat--toggle--color: #008DE0;
          --chat--font-family: var(--font-roboto), sans-serif;
        }

        #n8n-chat-bubble *,
        #n8n-chat-bubble [class*="n8n-chat-ui"] {
          font-family: var(--font-roboto), sans-serif !important;
        }

        /* Botão flutuante (balão): azul com ícone branco. Só o do chat (antes pegava todo "toggle" do app). */
        #n8n-chat-bubble .chat-window-toggle {
          background-color: #008DE0 !important;
          background: #008DE0 !important;
          color: #ffffff !important;
          box-shadow: 0 4px 15px rgba(0, 141, 224, 0.4) !important;
        }

        #n8n-chat-bubble .chat-window-toggle svg {
          fill: #ffffff !important;
          color: #ffffff !important;
        }



        /* Reset total e definitivo para qualquer linha interna */
        #n8n-chat-bubble *,
        #n8n-chat-bubble [class*="n8n-chat-ui"] {
          border: none !important;
          border-top: none !important;
          box-shadow: none !important;
        }
        #n8n-chat-bubble [class*="n8n-chat-ui"]::before,
        #n8n-chat-bubble [class*="n8n-chat-ui"]::after {
          display: none !important;
        }

        #n8n-chat-bubble [class*="n8n-chat-ui-window"],
        #n8n-chat-bubble [class*="n8n-chat-ui-header"],
        #n8n-chat-bubble [class*="n8n-chat-ui-messages-list"],
        #n8n-chat-bubble [class*="n8n-chat-ui-footer"] {
          background-color: #060b17 !important;
          background: #060b17 !important;
        }

        /* Minimalist Header - More compact */
        #n8n-chat-bubble [class*="n8n-chat-ui-header"] {
          padding: 1.25rem 1.25rem 0.25rem 1.25rem !important;
          background: #060b17 !important;
        }

        #n8n-chat-bubble [class*="n8n-chat-ui-header-title"] {
          font-weight: 700 !important;
          letter-spacing: -0.02em !important;
          font-size: 1.15rem !important;
          color: #ffffff !important;
        }

        #n8n-chat-bubble [class*="n8n-chat-ui-header-subtitle"] {
          color: #008DE0 !important;
          font-size: 0.75rem !important;
          opacity: 0.9;
          font-weight: 500 !important;
        }

        /* Glassmorphism Input Field - Formato de Pílula */
        div#n8n-chat-bubble [class*="footer"] form,
        div#n8n-chat-bubble [class*="footer"] > div {
          background: rgba(255, 255, 255, 0.15) !important;
          border-radius: 9999px !important;
          margin: 0 auto 1.5rem auto !important;
          padding: 2px 45px 0 1.25rem !important;
          border: 1px solid rgba(255, 255, 255, 0.15) !important;
          transition: all 0.3s ease;
          min-height: 44px !important;
          height: 44px !important;
          display: flex !important;
          align-items: center !important;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3) !important;
          width: 90% !important;
          box-sizing: border-box !important;
          position: relative !important;
          overflow: visible !important;
        }

        #n8n-chat-bubble footer,
        #n8n-chat-bubble [class*="footer"],
        #n8n-chat-bubble [class*="n8n-chat-ui-footer"] {
          padding: 1rem 1.25rem !important;
          background-color: #060b17 !important;
          background: #060b17 !important;
          border: none !important;
          box-shadow: none !important;
          display: flex !important;
          justify-content: center !important;
        }

        #n8n-chat-bubble [class*="n8n-chat-ui-input-container"]:focus-within {
          background-color: #1a202c !important;
          border-color: #008DE0 !important;
          box-shadow: 0 0 25px rgba(0, 141, 224, 0.2) !important;
        }

        #n8n-chat-bubble textarea {
          background-color: transparent !important;
          color: #ffffff !important;
          padding: 11px 0 0 0 !important;
          font-size: 0.85rem !important;
          height: 44px !important;
          line-height: 20px !important;
          text-align: left !important;
          resize: none !important;
          overflow-y: hidden !important;
          margin: 0 !important;
          flex: 1 !important;
          display: block !important;
          box-sizing: border-box !important;
        }

        #n8n-chat-bubble textarea::placeholder {
          color: rgba(255, 255, 255, 0.3) !important;
          line-height: 20px !important;
        }

        /* Message Bubbles Refinement */
        #n8n-chat-bubble [class*="n8n-chat-ui-message"] {
          border-radius: 1.25rem !important;
          padding: 0.85rem 1.1rem !important;
          line-height: 1.5 !important;
          max-width: 85% !important;
          font-weight: 400 !important;
        }

        #n8n-chat-bubble [class*="n8n-chat-ui-message-bot"] {
          border-bottom-left-radius: 0.25rem !important;
          background: #1a202c !important;
          color: #e2e8f0 !important;
        }

        #n8n-chat-bubble [class*="n8n-chat-ui-message-user"] {
          border-bottom-right-radius: 0.25rem !important;
          background: #008DE0 !important;
          color: #ffffff !important;
          font-weight: 600 !important;
        }

        /* Botão de Enviar na Pílula - Estados Dinâmicos */
        #n8n-chat-bubble [class*="footer"] button,
        #n8n-chat-bubble [class*="send"] {
          position: absolute !important;
          right: 12px !important;
          top: 50% !important;
          transform: translateY(-50%) !important;
          border-radius: 50% !important;
          width: 26px !important;
          height: 26px !important;
          min-width: 26px !important;
          min-height: 26px !important;
          padding: 0 !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          border: none !important;
          z-index: 99 !important;
          transition: all 0.2s ease !important;
          margin: 0 !important;
        }

        /* Estado Desativado (Vazio) */
        #n8n-chat-bubble [class*="send"]:disabled,
        #n8n-chat-bubble [class*="send"][disabled] {
          background: #ffffff !important;
          opacity: 0.4 !important;
          cursor: not-allowed !important;
          box-shadow: none !important;
        }

        /* Estado Ativo (Com texto) */
        #n8n-chat-bubble [class*="send"]:not(:disabled) {
          background: #008DE0 !important;
          opacity: 1 !important;
          cursor: pointer !important;
          box-shadow: 0 2px 8px rgba(0, 141, 224, 0.3) !important;
        }

        #n8n-chat-bubble [class*="send"] svg {
          width: 14px !important;
          height: 14px !important;
          color: #060b17 !important;
          transition: transform 0.2s ease !important;
        }

        #n8n-chat-bubble [class*="send"]:not(:disabled):hover {
          transform: translateY(-50%) scale(1.1) !important;
        }


        /* Custom Scrollbar */
        #n8n-chat-bubble [class*="n8n-chat-ui-messages-list"]::-webkit-scrollbar {
          width: 4px;
        }
        #n8n-chat-bubble [class*="n8n-chat-ui-messages-list"]::-webkit-scrollbar-track {
          background: transparent;
        }
        #n8n-chat-bubble [class*="n8n-chat-ui-messages-list"]::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }

        /* No editor de sites no celular, o lugar do balão é do botão "Novo post" do editor. */
        body:has(.sbe-phone) #n8n-chat-bubble {
          display: none !important;
        }

        /* Balão arrastável: anda suave ao soltar; escondido numa borda, fica mais apagado até tocar. */
        #n8n-chat-bubble .chat-window-wrapper {
          transition: right 0.25s ease, bottom 0.25s ease, opacity 0.2s ease;
        }
        #n8n-chat-bubble .chat-window-wrapper.atlas-chat-dragging {
          transition: none;
        }
        #n8n-chat-bubble .chat-window-toggle {
          touch-action: none;
          cursor: grab;
        }
        #n8n-chat-bubble .atlas-chat-dragging .chat-window-toggle {
          cursor: grabbing;
        }
        #n8n-chat-bubble .chat-window-wrapper.atlas-chat-docked {
          opacity: 0.75;
        }
        #n8n-chat-bubble .chat-window-wrapper.atlas-chat-docked:hover {
          opacity: 1;
        }
        @media (prefers-reduced-motion: reduce) {
          #n8n-chat-bubble .chat-window-wrapper {
            transition: none;
          }
        }

      `}</style>
      <div id="n8n-chat-bubble" />
    </>
  );
}
