import { z } from "zod";
import { ELEMENT_PATH } from "./style.js";

/** Efeito de entrada: roda uma vez, quando o item aparece na tela ao rolar. */
export const ENTER_EFFECTS = [
  "fadeIn",
  "fadeInUp",
  "fadeInDown",
  "fadeInLeft",
  "fadeInRight",
  "zoomIn",
  "rotateIn",
  "slideInUp",
  "pulse",
  "bounceIn",
  "bounceInLeft",
  "bounceInRight",
] as const;
export type EnterEffect = (typeof ENTER_EFFECTS)[number];

/** Entrada de uma tela específica: um efeito, ou `"none"` para desligar nela. */
export const ENTER_SCREEN_VALUES = ["none", ...ENTER_EFFECTS] as const;
export type EnterScreen = (typeof ENTER_SCREEN_VALUES)[number];

/** Efeito ao passar o mouse. */
export const HOVER_EFFECTS = [
  "pop",
  "grow",
  "shrink",
  "lift",
  "shadow",
  "brighten",
  "dim",
  "rotate",
  "push",
  "hang",
  "pulse",
  "tilt",
  "reveal",
] as const;
export type HoverEffect = (typeof HOVER_EFFECTS)[number];

export const ENTER_LABELS: Record<EnterEffect, string> = {
  bounceIn: "Quicar",
  bounceInLeft: "Quicar da esquerda",
  bounceInRight: "Quicar da direita",
  fadeIn: "Aparecer",
  fadeInDown: "Descer suave",
  fadeInLeft: "Vir da esquerda",
  fadeInRight: "Vir da direita",
  fadeInUp: "Subir suave",
  pulse: "Pulsar",
  rotateIn: "Girar ao entrar",
  slideInUp: "Deslizar de baixo",
  zoomIn: "Zoom",
};

export const HOVER_LABELS: Record<HoverEffect, string> = {
  brighten: "Clarear",
  dim: "Esmaecer",
  grow: "Crescer",
  hang: "Balançar",
  lift: "Subir",
  pop: "Pulsar",
  pulse: "Pulsar sem parar",
  push: "Empurrar",
  reveal: "Revelar texto",
  rotate: "Girar",
  shadow: "Sombra",
  shrink: "Encolher",
  tilt: "Inclinar (3D)",
};

/** Inclinação 3D (`hover: "tilt"`): grau máximo (padrão e limites) e se há reflexo de luz seguindo o ponteiro. */
export const TILT = { default: 8, max: 20, min: 1 } as const;

/** Duração padrão do hover (ms) e limites do controle. */
export const HOVER_MS = { default: 300, max: 2000, min: 50 } as const;

/**
 * Efeitos de um item. A chave do mapa `Block.fx` é o caminho do elemento dentro do bloco
 * (`""` = o bloco inteiro, senão o mesmo `nth-child` de `ELEMENT_PATH`).
 */
export interface Fx {
  /** Conta os números do item de 0 até o valor final ao aparecer. */
  count?: boolean;
  /** Atraso da entrada, em ms. */
  delay?: number;
  /** Aplica o efeito a cada filho direto (cartões, ícones…), não ao item inteiro. */
  each?: boolean;
  enter?: EnterEffect;
  /** Entrada só no celular (≤ 767px); vazio herda a do tablet e, na falta dela, a do computador. `"none"` desliga. */
  enterMobile?: EnterScreen;
  /** Entrada no tablet (768–1024px); vazio herda a do computador. `"none"` desliga. */
  enterTablet?: EnterScreen;
  /** Duração da entrada, em ms (padrão 800). O Elementor usa 1250. */
  enterMs?: number;
  hover?: HoverEffect;
  /**
   * Com `enter: "pulse"`: pulsa sem parar (escala 1 → 1,1 em 0,7 s, `alternate infinite`, como o `.pulse` do Elementor),
   * começando assim que a página carrega, sem esperar entrar na tela. Sem efeito com outras entradas.
   */
  loop?: boolean;
  /** Duração do efeito de hover, em ms (padrão `HOVER_MS.default`). */
  hoverMs?: number;
  /** Segue o mouse: −10..10 (0 = desligado). Positivo acompanha o ponteiro, negativo vai ao contrário. */
  mouse?: number;
  /** Parallax na rolagem: −10..10 (0 = desligado). Positivo atrasa o item, negativo adianta. */
  parallax?: number;
  /** Telas em que o parallax se move: `"all"` (padrão) ou só `"desktop"` (acima de 1024px, como o "Motion Effects" do Elementor). */
  parallaxScreens?: "all" | "desktop";
  /** Com `each`: soma esse atraso (ms) a cada filho seguinte, para os itens entrarem em sequência. */
  stagger?: number;
  /** Com `hover: "tilt"`: reflexo de luz (até 15% de branco) que acompanha o ponteiro. */
  tiltGlare?: boolean;
  /** Com `hover: "tilt"`: inclinação máxima em graus (`TILT.min`..`TILT.max`, padrão `TILT.default`). */
  tiltMax?: number;
}

export const fxSchema: z.ZodType<Fx> = z.object({
  count: z.boolean().optional(),
  delay: z.number().min(0).max(3000).optional(),
  each: z.boolean().optional(),
  enter: z.enum(ENTER_EFFECTS).optional(),
  enterMobile: z.enum(ENTER_SCREEN_VALUES).optional(),
  enterMs: z.number().min(200).max(3000).optional(),
  enterTablet: z.enum(ENTER_SCREEN_VALUES).optional(),
  hover: z.enum(HOVER_EFFECTS).optional(),
  hoverMs: z.number().min(HOVER_MS.min).max(HOVER_MS.max).optional(),
  loop: z.boolean().optional(),
  mouse: z.number().min(-10).max(10).optional(),
  parallax: z.number().min(-10).max(10).optional(),
  parallaxScreens: z.enum(["all", "desktop"]).optional(),
  stagger: z.number().min(0).max(1000).optional(),
  tiltGlare: z.boolean().optional(),
  tiltMax: z.number().min(TILT.min).max(TILT.max).optional(),
});

export const fxMapSchema = z
  .record(fxSchema)
  .refine(
    o => Object.keys(o).every(k => k === "" || ELEMENT_PATH.test(k)),
    "Caminho inválido"
  );

const isOn = (e: EnterScreen | undefined): e is EnterEffect =>
  !!e && e !== "none";

export const hasFx = (fx: Fx | undefined): fx is Fx =>
  !!fx &&
  (!!fx.enter ||
    isOn(fx.enterTablet) ||
    isOn(fx.enterMobile) ||
    !!fx.hover ||
    !!fx.count ||
    (fx.parallax ?? 0) !== 0 ||
    (fx.mouse ?? 0) !== 0);

/** Só os campos conhecidos e válidos — vale também para dado salvo antes da validação. */
export function cleanFx(fx: Fx | undefined): Fx | undefined {
  const parsed = fxSchema.safeParse(fx ?? {});
  if (!parsed.success) return undefined;
  const out = parsed.data;
  return hasFx(out) ? out : undefined;
}

/**
 * Entradas feitas só de `@keyframes` (em `styles.ts`): `pulse` não esconde nada; as `bounce*` ficam invisíveis até
 * entrar (`opacity:0`) e usam as propriedades `scale`/`translate` (como o resto), com `backwards` para o item
 * voltar ao estilo natural no fim, sem prender nenhum valor.
 */
type AnimatedEnter = "pulse" | "bounceIn" | "bounceInLeft" | "bounceInRight";
const ANIMATED: Record<AnimatedEnter, string> = {
  bounceIn: "sb-fx-bounceIn 1s cubic-bezier(.215,.61,.355,1) {d}ms backwards",
  bounceInLeft:
    "sb-fx-bounceInLeft 1s cubic-bezier(.215,.61,.355,1) {d}ms backwards",
  bounceInRight:
    "sb-fx-bounceInRight 1s cubic-bezier(.215,.61,.355,1) {d}ms backwards",
  pulse: "sb-fx-pulse 1s ease-in-out {d}ms both",
};
const isAnimated = (e: EnterEffect): e is AnimatedEnter => e in ANIMATED;

/**
 * Estado inicial de cada entrada (declarações completas). `pulse` (animate.css) não tem estado inicial: o item
 * já está visível e só pulsa uma vez (1 → 1,05 → 1 em 1 s) quando entra na tela. `slideInUp` não tem fade: só desliza de baixo
 * (100% da altura do próprio item) e fica invisível até começar, como no Elementor.
 */
const ENTER_FROM: Record<Exclude<EnterEffect, AnimatedEnter>, string> = {
  fadeIn: "opacity:0",
  fadeInDown: "opacity:0;transform:translateY(-40px)",
  fadeInLeft: "opacity:0;transform:translateX(-60px)",
  fadeInRight: "opacity:0;transform:translateX(60px)",
  fadeInUp: "opacity:0;transform:translateY(40px)",
  rotateIn: "opacity:0;transform:rotate(-200deg)",
  slideInUp: "visibility:hidden;transform:translate3d(0,100%,0)",
  zoomIn: "opacity:0;transform:scale(.6)",
};

/**
 * Hover que é transição: propriedade animada e o valor sob o mouse. Propriedades próprias (`scale`,
 * `translate`, `rotate`) para não brigar com o `transform` do próprio item. `pop` é animação.
 */
const HOVER_TO: Record<
  Exclude<HoverEffect, "pop" | "push" | "hang" | "pulse" | "tilt" | "reveal">,
  [string, string]
> = {
  brighten: ["filter", "brightness(1.15)"],
  dim: ["opacity", ".7"],
  grow: ["scale", "1.08"],
  lift: ["translate", "0 -6px"],
  rotate: ["rotate", "3deg"],
  shadow: ["box-shadow", "0 14px 32px rgba(0,0,0,.28)"],
  shrink: ["scale", ".9"],
};

/** Texto de apoio de um cartão (resumo, lista, botão): o que "Revelar texto" esconde. Título e mídia ficam. */
const REVEAL_DETAIL =
  ":is(p,ul,ol,blockquote,small,time,figcaption,button,[class*=btn],[class*=sum],[class*=excerpt],[class*=desc])" +
  ":not(:is(h1,h2,h3,h4,h5,h6,[class*=title]) *,[class*=title],:has(h1,h2,h3,h4,h5,h6,img,picture,video,iframe))";

/**
 * `hover: "reveal"` (cartão de post do Elementor): parado, o cartão mostra só o título; ao passar o mouse a foto
 * escurece e o resumo/botão abre embaixo do título, empurrando-o para cima. Só em tela com mouse (`hover:hover`):
 * no celular o texto fica sempre à mostra. Com o foco dentro (teclado) também abre.
 */
function revealCss(sel: string, ms: number): string {
  const detail = `${sel} ${REVEAL_DETAIL}`;
  const media = `${sel} :is(img,video,picture,.sb-img-empty)`;
  const open = (d: string) => `${sel}:hover ${d},${sel}:focus-within ${d}`;
  return (
    "@media (hover:hover){" +
    `${detail}{max-height:0;opacity:0;overflow:hidden;transition:max-height ${ms}ms ease,opacity ${ms}ms ease}` +
    `${open(REVEAL_DETAIL)}{max-height:20em;opacity:1}` +
    `${media}{transition:filter ${ms}ms ease,transform .5s ease}` +
    `${open(":is(img,video,picture,.sb-img-empty)")}{filter:brightness(.55)}` +
    "}"
  );
}

function targetSelector(blockId: string, path: string): string {
  const id = blockId.replace(/["<>\\]/g, "");
  const nth = path
    ? path
        .split(".")
        .map(n => `>:nth-child(${Number(n)})`)
        .join("")
    : "";
  return `[data-block-id="${id}"]${nth}`;
}

/**
 * CSS dos efeitos de um bloco. O estado inicial da entrada só vale com `.sb-js` (a classe que o
 * script de efeitos põe na raiz): sem JS o conteúdo aparece normalmente. `edit` (o canvas do editor, que roda o
 * script só para os carrosséis e por isso também tem `.sb-js`) deixa a entrada e o pulso de fora: tudo parado e visível.
 * `scale` e `translate` (propriedades próprias) evitam brigar com o `transform` do próprio item.
 */
export function fxCss(
  blockId: string,
  fx: Record<string, Fx> | undefined,
  edit = false
): string {
  if (!fx) return "";
  let css = "";
  for (const [path, raw] of Object.entries(fx)) {
    const f = path === "" || ELEMENT_PATH.test(path) ? cleanFx(raw) : undefined;
    if (!f) continue;
    const sel = targetSelector(blockId, path) + (f.each ? ">*" : "");
    const transitions: string[] = [];
    const d = Math.round(f.delay ?? 0);
    const em = f.enterMs ? `${Math.round(f.enterMs)}ms` : ".8s";
    // Parallax só no desktop: abaixo de 1025px o `translate` volta a zero (vence o `--sb-py` que o script grava inline).
    if (f.parallax && f.parallaxScreens === "desktop")
      css += `@media (max-width:1024px){${sel}{translate:none!important}}`;
    const stagger = f.each ? Math.round(f.stagger ?? 0) : 0;
    const NO_MOTION = "prefers-reduced-motion:no-preference";
    const parent = sel.slice(0, -2);
    let transitionEffect: EnterEffect | undefined;
    /** CSS da entrada `eff`; `mq` restringe a uma faixa de tela (vazio = todas). */
    const enterCss = (eff: EnterEffect, mq: string): string => {
      const media = `@media (${NO_MOTION})${mq ? ` and ${mq}` : ""}`;
      let out = "";
      if (eff === "pulse" && f.loop) {
        // Pulso infinito: não espera `.sb-in` e roda enquanto a página estiver aberta.
        out += `${media}{.sb-js ${sel}{animation:sb-fx-pulse-loop .7s ease-in-out ${d}ms infinite alternate}}`;
      } else if (isAnimated(eff)) {
        const anim = ANIMATED[eff].replace("{d}", String(d));
        if (eff !== "pulse")
          out += `${media}{.sb-js ${sel}:not(.sb-in){opacity:0}}`;
        out += `${media}{.sb-js ${sel}.sb-in{animation:${anim}}}`;
        // Entrada em sequência: o n-ésimo filho espera `stagger` ms a mais que o anterior (até 12 itens).
        if (stagger > 0)
          for (let n = 2; n <= 12; n++)
            out += `${media}{.sb-js ${parent}>:nth-child(${n}).sb-in{animation-delay:${d + (n - 1) * stagger}ms}}`;
      } else {
        transitionEffect ??= eff;
        out += `${media}{.sb-js ${sel}:not(.sb-in){${ENTER_FROM[eff]}}}`;
      }
      return out;
    };
    const tablet = isOn(f.enterTablet)
      ? f.enterTablet
      : f.enterTablet === "none"
        ? undefined
        : f.enter;
    const mobile = isOn(f.enterMobile)
      ? f.enterMobile
      : f.enterMobile === "none"
        ? undefined
        : f.enterTablet
          ? tablet
          : f.enter;
    // No editor (`edit`) não entra nenhum dos dois: sem entrada nem pulso.
    if (!edit && f.enterTablet === undefined && f.enterMobile === undefined) {
      // Sem valores por tela: a mesma entrada em todas (caminho original, sem media query de largura).
      if (f.enter) css += enterCss(f.enter, "");
    } else if (!edit) {
      const screens: [EnterEffect | undefined, string][] = [
        [f.enter, "(min-width:1025px)"],
        [tablet, "(min-width:768px) and (max-width:1024px)"],
        [mobile, "(max-width:767px)"],
      ];
      for (const [eff, mq] of screens) if (eff) css += enterCss(eff, mq);
    }
    if (transitionEffect) {
      if (transitionEffect !== "slideInUp")
        transitions.push(`opacity ${em} ease ${d}ms`);
      transitions.push(`transform ${em} ease ${d}ms`);
    }
    const ms = Math.round(f.hoverMs ?? HOVER_MS.default);
    const hoverTo =
      f.hover &&
      f.hover !== "pop" &&
      f.hover !== "push" &&
      f.hover !== "hang" &&
      f.hover !== "pulse" &&
      f.hover !== "tilt" &&
      f.hover !== "reveal"
        ? HOVER_TO[f.hover]
        : null;
    const hoverTransition = hoverTo ? `${hoverTo[0]} ${ms}ms ease` : "";
    if (hoverTo) {
      transitions.push(hoverTransition);
      css += `${sel}:hover{${hoverTo[0]}:${hoverTo[1]}}`;
    }
    // `pop` e `push` são animações (sobe/desce e volta), não transições.
    if (f.hover === "pop" || f.hover === "push")
      css += `${sel}:hover{animation:sb-fx-${f.hover} ${ms}ms}`;
    // `hang` (Elementor): afunda 8px em .3s e depois balança sem parar, com .3s de atraso.
    if (f.hover === "hang")
      css += `@media (prefers-reduced-motion:no-preference){${sel}:hover{animation:sb-fx-hang-sink .3s ease-out 1 forwards,sb-fx-hang 1.5s ease-in-out .3s infinite alternate}}`;
    // `pulse` (Elementor `elementor-animation-pulse`): 1 → 1,1 → 0,9 em 1 s, sem parar, enquanto o mouse está em cima.
    if (f.hover === "pulse")
      css += `@media (prefers-reduced-motion:no-preference){${sel}:hover{animation:sb-fx-hover-pulse 1s linear infinite}}`;
    if (f.hover === "reveal") css += revealCss(sel, ms);
    if (transitions.length)
      css += `${sel}{transition:${transitions.join(",")}}`;
    if (transitionEffect && stagger > 0) {
      const rest = hoverTransition ? `,${hoverTransition}` : "";
      const fade =
        transitionEffect === "slideInUp" ? "" : `opacity ${em} ease {}ms,`;
      for (let n = 2; n <= 12; n++) {
        const dn = d + (n - 1) * stagger;
        css += `${parent}>:nth-child(${n}){transition:${fade.replace("{}", String(dn))}transform ${em} ease ${dn}ms${rest}}`;
      }
    }
  }
  return css;
}

/** O que o script de efeitos precisa saber: caminho, entrada, contador, parallax e seguir o mouse. */
export interface FxRuntimeEntry {
  c?: 1;
  e?: 1;
  each?: 1;
  /** Reflexo da inclinação 3D. */
  g?: 1;
  m?: number;
  p: string;
  s?: number;
  /** Inclinação 3D: grau máximo. */
  t?: number;
}

export function fxRuntimeData(
  fx: Record<string, Fx> | undefined
): FxRuntimeEntry[] {
  if (!fx) return [];
  const out: FxRuntimeEntry[] = [];
  for (const [path, raw] of Object.entries(fx)) {
    const f = path === "" || ELEMENT_PATH.test(path) ? cleanFx(raw) : undefined;
    if (!f) continue;
    const entry: FxRuntimeEntry = { p: path };
    if (f.enter || isOn(f.enterTablet) || isOn(f.enterMobile)) entry.e = 1;
    if (f.count) entry.c = 1;
    if (f.parallax) entry.s = f.parallax;
    if (f.mouse) entry.m = f.mouse;
    if (f.each) entry.each = 1;
    if (f.hover === "tilt") {
      entry.t = f.tiltMax ?? TILT.default;
      if (f.tiltGlare) entry.g = 1;
    }
    if (entry.e || entry.c || entry.s || entry.m || entry.t) out.push(entry);
  }
  return out;
}
