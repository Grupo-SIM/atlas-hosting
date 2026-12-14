"use client";

import { MousePointer2 } from "lucide-react";
import {
  type Ref,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { flushSync } from "react-dom";

/** Uma alteração da IA para encenar na prévia. `apply` mostra o site já com ela. */
export interface AiCursorStep {
  apply: () => void;
  blockId?: string;
  tool?: string;
}

export interface AiCursorsHandle {
  /** Espera as alterações na fila terminarem de aparecer. */
  drain: () => Promise<void>;
  enqueue: (step: AiCursorStep) => void;
}

/** Um cursor por tipo de tarefa. Os nomes dizem o que está sendo feito: quem trabalha é uma IA só. */
const CURSORS = [
  { color: "#6496ff", id: "layout", name: "Layout", rest: [0.12, 0.2] },
  { color: "#ffaf3c", id: "text", name: "Textos", rest: [0.62, 0.16] },
  { color: "#eaabbd", id: "color", name: "Cores", rest: [0.7, 0.62] },
  { color: "#a1dece", id: "motion", name: "Movimento", rest: [0.22, 0.7] },
] as const;
type CursorId = (typeof CURSORS)[number]["id"];

const CURSOR_OF: Record<string, CursorId> = {
  definir_estilo: "color",
  definir_linguagem: "text",
  editar_secao: "text",
  editar_site: "text",
  editar_tema: "color",
  efeitos: "motion",
  trocar_trecho: "text",
};
/** Bloco que nasce com a alteração: a moldura é "desenhada" e ele aparece dentro dela. */
const CREATES = new Set(["criar_secao", "duplicar_bloco"]);
/** Bloco que some com a alteração: apaga antes de aplicar. */
const REMOVES = new Set(["remover_bloco"]);
/** Depois que a pessoa rola a prévia, ela manda na rolagem por este tempo. */
const USER_SCROLL_MS = 5000;

const EASE = "cubic-bezier(.3,0,.15,1)";
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

interface Point {
  x: number;
  y: number;
}
interface Box extends Point {
  h: number;
  w: number;
}

/**
 * Cursores que "montam" a página na prévia enquanto a IA trabalha (como no Figma). Cada alteração entra numa fila: o
 * cursor da tarefa vai até o bloco, desenha a moldura e só então a alteração aparece. É só visual: o site já foi salvo
 * por quem chama, e com a aba escondida, a prévia fechada ou "reduzir movimento" a alteração entra direto.
 */
export default function AiCursors({
  active,
  frameRef,
  ref,
  stageRef,
}: {
  /** A IA começou a montar a página: os cursores aparecem e passeiam entre uma alteração e outra. */
  active: boolean;
  /** Elemento onde o site é desenhado. */
  frameRef: RefObject<HTMLDivElement | null>;
  ref: Ref<AiCursorsHandle>;
  /** Área com rolagem em volta do site. */
  stageRef: RefObject<HTMLDivElement | null>;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<CursorId, HTMLDivElement>());
  const at = useRef(new Map<CursorId, Point>());
  const queue = useRef<AiCursorStep[]>([]);
  const running = useRef<Promise<void> | null>(null);
  const draining = useRef(false);
  /** Cursor que está aplicando uma alteração agora: os outros continuam passeando. */
  const acting = useRef<CursorId | null>(null);
  const userScrolled = useRef(Number.NEGATIVE_INFINITY);

  const canAnimate = () =>
    !document.hidden &&
    Boolean(layerRef.current?.offsetParent) &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Retângulo de um elemento em px da camada dos cursores (que não leva o zoom do site). */
  const boxOf = (el: Element): Box | null => {
    const layer = layerRef.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!layer || r.width < 1 || r.height < 1) return null;
    return {
      h: r.height,
      w: r.width,
      x: r.left - layer.left,
      y: r.top - layer.top,
    };
  };

  /** Parte do site que está na tela, em px da camada. */
  const visible = (): Box | null => {
    const stage = stageRef.current && boxOf(stageRef.current);
    const layer = layerRef.current;
    if (!(stage && layer)) return null;
    const x = Math.max(0, stage.x);
    const y = Math.max(0, stage.y);
    return {
      h: Math.max(1, Math.min(layer.offsetHeight, stage.y + stage.h) - y),
      w: Math.max(1, Math.min(layer.offsetWidth, stage.x + stage.w) - x),
      x,
      y,
    };
  };

  const blockEl = (id?: string) =>
    id
      ? (frameRef.current?.querySelector<HTMLElement>(
          `[data-block-id="${CSS.escape(id)}"]`
        ) ?? null)
      : null;

  /** Anima e espera, mesmo que o navegador pause a animação (aba escondida no meio). */
  const run = async (
    el: Element | null | undefined,
    frames: Keyframe[],
    duration: number,
    easing = EASE
  ) => {
    if (!el) return;
    const animation = el.animate(frames, { duration, easing, fill: "both" });
    await Promise.race([
      animation.finished.catch(() => {}),
      sleep(duration + 150),
    ]);
    animation.cancel();
  };

  const place = (id: CursorId, p: Point) => {
    at.current.set(id, p);
    const el = els.current.get(id);
    if (el) el.style.transform = `translate(${p.x}px,${p.y}px)`;
  };

  /** Leva o cursor até o ponto, numa curva leve quando a viagem é longa. */
  const fly = async (id: CursorId, to: Point, speed = 1, straight = false) => {
    const el = els.current.get(id);
    // De onde ele está desenhado agora: um passeio pode estar no meio do caminho.
    const from = (el && boxOf(el)) ?? at.current.get(id) ?? to;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (!el || distance < 2) return place(id, to);
    const bend = straight ? 0 : Math.min(0.16, distance / 4000);
    const frames = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      const arc = Math.sin(Math.PI * t) * bend;
      return {
        transform: `translate(${from.x + dx * t - dy * arc}px,${from.y + dy * t + dx * arc}px)`,
      };
    });
    for (const old of el.getAnimations()) old.cancel();
    place(id, to);
    await run(el, frames, Math.min(850, 320 + distance * 0.7) * speed);
  };

  /** Traz o bloco para a tela, a menos que a pessoa esteja rolando a prévia. */
  const reveal = async (el: Element) => {
    const stage = stageRef.current;
    if (!stage || performance.now() - userScrolled.current < USER_SCROLL_MS)
      return;
    const s = stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const top = r.top - s.top;
    if (top >= 20 && (r.bottom <= s.bottom || top < s.height * 0.35)) return;
    stage.scrollTo({
      behavior: "smooth",
      top: stage.scrollTop + top - Math.min(120, s.height * 0.2),
    });
    await sleep(380);
  };

  const outline = (box: Box | null, color = "") => {
    const el = outlineRef.current;
    if (!el) return;
    el.style.opacity = box ? "1" : "0";
    if (!box) return;
    el.style.borderColor = color;
    el.style.transform = `translate(${box.x}px,${box.y}px)`;
    el.style.width = `${box.w}px`;
    el.style.height = `${box.h}px`;
  };

  /** Canto de baixo do bloco, sem sair da parte que está na tela. */
  const corner = (box: Box): Point => {
    const v = visible();
    return {
      x: Math.min(box.x + box.w, (v ? v.x + v.w : box.x + box.w) - 90),
      y: Math.min(box.y + box.h, v ? v.y + v.h - 44 : box.y + box.h),
    };
  };

  const perform = async (step: AiCursorStep) => {
    if (!canAnimate()) return step.apply();
    const tool = step.tool ?? "";
    const id = CURSOR_OF[tool] ?? "layout";
    acting.current = id;
    const color = CURSORS.find(c => c.id === id)?.color;
    const waiting = queue.current.length;
    const speed = draining.current || waiting > 6 ? 0.5 : waiting > 2 ? 0.7 : 1;

    if (CREATES.has(tool)) {
      flushSync(step.apply);
      const el = blockEl(step.blockId);
      if (!el) return;
      // Segura o bloco invisível até o cursor chegar.
      const hold = el.animate([{ opacity: 0 }, { opacity: 0 }], {
        duration: 4000,
      });
      await reveal(el);
      const start = boxOf(el);
      if (start) await fly(id, { x: start.x, y: start.y }, speed);
      const box = boxOf(el); // a rolagem ou uma imagem pode ter mudado o lugar
      hold.cancel();
      if (!box) return;
      outline(box, color);
      const clip = [
        { clipPath: "inset(0 100% 100% 0)", opacity: 0.2 },
        { clipPath: "inset(0 0 0 0)", opacity: 1 },
      ];
      const size = { height: `${box.h}px`, width: `${box.w}px` };
      const duration = 620 * speed;
      await Promise.all([
        fly(id, corner(box), speed, true),
        run(
          outlineRef.current,
          [{ height: "0px", width: "0px" }, size],
          duration
        ),
        run(el, clip, duration),
      ]);
      await sleep(90 * speed);
      return outline(null);
    }

    const el = blockEl(step.blockId);
    if (el) await reveal(el);
    const box = el && boxOf(el);
    if (!(el && box)) {
      // Tema, nome e menu valem para a página toda: o cursor age no meio do que está na tela.
      const v = visible();
      if (v) await fly(id, { x: v.x + v.w * 0.45, y: v.y + v.h * 0.4 }, speed);
      flushSync(step.apply);
      return run(
        frameRef.current,
        [{ opacity: 0.55 }, { opacity: 1 }],
        380 * speed
      );
    }
    const v = visible();
    await fly(
      id,
      {
        x: box.x + box.w * 0.3,
        y: Math.min(
          box.y + box.h * 0.4,
          v ? v.y + v.h * 0.7 : Number.POSITIVE_INFINITY
        ),
      },
      speed
    );
    outline(box, color);
    if (REMOVES.has(tool))
      await run(el, [{ opacity: 1 }, { opacity: 0 }], 260 * speed);
    flushSync(step.apply);
    const after = blockEl(step.blockId);
    const next = after && boxOf(after);
    if (!(after && next)) return outline(null);
    outline(next, color);
    await run(after, [{ opacity: 0.35 }, { opacity: 1 }], 380 * speed);
    outline(null);
  };

  const start = () => {
    if (running.current) return;
    running.current = (async () => {
      for (
        let step = queue.current.shift();
        step;
        step = queue.current.shift()
      ) {
        try {
          await perform(step);
        } catch (error) {
          // A encenação nunca pode esconder uma alteração.
          console.error("[Atlas IA] cursores", error);
          outline(null);
          step.apply();
        }
      }
    })().finally(() => {
      running.current = null;
      acting.current = null;
    });
  };

  useImperativeHandle(ref, () => ({
    drain: async () => {
      draining.current = true;
      while (running.current) await running.current;
      draining.current = false;
    },
    enqueue: step => {
      queue.current.push(step);
      start();
    },
  }));

  // A pessoa rolou a prévia: não brigar com ela.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const mark = () => {
      userScrolled.current = performance.now();
    };
    const options = { passive: true } as const;
    stage.addEventListener("wheel", mark, options);
    stage.addEventListener("touchmove", mark, options);
    stage.addEventListener("pointerdown", mark, options);
    return () => {
      stage.removeEventListener("wheel", mark);
      stage.removeEventListener("touchmove", mark);
      stage.removeEventListener("pointerdown", mark);
    };
  }, [stageRef]);

  // Enquanto a IA trabalha, os cursores livres passeiam pela parte do site que está na tela.
  useEffect(() => {
    if (!active) return;
    const spot = (x: number, y: number): Point | null => {
      const v = visible();
      return v && { x: v.x + v.w * x, y: v.y + v.h * y };
    };
    for (const c of CURSORS) {
      if (c.id === acting.current) continue;
      const p = spot(c.rest[0], c.rest[1]);
      if (p) place(c.id, p);
    }
    let turn = 0;
    const timer = setInterval(() => {
      if (!canAnimate()) return;
      const free = CURSORS.filter(c => c.id !== acting.current);
      const v = visible();
      // Primeiro quem ficou para trás quando a prévia rolou.
      const lost = free.find(c => {
        const p = at.current.get(c.id);
        return v && p && (p.y < v.y || p.y > v.y + v.h - 20);
      });
      const c = lost ?? free[turn++ % free.length];
      const p = spot(0.08 + Math.random() * 0.74, 0.1 + Math.random() * 0.72);
      if (c && p) void fly(c.id, p, 1.5);
    }, 550);
    return () => clearInterval(timer);
  }, [active]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-500 motion-reduce:hidden ${active ? "opacity-100" : "opacity-0"}`}
      ref={layerRef}
    >
      <div
        className="absolute top-0 left-0 border-2 opacity-0 transition-opacity duration-150"
        ref={outlineRef}
      />
      {CURSORS.map(c => (
        <div
          className="absolute top-0 left-0 will-change-transform"
          data-ai-cursor={c.id}
          key={c.id}
          ref={el => {
            if (el) els.current.set(c.id, el);
            else els.current.delete(c.id);
          }}
        >
          <MousePointer2
            className="-mt-1 -ml-1 size-6 drop-shadow-[0_1px_2px_rgba(0,0,0,.6)]"
            color="#fff"
            fill={c.color}
            strokeWidth={1.5}
          />
          <span
            className="absolute top-4 left-4 whitespace-nowrap rounded-[3px] px-1.5 py-0.5 font-medium text-[#141416] text-xs"
            style={{ background: c.color }}
          >
            {c.name}
          </span>
        </div>
      ))}
    </div>
  );
}
