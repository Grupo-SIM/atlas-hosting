import type { Globe, GlobeView, Region } from "./globe";

/**
 * O roteiro do globo pela página (um `requestAnimationFrame` só): onde ele fica, para onde gira, o giro com a mão no
 * hero e o ponto que se solta e pousa no ponto do ".com" da busca de domínio.
 *
 * O globo segue "âncoras" no HTML (`[data-ga="hero"]`, `ia` e `perf`): divs invisíveis com o lugar e o tamanho
 * dele em cada seção. No computador ele viaja de uma à outra (sobe mais devagar que a página e gira até as Américas);
 * no celular cada seção tem o seu, preso à âncora, para nunca passar por cima do texto.
 */

/** Os pontos acesos (cidades com servidores ou clientes). `voa`: o que se solta até a busca. */
export const REGIONS: (Region & { name: string; voa?: boolean })[] = [
  { lat: 47.6, lon: -122.3, name: "Seattle" },
  { lat: 37.8, lon: -122.4, name: "São Francisco" },
  { lat: 34.0, lon: -118.2, name: "Los Angeles" },
  { lat: 32.8, lon: -96.8, name: "Dallas" },
  { lat: 41.9, lon: -87.6, name: "Chicago" },
  { lat: 43.7, lon: -79.4, name: "Toronto" },
  { lat: 40.7, lon: -74.0, name: "Nova York" },
  { lat: 25.8, lon: -80.2, name: "Miami" },
  { lat: 19.4, lon: -99.1, name: "Cidade do México" },
  { lat: 9.0, lon: -79.5, name: "Panamá" },
  { lat: 4.7, lon: -74.1, name: "Bogotá" },
  { lat: -12.0, lon: -77.0, name: "Lima" },
  { lat: -3.1, lon: -60.0, name: "Manaus" },
  { lat: -3.7, lon: -38.5, name: "Fortaleza" },
  { lat: -15.8, lon: -47.9, name: "Brasília" },
  { lat: -23.5, lon: -46.6, name: "São Paulo", voa: true },
  { lat: -30.0, lon: -51.2, name: "Porto Alegre" },
  { lat: -33.4, lon: -70.6, name: "Santiago" },
  { lat: -34.6, lon: -58.4, name: "Buenos Aires" },
  { lat: 38.7, lon: -9.1, name: "Lisboa" },
  { lat: 51.5, lon: -0.1, name: "Londres" },
  { lat: 50.1, lon: 8.7, name: "Frankfurt" },
  { lat: 59.3, lon: 18.1, name: "Estocolmo" },
  { lat: 45.5, lon: 9.2, name: "Milão" },
  { lat: 41.0, lon: 29.0, name: "Istambul" },
  { lat: 14.7, lon: -17.4, name: "Dacar" },
  { lat: 6.5, lon: 3.4, name: "Lagos" },
  { lat: 30.0, lon: 31.2, name: "Cairo" },
  { lat: -1.3, lon: 36.8, name: "Nairóbi" },
  { lat: -26.2, lon: 28.0, name: "Joanesburgo" },
  { lat: 25.2, lon: 55.3, name: "Dubai" },
  { lat: 19.0, lon: 72.8, name: "Mumbai" },
  { lat: 1.35, lon: 103.8, name: "Singapura" },
  { lat: 35.7, lon: 139.7, name: "Tóquio" },
  { lat: -33.9, lon: 151.2, name: "Sydney" },
];

/** O que fica de frente em cada âncora. */
const VIEW = {
  hero: { lat: 16, lon: 6 },
  ia: { lat: 10, lon: -30 },
  perf: { lat: 6, lon: -66 },
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Aproxima `cur` de `target` pelo tempo (independe da taxa de quadros). */
const damp = (cur: number, target: number, dt: number, tau: number) =>
  cur + (target - cur) * (1 - Math.exp(-dt / tau));
/** Ângulo em (-180, 180]. */
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

interface Rect {
  cx: number;
  cy: number;
  d: number;
  /** Largura, topo e pé da âncora (documento). */
  w: number;
  top: number;
  bottom: number;
}

/** Centro e diâmetro da âncora em coordenadas do documento. */
function anchor(el: Element | null, scroll: number): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width) return null;
  return {
    bottom: r.bottom + scroll,
    cx: r.left + r.width / 2,
    cy: r.top + scroll + r.height / 2,
    d: Math.min(r.width, r.height),
    top: r.top + scroll,
    w: r.width,
  };
}

/**
 * No celular o globo tem a largura da âncora, com o topo no topo dela (no hero ele é mais largo que a tela e a
 * caixa é mais baixa que ele: o pé fica cortado, como no modelo). Coordenadas da página, como `anchor`.
 */
function topAligned(a: Rect): Rect {
  return { ...a, cy: a.top + a.w / 2, d: a.w };
}

export interface SceneOptions {
  globe: Globe;
  root: HTMLElement;
  reduced: boolean;
}

/** Liga o roteiro; devolve a função que desliga. */
export function startScene({ globe, root, reduced }: SceneOptions) {
  const heroEl = root.querySelector<HTMLElement>("[data-al-hero]");
  const heroAnchor = root.querySelector('[data-ga="hero"]');
  const iaAnchor = root.querySelector('[data-ga="ia"]');
  const perfAnchor = root.querySelector('[data-ga="perf"]');
  const flyer = root.querySelector<HTMLElement>(".al-voo");
  const target = root.querySelector<HTMLElement>("[data-al-alvo]");
  const domain = root.querySelector<HTMLElement>("[data-al-dominio]");
  const iVoa = REGIONS.findIndex(r => r.voa);

  // Ordem de acender: de oeste para leste.
  const order = REGIONS.map((r, i) => ({ i, lon: r.lon }))
    .sort((a, b) => a.lon - b.lon)
    .map((o, k) => ({ i: o.i, k }));
  let litAt = 0;

  // Estado suavizado do globo (computador).
  const cur = { cx: 0, cy: 0, d: 0, lat: VIEW.hero.lat, lon: VIEW.hero.lon };
  let first = true;

  // Giro com a mão (hero).
  const drag = {
    active: false,
    id: -1,
    lastT: 0,
    lastX: 0,
    lastY: 0,
    lat: 0,
    lon: 0,
    mouse: false,
    vLat: 0,
    vLon: 0,
  };

  let raf = 0;
  let last = performance.now();
  let landed = false;

  const mobile = () => window.innerWidth < 760;

  /** Os globos deste quadro (posição na tela). */
  function views(dt: number, scroll: number): GlobeView[] {
    const vh = window.innerHeight;
    const small = mobile();
    const a0 = anchor(heroAnchor, scroll);
    // Um globo só, que desce do hero até a Performance, com parada no Criador com IA (também no celular).
    const place = (r: Rect | null) => (r && small ? topAligned(r) : r);
    const A = place(a0);
    const I = place(anchor(iaAnchor, scroll));
    const B = place(anchor(perfAnchor, scroll));
    const out: GlobeView[] = [];
    const spinAfter = (s0: number) => ((scroll - s0) / vh) * 24;

    if (!A) return out;
    const end = B ? Math.max(1, B.cy - vh / 2) : vh;
    // Trecho do caminho em que a página está: hero → Criador com IA → Performance.
    const mid = I ? clamp(I.cy - vh / 2, 1, end - 1) : 0;
    const second = I !== null && scroll > mid;
    const from = second ? I : A;
    const to = I && !second ? I : B;
    const viewFrom = second ? VIEW.ia : VIEW.hero;
    const viewTo = I && !second ? VIEW.ia : VIEW.perf;
    const start = second ? mid : 0;
    const stop = I && !second ? mid : end;
    const e = smooth(clamp((scroll - start) / (stop - start)));
    let target: Pick<Rect, "cx" | "cy" | "d">;
    if (to)
      target = {
        cx: lerp(from.cx, to.cx, e),
        cy: lerp(from.cy, to.cy, e),
        d: lerp(from.d, to.d, e),
      };
    else target = from;
    const lat = lerp(viewFrom.lat, viewTo.lat, e) + drag.lat;
    const lon =
      lerp(viewFrom.lon, viewTo.lon, e) +
      drag.lon +
      Math.max(0, spinAfter(end));
    const ty = target.cy - scroll;
    const jump = Math.abs(ty - cur.cy) > vh * 0.9;
    if (first || reduced || jump) {
      Object.assign(cur, { cx: target.cx, cy: ty, d: target.d, lat, lon });
      first = false;
    } else {
      const tau = 0.09;
      cur.cx = damp(cur.cx, target.cx, dt, tau);
      cur.cy = damp(cur.cy, ty, dt, tau);
      cur.d = damp(cur.d, target.d, dt, tau);
      cur.lat = damp(cur.lat, lat, dt, 0.12);
      cur.lon = damp(cur.lon, lon, dt, 0.12);
    }
    // No celular, parado no hero, o pé do globo é cortado pela borda do hero; ao descer o corte se solta.
    const clip =
      small && a0
        ? { bottom: a0.bottom - scroll + (second ? 1 : e) * vh * 3, top: -1e5 }
        : undefined;
    out.push({ ...cur, clip });
    return out;
  }

  /** O ponto que voa do globo até o ponto do ".com". */
  function flight(scroll: number, list: GlobeView[]) {
    if (!(flyer && target && domain) || iVoa < 0) return;
    if (reduced) {
      if (!landed) {
        landed = true;
        domain.dataset.pousou = "1";
      }
      return;
    }
    const vh = window.innerHeight;
    const B = anchor(perfAnchor, scroll);
    const from = list[list.length - 1];
    const tr = target.getBoundingClientRect();
    const tx = tr.left + tr.width / 2;
    const ty = tr.top + tr.height / 2;
    const sStart = (B ? B.cy - vh / 2 : vh) + vh * 0.2;
    let sEnd = ty + scroll - vh * 0.6;
    if (sEnd < sStart + vh * 0.25) sEnd = sStart + vh * 0.25;
    const f = (scroll - sStart) / (sEnd - sStart);
    const flying = f > 0 && f < 1 && Boolean(from);
    globe.setLevel(iVoa, f > 0 ? 0 : level(iVoa));
    if (flying && from) {
      const p = globe.project(iVoa, from);
      const fx = clamp(f * 1.7);
      const x = lerp(p.x, tx, 1 - (1 - fx) ** 3);
      const y = lerp(p.y, ty, f * f);
      flyer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      flyer.dataset.on = "1";
    } else delete flyer.dataset.on;
    const now = f >= 1;
    if (now !== landed) {
      landed = now;
      if (now) domain.dataset.pousou = "1";
      else delete domain.dataset.pousou;
    }
  }

  function level(i: number): number {
    if (!litAt) return 0;
    if (reduced) return 1;
    const k = order.find(o => o.i === i)?.k ?? 0;
    return clamp((performance.now() - litAt - k * 110) / 420);
  }

  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const scroll = window.scrollY;
    const vh = window.innerHeight;

    // Inércia do giro e volta ao zero ao descer.
    if (!drag.active) {
      drag.lon += drag.vLon * dt;
      drag.lat += drag.vLat * dt;
      drag.vLon *= Math.exp(-dt / 0.9);
      drag.vLat *= Math.exp(-dt / 0.6);
      if (scroll > vh * 0.15) {
        drag.lon = damp(wrap(drag.lon), 0, dt, 0.5);
        drag.vLon = 0;
      }
      drag.lat = damp(drag.lat, 0, dt, 1.4);
    }

    if (globe.ready && !litAt) litAt = now;
    for (let i = 0; i < REGIONS.length; i++)
      if (i !== iVoa) globe.setLevel(i, level(i));

    const list = views(dt, scroll);
    flight(scroll, list);
    globe.render(dt, list);
    raf = requestAnimationFrame(frame);
  }

  // ---------- Giro com a mão ----------
  const heroView = () => {
    const vh = window.innerHeight;
    const A = anchor(heroAnchor, window.scrollY);
    if (!A || window.scrollY > vh * 0.6) return null;
    return { cx: cur.cx, cy: cur.cy, d: cur.d };
  };
  const onGlobe = (x: number, y: number) => {
    const v = heroView();
    if (!v) return false;
    return Math.hypot(x - v.cx, y - v.cy) < v.d / 2;
  };
  const interactive = (el: EventTarget | null) =>
    el instanceof Element &&
    Boolean(el.closest("a,button,input,label,[role=button]"));

  function onDown(e: PointerEvent) {
    if (reduced || interactive(e.target) || !onGlobe(e.clientX, e.clientY))
      return;
    drag.active = true;
    drag.id = e.pointerId;
    drag.mouse = e.pointerType === "mouse";
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = performance.now();
    drag.vLon = drag.vLat = 0;
    // Girar o globo não seleciona os textos do hero (o mouse arrastando faria a seleção).
    if (drag.mouse) e.preventDefault();
    window.getSelection()?.removeAllRanges();
    heroEl?.setPointerCapture?.(e.pointerId);
    if (heroEl) heroEl.dataset.grab = "2";
  }
  function onSelectStart(e: Event) {
    if (drag.active) e.preventDefault();
  }
  function onMove(e: PointerEvent) {
    if (!drag.active) {
      if (heroEl && e.pointerType === "mouse") {
        const over = !interactive(e.target) && onGlobe(e.clientX, e.clientY);
        if (over) heroEl.dataset.grab = "1";
        else delete heroEl.dataset.grab;
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    const v = heroView();
    const r = v ? v.d / 2 : 300;
    const now = performance.now();
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    const dtm = Math.max(1, now - drag.lastT) / 1000;
    // Um raio arrastado gira um radiano.
    const dLon = -(dx / r) * (180 / Math.PI);
    const dLat = drag.mouse ? (dy / r) * (180 / Math.PI) : 0;
    drag.lon += dLon;
    drag.lat = clamp(drag.lat + dLat, -40, 40);
    drag.vLon = dLon / dtm;
    drag.vLat = dLat / dtm;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastT = now;
  }
  function onUp(e: PointerEvent) {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    if (performance.now() - drag.lastT > 80) drag.vLon = drag.vLat = 0;
    if (heroEl) heroEl.dataset.grab = "1";
  }

  heroEl?.addEventListener("pointerdown", onDown);
  document.addEventListener("selectstart", onSelectStart);
  heroEl?.addEventListener("pointermove", onMove);
  heroEl?.addEventListener("pointerup", onUp);
  heroEl?.addEventListener("pointercancel", onUp);
  const onLeave = () => {
    if (!drag.active && heroEl) delete heroEl.dataset.grab;
  };
  heroEl?.addEventListener("pointerleave", onLeave);

  const onResize = () => globe.resize(window.innerWidth, window.innerHeight);
  onResize();
  window.addEventListener("resize", onResize);
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
    heroEl?.removeEventListener("pointerdown", onDown);
    document.removeEventListener("selectstart", onSelectStart);
    heroEl?.removeEventListener("pointermove", onMove);
    heroEl?.removeEventListener("pointerup", onUp);
    heroEl?.removeEventListener("pointercancel", onUp);
    heroEl?.removeEventListener("pointerleave", onLeave);
  };
}
