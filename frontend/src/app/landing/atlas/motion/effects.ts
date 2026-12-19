/**
 * Efeitos da landing que não são o globo: medidas (palavras gigantes ajustadas à largura e a posição do hero), texto
 * que entra uma vez quando aparece, os números que chegam desfocados e a nav que some ao descer e volta ao subir.
 * Cada função devolve a que desliga.
 */

/** Altura das maiúsculas e linha de base da Inter, em em (com `line-height: 1`). */
const CAP = 0.727;
const CAP_TOP = 0.137;

/**
 * Ajusta o tamanho de cada `[data-fit]` para ocupar a fração `data-fit` da largura do pai (com teto de
 * `data-fit-h` da altura da tela para as maiúsculas e de `data-fit-max` px).
 */
function fitWords(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-fit]")) {
    const box = el.parentElement;
    if (!box) continue;
    // No celular a palavra pode ocupar outra fração da largura (`data-fit-m`).
    const fitM = Number(el.dataset.fitM);
    const frac =
      (window.innerWidth < 760 && fitM ? fitM : Number(el.dataset.fit)) || 1;
    const style = getComputedStyle(box);
    const inner =
      box.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight);
    el.style.fontSize = "100px";
    const w = el.scrollWidth || 1;
    let size = (100 * inner * frac) / w;
    const h = Number(el.dataset.fitH);
    if (h) size = Math.min(size, (h * window.innerHeight) / CAP);
    const max = Number(el.dataset.fitMax);
    if (max) size = Math.min(size, max);
    el.style.fontSize = `${size.toFixed(2)}px`;
  }
}

/** Medidas do hero no computador: "Online", o texto abaixo dele, o globo e os botões sobre o globo. */
function heroLayout(root: HTMLElement) {
  const hero = root.querySelector<HTMLElement>("[data-al-hero]");
  const word = hero?.querySelector<HTMLElement>(".al-hero__palavra");
  if (!(hero && word)) return;
  const H = hero.clientHeight;
  const W = hero.clientWidth;
  const fs = Number.parseFloat(word.style.fontSize) || 200;
  if (W < 760) {
    // No celular o hero é em fluxo; só o tamanho do globo (1,5× a largura) e o lugar dos botões.
    hero.style.setProperty("--al-globo-d", `${(W * 1.5).toFixed(1)}px`);
    for (const k of ["--al-palavra-top", "--al-texto-top", "--al-globo-top"])
      hero.style.removeProperty(k);
    return;
  }
  const lettersTop = H * 0.16;
  const capH = CAP * fs;
  const baseline = lettersTop + capH;
  const d = Math.min(W * 0.515, H * 0.88);
  hero.style.setProperty(
    "--al-palavra-top",
    `${(lettersTop - CAP_TOP * fs).toFixed(1)}px`
  );
  hero.style.setProperty(
    "--al-texto-top",
    `${(baseline + Math.min(70, Math.max(34, H * 0.064))).toFixed(1)}px`
  );
  hero.style.setProperty(
    "--al-globo-top",
    `${(lettersTop + 0.71 * capH).toFixed(1)}px`
  );
  hero.style.setProperty("--al-globo-d", `${d.toFixed(1)}px`);
}

export function startLayout(root: HTMLElement) {
  let raf = 0;
  const run = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      fitWords(root);
      heroLayout(root);
      root.dataset.medido = "1";
    });
  };
  run();
  document.fonts?.ready.then(run).catch(() => undefined);
  const ro = new ResizeObserver(run);
  ro.observe(root);
  window.addEventListener("resize", run);
  return {
    refit: run,
    stop: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", run);
    },
  };
}

/** `[data-revela]` ganha `data-in` uma vez, quando entra na tela (as linhas sobem da máscara pelo CSS). */
export function startReveal(root: HTMLElement) {
  const io = new IntersectionObserver(
    entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset.in = "1";
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.01 }
  );
  for (const el of root.querySelectorAll("[data-revela]")) io.observe(el);
  return () => io.disconnect();
}

/**
 * Os números grandes chegam com desfoque só na horizontal (um filtro SVG por número, `#al-borrao-<n>`), de 70 a 0
 * em 1,15 s, uma vez.
 */
export function startNumbers(root: HTMLElement, reduced: boolean) {
  const els = [...root.querySelectorAll<HTMLElement>("[data-borrao]")];
  const anims: number[] = [];
  const io = new IntersectionObserver(
    entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        const blur = root.querySelector<SVGFEGaussianBlurElement>(
          `#al-borrao-${el.dataset.borrao} feGaussianBlur`
        );
        if (reduced || !blur) {
          el.dataset.in = "1";
          continue;
        }
        const t0 = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - t0) / 1150);
          const e2 = 1 - (1 - t) ** 3;
          blur.setAttribute("stdDeviation", `${(70 * (1 - e2)).toFixed(2)} 0`);
          el.style.opacity = String(Math.min(1, t * 3));
          el.style.transform = `translateX(${(5 * (1 - e2)).toFixed(2)}%)`;
          if (t < 1) anims.push(requestAnimationFrame(step));
          else {
            el.style.filter = "none";
            el.dataset.in = "1";
          }
        };
        anims.push(requestAnimationFrame(step));
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.2 }
  );
  for (const el of els) io.observe(el);
  return () => {
    io.disconnect();
    for (const a of anims) cancelAnimationFrame(a);
  };
}

/**
 * Nav fixa: some ao descer (12 px na mesma direção), volta ao subir (24 px); depois de 60% da primeira tela, ao
 * voltar, ganha fundo. Também liga `al-rolando` (hover desligado enquanto a página rola) e `al-toque` (hover
 * desligado depois de um toque: o iPhone emula `mousemove` no toque e o hover grudava na linha que o dedo tocou;
 * só um ponteiro de mouse de verdade religa).
 */
export function startNav(root: HTMLElement) {
  const nav = root.querySelector<HTMLElement>(".al-nav");
  let lastY = window.scrollY;
  let acc = 0;
  let hidden = false;
  let timer = 0;
  const html = document.documentElement;
  const onScroll = () => {
    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;
    if (Math.sign(dy) !== Math.sign(acc)) acc = 0;
    acc += dy;
    if (nav) {
      if (y < 40) hidden = false;
      else if (acc > 12) hidden = true;
      else if (acc < -24) hidden = false;
      if (hidden && !nav.contains(document.activeElement))
        nav.dataset.oculta = "1";
      else delete nav.dataset.oculta;
      if (y > window.innerHeight * 0.6) nav.dataset.fundo = "1";
      else delete nav.dataset.fundo;
    }
    html.classList.add("al-rolando");
    window.clearTimeout(timer);
    timer = window.setTimeout(() => html.classList.remove("al-rolando"), 160);
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "mouse")
      html.classList.remove("al-rolando", "al-toque");
    else html.classList.add("al-toque");
  };
  if (window.matchMedia("(hover: none)").matches)
    html.classList.add("al-toque");
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  return () => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("pointerdown", onPointer);
    window.clearTimeout(timer);
    html.classList.remove("al-rolando", "al-toque");
  };
}
