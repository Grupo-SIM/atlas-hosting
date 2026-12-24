// A rolagem da página é o mergulho: 0 no alto, 1 na sala (o fim da página, 1,6 tela abaixo). Lenis suaviza a roda no
// desktop, com teto de velocidade (o alvo nunca fica mais que AVANCO telas à frente da página); no toque, a rolagem é
// a nativa. O progresso que a câmera usa ainda passa por uma mola com teto próprio, para um gesto forte não
// teletransportar. O progresso é a fração da rolagem possível, então a barra do navegador do celular, que muda a
// altura da tela, não deixa o fim fora do alcance.
import Lenis from 'lenis';

const AVANCO = 0.24;             // folga máxima entre o alvo da roda e a página (telas)
const VEL_MAX = 0.85;            // progresso por segundo, no máximo

export function criaRolagem({ celular }) {
  const lenis = celular ? null : new Lenis({ lerp: 0.075, wheelMultiplier: 0.95, smoothWheel: true });

  if (lenis) {
    lenis.options.virtualScroll = (data) => {
      const { deltaY, event } = data;
      if (event.ctrlKey || !deltaY || event.type.includes('touch')) return true;
      const alvo = lenis.targetScroll;
      const dir = Math.sign(deltaY);
      const lim = lenis.animatedScroll + dir * AVANCO * innerHeight;
      const novo = dir > 0 ? Math.max(alvo, Math.min(alvo + deltaY, lim)) : Math.min(alvo, Math.max(alvo + deltaY, lim));
      data.deltaY = novo - alvo;
      if (Math.abs(data.deltaY) < 0.5) { if (event.cancelable) event.preventDefault(); return false; }
      return true;
    };
  }

  let p = 0;
  const limite = () => Math.max(1, lenis ? lenis.limit : document.documentElement.scrollHeight - innerHeight);
  const alvo = () => {
    const y = lenis ? lenis.animatedScroll : window.scrollY;
    return Math.min(1, Math.max(0, y / limite()));
  };

  function passo(dt, agora) {
    if (lenis) lenis.raf(agora);
    const a = alvo();
    // mola: chega devagar no fim; teto de velocidade para os saltos (teclado, link, barra)
    let dp = (a - p) * (1 - Math.exp(-dt * 4.2));
    const max = VEL_MAX * dt;
    dp = Math.max(-max, Math.min(max, dp));
    p += dp;
    if (Math.abs(a - p) < 0.0004) p = a;
    return p;
  }

  function vai(destino) {
    const y = destino === 'sala' ? limite() : 0;
    if (lenis) lenis.scrollTo(y, { duration: destino === 'sala' ? 2.6 : 2.2, easing: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  }

  const para = () => lenis?.stop();
  const volta = () => lenis?.start();
  return { lenis, passo, vai, para, volta, get p() { return p; } };
}
