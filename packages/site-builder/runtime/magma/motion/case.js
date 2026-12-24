// A página do projeto. O card clicado (no poço ou na lista) vira a capa: uma imagem sai exatamente de cima dele, com
// a mesma perspectiva (matrix3d calculada pelos quatro cantos), e se endireita até o lugar da capa. Atrás, a cena
// congela e vira um quadro escuro e desfocado (desenhado uma vez, sem filtro ao vivo). Fechar faz o caminho de volta.
import { PROJETOS, imagem, RAIZ } from '../dados.js';
import { prendeFoco } from './foco.js';

const DUR_IDA = 950;
const DUR_VOLTA = 760;
const vaiVolta = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // easeInOutCubic
const espera = ms => new Promise(r => setTimeout(r, ms));
const doisQuadros = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

// transforma o retângulo (0,0)-(w,h) no quadrilátero q = [sup. esq., sup. dir., inf. dir., inf. esq.]
function matriz(w, h, q) {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y;
  const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-6;
  const g = (sx * dy2 - dx2 * sy) / det;
  const k = (dx1 * sy - sx * dy1) / det;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + k * p3.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + k * p3.y;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, p0.x, p0.y, 0, 1];
  return `matrix3d(${m.map(n => +n.toFixed(6)).join(',')})`;
}

const quadDoRect = r => [
  { x: r.left, y: r.top }, { x: r.right, y: r.top }, { x: r.right, y: r.bottom }, { x: r.left, y: r.bottom },
];
const mistura = (a, b, t) => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t }));

export function criaCase({ palco, celular, reduzido, aoAbrir, aoAberto, aoSair, aoFechar }) {
  const raiz = document.querySelector('.case');
  const fundo = raiz.querySelector('.case-fundo');
  const rolo = raiz.querySelector('.case-rolagem');
  const capa = raiz.querySelector('.case-capa');
  const capaImg = capa.querySelector('img');
  const prints = [...raiz.querySelectorAll('.case-print img')];
  const mais = [...raiz.querySelectorAll('.case-mais-item')];
  const $ = s => raiz.querySelector(s);
  const miniatura = p => imagem(p, celular ? 'card-p' : 'card');

  let indice = -1;
  let origem = null;      // { card } quando veio do poço
  let ocupado = false;
  let congelado = false;  // a cena fica parada do clique até o fim da volta
  let foco = null;

  function preenche(i) {
    indice = (i + PROJETOS.length) % PROJETOS.length;
    const p = PROJETOS[indice];
    capaImg.src = imagem(p, 'capa');
    capaImg.alt = p.nome + ': ' + 'primeira tela do site';
    $('.case-nome').textContent = p.nome;
    $('.case-tipo').textContent = p.tipo;
    $('.case-ano').textContent = p.ano;
    $('.case-papel').textContent = p.papel;
    $('.case-texto').replaceChildren(...p.texto.map(t => Object.assign(document.createElement('p'), { textContent: t })));
    prints.forEach((img, n) => {
      img.src = imagem(p, String(n + 1));
      img.parentElement.hidden = !img.getAttribute('src'); // projeto sem a imagem: a moldura não aparece vazia
      img.alt = p.nome + ': ' + ['segunda seção do site', 'terceira seção do site'][n];
    });
    // os três seguintes, na ordem do poço (com menos de quatro projetos, só os outros; com um só, a seção some)
    $('.case-mais').hidden = PROJETOS.length < 2;
    mais.forEach((el, n) => {
      el.parentElement.hidden = n >= PROJETOS.length - 1;
      const j = (indice + n + 1) % PROJETOS.length;
      const q = PROJETOS[j];
      el.dataset.indice = j;
      el.querySelector('img').src = miniatura(q);
      el.querySelector('.case-mais-nome').textContent = q.nome;
      el.querySelector('.case-mais-tipo').textContent = q.tipo;
    });
    rolo.scrollTop = 0;
  }

  // o fundo: um quadro pequeno e desfocado da cena, esticado pelo CSS
  function pintaFundo() {
    const peq = palco.retrato(0.06);
    fundo.width = peq.width;
    fundo.height = peq.height;
    fundo.getContext('2d').drawImage(peq, 0, 0);
  }

  function voa(de, para, dur, url) {
    return new Promise(resolve => {
      const el = document.createElement('div');
      el.className = 'voo';
      const w = Math.max(1, para.w), h = Math.max(1, para.h);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.backgroundImage = `url("${url}")`;
      if (raiz.classList.contains('sobre')) el.style.zIndex = 58;
      (RAIZ || document.body).appendChild(el);
      const t0 = performance.now();
      const quadro = agora => {
        const t = Math.min(1, (agora - t0) / dur);
        const e = vaiVolta(t);
        el.style.transform = matriz(w, h, mistura(de, para.quad, e));
        // o raio dos cantos está em px do retângulo final; no começo o card é pequeno e quase não tem canto
        el.style.borderRadius = `${(6 + 12 * e).toFixed(1)}px`;
        if (t < 1) requestAnimationFrame(quadro);
        else resolve(el);
      };
      quadro(t0);
    });
  }

  function alvoDaCapa() {
    const r = capa.getBoundingClientRect();
    return { quad: quadDoRect(r), w: r.width, h: r.height };
  }

  // cantos do card na tela; se algum estiver atrás da câmera, um retângulo pequeno no ponto do clique
  function quadDoCard(card, ponto) {
    const q = palco.cantosNaTela(card);
    if (q && q.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))) return q;
    const x = ponto?.x ?? innerWidth / 2, y = ponto?.y ?? innerHeight / 2;
    return quadDoRect({ left: x - 60, right: x + 60, top: y - 35, bottom: y + 35 });
  }

  async function abre(i, { card = null, el = null, ponto = null, sobre = false } = {}) {
    if (ocupado || indice >= 0) return;
    ocupado = true;
    foco = document.activeElement;
    origem = card ? { card } : null;
    const p = PROJETOS[(i + PROJETOS.length) % PROJETOS.length];

    // de onde a imagem sai
    let de;
    let url = miniatura(p);
    if (card) de = quadDoCard(card, ponto);
    else if (el) {
      de = quadDoRect(el.getBoundingClientRect());
      url = el.querySelector('img')?.currentSrc || url;
    } else de = quadDoRect({ left: innerWidth / 2 - 80, right: innerWidth / 2 + 80, top: innerHeight / 2 - 46, bottom: innerHeight / 2 + 46 });

    if (card) card.material.uniforms.uSome.value = 1;
    pintaFundo();          // já com o card apagado: quem aparece no lugar dele é a imagem que voa
    congelado = true;

    preenche(i);
    raiz.classList.toggle('sobre', sobre);
    raiz.hidden = false;
    // a caixa guarda a rolagem enquanto fica escondida (e ignora o scrollTop dado antes de aparecer)
    rolo.scrollTop = 0;
    raiz.classList.add('entrando');
    aoAbrir?.();
    void raiz.offsetWidth;
    requestAnimationFrame(() => raiz.classList.remove('entrando'));

    if (reduzido) {
      await espera(450);
    } else {
      capa.classList.add('voando');
      const voo = await voa(de, alvoDaCapa(), DUR_IDA, url);
      // a capa grande só aparece decodificada; a imagem que voou sai depois dela
      await Promise.race([capaImg.decode().catch(() => {}), espera(1500)]);
      capa.classList.remove('voando');
      requestAnimationFrame(() => voo.remove());
    }
    // o foco entra na janela sem acender o anel do botão (quem abriu pelo toque não precisa dele); o Tab segue daqui
    rolo.focus({ preventScroll: true });
    aoAberto?.();
    ocupado = false;
  }

  async function fecha() {
    if (ocupado || indice < 0) return;
    ocupado = true;
    const p = PROJETOS[indice];
    const card = origem?.card && origem.card.userData.projeto.id === p.id ? origem.card : null;
    const volta = card && !reduzido && rolo.scrollTop < 40 ? quadDoCard(card) : null;
    aoSair?.();

    if (volta) {
      // volta voando para o card (a cena ainda está congelada, então ele está no mesmo lugar)
      const r = capa.getBoundingClientRect();
      capa.classList.add('voando');
      raiz.classList.add('saindo');
      const voo = await voa(quadDoRect(r), { quad: volta, w: r.width, h: r.height }, DUR_VOLTA, miniatura(p));
      card.material.uniforms.uSome.value = 0;
      congelado = false;        // o próximo quadro já desenha o card de volta…
      await doisQuadros();
      voo.remove();             // …e só então a imagem sai
    } else {
      // o card de origem volta à cena já no primeiro quadro da saída (a cena congelada não se redesenha sozinha)
      if (origem?.card) { origem.card.material.uniforms.uSome.value = 0; palco.redesenha(); }
      raiz.classList.add('saindo');
      await espera(380);
      congelado = false;
    }

    raiz.hidden = true;
    raiz.classList.remove('saindo', 'sobre');
    capa.classList.remove('voando');
    indice = -1;
    origem = null;
    aoFechar?.();
    if (foco?.isConnected && foco.getClientRects().length) foco.focus({ preventScroll: true });
    ocupado = false;
  }

  // anterior / próximo / um dos três do fim: troca o conteúdo com uma fusão curta, sem voo
  const troca = passo => vaiPara(indice + passo);
  function vaiPara(alvo) {
    if (ocupado || indice < 0) return;
    ocupado = true;
    if (origem?.card) { origem.card.material.uniforms.uSome.value = 0; palco.redesenha(); }
    origem = null;
    rolo.style.transition = 'opacity 0.28s';
    rolo.style.opacity = '0';
    setTimeout(async () => {
      preenche(alvo);
      // o projeto novo só aparece com a capa pronta (sem a moldura vazia piscando antes da imagem)
      await Promise.race([capaImg.decode().catch(() => {}), espera(900)]);
      rolo.style.opacity = '1';
      // sem estilo próprio no fim: a saída do case (.saindo) volta a valer
      setTimeout(() => { rolo.style.transition = ''; rolo.style.opacity = ''; ocupado = false; }, 300);
    }, 280);
  }

  raiz.addEventListener('click', e => {
    const b = e.target.closest('[data-case]');
    if (!b) return;
    e.preventDefault();
    const acao = b.dataset.case;
    if (acao === 'fecha') fecha();
    else if (acao === 'proximo') troca(1);
    else if (acao === 'anterior') troca(-1);
    else if (acao === 'ir') vaiPara(Number(b.dataset.indice));
  });
  window.addEventListener('keydown', e => {
    if (indice < 0) return;
    if (e.key === 'Escape') fecha();
    else if (e.key === 'ArrowRight') troca(1);
    else if (e.key === 'ArrowLeft') troca(-1);
    else prendeFoco(e, raiz);
  });

  return {
    abre, fecha,
    get aberto() { return indice >= 0; },
    get congelado() { return congelado; },
  };
}
