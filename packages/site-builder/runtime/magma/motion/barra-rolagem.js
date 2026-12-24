// Barra de rolagem própria: a nativa fica escondida (base.css), porque ocupa largura e, no Windows e no Mac com a
// barra sempre à vista, desenha um trilho claro por cima da cena. Esta flutua por cima, sem trilho: um fio que aparece
// ao rolar e some pouco depois de parar; com o mouse, engrossa ao passar e dá para arrastar.
// Serve à página (sem `caixa`, com o Lenis no desktop) e às caixas que rolam por conta própria (o case e os painéis):
// `caixa` é o elemento que rola e `dentro` é onde a barra mora (um elemento fixo do tamanho da tela).
export function criaBarra({ caixa = null, dentro = document.body, lenis = null } = {}) {
  const html = document.documentElement;
  const barra = document.createElement('div');
  barra.className = caixa ? 'rolagem' : 'rolagem rolagem-pagina';
  barra.setAttribute('aria-hidden', 'true');
  barra.innerHTML = '<div class="rolagem-alca"></div>';
  dentro.append(barra);
  const alca = barra.firstChild;

  let espera = 0;
  let h = 0; // altura da alça
  const alto = () => (caixa ? caixa.clientHeight : innerHeight);
  const limite = () => Math.max(0, (caixa ? caixa.scrollHeight : html.scrollHeight) - alto());
  const pos = () => (caixa ? caixa.scrollTop : lenis ? lenis.scroll : scrollY);

  function desenha() {
    const max = limite();
    barra.classList.toggle('vazia', max < 2);
    if (max < 2) return;
    const trilho = barra.clientHeight;
    h = Math.max(40, trilho * (alto() / (max + alto())));
    alca.style.height = `${h}px`;
    alca.style.transform = `translate3d(0, ${((trilho - h) * Math.min(1, Math.max(0, pos() / max))).toFixed(1)}px, 0)`;
  }

  // aparece enquanto rola e some pouco depois de parar
  function acorda() {
    desenha();
    barra.classList.add('acesa');
    clearTimeout(espera);
    espera = setTimeout(() => {
      if (!barra.classList.contains('arrasto')) barra.classList.remove('acesa');
    }, 900);
  }

  if (caixa) caixa.addEventListener('scroll', acorda, { passive: true });
  else if (lenis) lenis.on('scroll', acorda);
  else addEventListener('scroll', acorda, { passive: true });
  addEventListener('resize', desenha);
  // o conteúdo muda de altura (imagens chegando, o case trocando de projeto): redesenha no quadro seguinte, fora do
  // laço do ResizeObserver
  let pedido = 0;
  const observa = new ResizeObserver(() => {
    cancelAnimationFrame(pedido);
    pedido = requestAnimationFrame(desenha);
  });
  observa.observe(caixa ? caixa.firstElementChild || caixa : document.body);
  if (caixa) observa.observe(caixa);
  desenha();

  // arrastar: o caminho do ponteiro vira rolagem na proporção do trilho
  let y0 = 0;
  let s0 = 0;
  alca.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    alca.setPointerCapture(e.pointerId);
    y0 = e.clientY;
    s0 = pos();
    barra.classList.add('arrasto', 'acesa');
  });
  alca.addEventListener('pointermove', e => {
    if (!barra.classList.contains('arrasto')) return;
    const y = s0 + ((e.clientY - y0) / Math.max(1, barra.clientHeight - h)) * limite();
    if (caixa) caixa.scrollTop = y;
    else if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
  });
  const solta = () => {
    barra.classList.remove('arrasto');
    acorda();
  };
  alca.addEventListener('pointerup', solta);
  alca.addEventListener('pointercancel', solta);

  return { desenha };
}
