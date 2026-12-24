// Liga tudo: o palco 3D, a rolagem do mergulho, a etiqueta do hover, o case e os painéis.
// No Criador de Sites o mesmo main.js do pacote original vira `inicia()`, chamada por `entrada.js` quando a página
// tem o bloco do poço; as classes do <html> levam o prefixo `mm-` para não esbarrar em nada do app.
import { criaPalco } from './gl/palco.js';
import { criaRolagem } from './motion/rolagem.js';
import { criaEtiqueta } from './motion/etiqueta.js';
import { criaCase } from './motion/case.js';
import { criaPaineis } from './motion/paineis.js';
import { criaBarra } from './motion/barra-rolagem.js';
import { AJUSTE } from './gl/camera.js';
import { RAIZ } from './dados.js';

export function inicia() {

window.__magmaViva = true; // o JS subiu: a trava de segurança do index.html não precisa soltar a página
const html = document.documentElement;
const toque = matchMedia('(hover: none) and (pointer: coarse)').matches;
const leve = toque || innerWidth <= 760;   // texturas, modelo e antisserrilhado do celular
const reduzido = html.classList.contains('mm-reduzido');

// a página sempre abre no alto do poço
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const canvas = document.querySelector('.palco');
const hero = document.querySelector('.hero');
const atras = ['.pular', '.barra', '.trilho', '.pe'].map(s => document.querySelector(s));

const palco = criaPalco(canvas, { celular: leve, reduzido });
const rolagem = criaRolagem({ celular: toque });
const etiqueta = criaEtiqueta();

// barras de rolagem próprias: a da página e as das caixas que rolam por cima da cena
criaBarra({ lenis: rolagem.lenis, dentro: RAIZ });
criaBarra({ caixa: document.querySelector('.case-rolagem'), dentro: document.querySelector('.case') });
for (const p of document.querySelectorAll('.painel')) criaBarra({ caixa: p, dentro: p });

let voltaParaObras = null; // o case aberto pela lista volta para ela ao fechar

const paineis = criaPaineis({
  aoMudar: sincroniza,
  aoEscolherObra(i, botao) {
    voltaParaObras = i;
    caso.abre(i, { el: botao.querySelector('.obra-img'), sobre: true });
  },
});

const caso = criaCase({
  palco, celular: leve, reduzido,
  aoAbrir: sincroniza,
  // com o case inteiro na tela, a lista que ficou embaixo some (volta quando ele fechar)
  aoAberto: () => { if (paineis.aberto) paineis.fecha({ instantaneo: true, devolveFoco: false }); },
  aoSair: () => {
    if (voltaParaObras !== null) paineis.mostra('obras', { instantaneo: true, foco: paineis.obra(voltaParaObras) });
  },
  aoFechar: () => { voltaParaObras = null; sincroniza(); },
});

// com uma janela aberta, a página de trás não rola nem recebe foco
function sincroniza() {
  const preso = caso.aberto || !!paineis.aberto;
  html.classList.toggle('mm-trava', preso);
  for (const el of atras) if (el) el.inert = preso;
  if (preso) rolagem.para();
  else rolagem.volta();
}

// atalhos de rolagem: início e sala
document.addEventListener('click', e => {
  const b = e.target.closest('[data-vai]');
  if (!b) return;
  e.preventDefault();
  if (paineis.aberto) paineis.fecha({ devolveFoco: false });
  rolagem.vai(b.dataset.vai);
});

// mouse: paralaxe da sala e card sob o cursor (só quando ele está sobre a cena, não sobre um botão)
window.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const n = palco.ndc(e.clientX, e.clientY);
  palco.estado.mouse.set(n.x, n.y);
  palco.estado.aponta = e.target === canvas;
}, { passive: true });
const someMouse = () => palco.estado.mouse.set(9, 9);
html.addEventListener('mouseleave', someMouse);
window.addEventListener('blur', someMouse);

// clique (ou toque) num card abre o case
canvas.addEventListener('click', e => {
  if (caso.aberto || paineis.aberto || palco.estado.luz < 0.5) return;
  const n = palco.ndc(e.clientX, e.clientY);
  const card = palco.cardEm(n.x, n.y);
  if (card) caso.abre(card.userData.indice, { card, ponto: { x: e.clientX, y: e.clientY } });
});

// abertura: a cena nasce no grafite e a brasa acende quando as capas e o Caio chegaram (no mínimo meio segundo
// depois da primeira pintura, para a virada ser vista; no máximo 7 s, com o que tiver chegado)
const DUR_LUZ = reduzido ? 300 : 1800;
let luzT0 = -1;
const chegou = Promise.all([...palco.poco.promessas, palco.caio.promessa]);
const meioSegundo = new Promise(r => setTimeout(r, 500));
Promise.race([Promise.all([chegou, meioSegundo]), new Promise(r => setTimeout(r, 7000))]).then(() => {
  luzT0 = performance.now();
  html.classList.add('mm-luz-acesa');
  // a barra do navegador acompanha o escuro em volta do anel aceso
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) meta = Object.assign(document.createElement('meta'), { name: 'theme-color' });
  if (!meta.isConnected) document.head.append(meta);
  meta.setAttribute('content', getComputedStyle(RAIZ).getPropertyValue('--barra-acesa').trim());
});
const acende = t => -(Math.cos(Math.PI * t) - 1) / 2;

let antes = performance.now();
function laco(agora) {
  const dt = Math.min(0.05, Math.max(0, (agora - antes) / 1000));
  antes = agora;
  const p = rolagem.passo(dt, agora);
  const e = palco.estado;
  e.p = p;
  e.luz = luzT0 < 0 ? 0 : acende(Math.min(1, (agora - luzT0) / DUR_LUZ));
  e.parado = caso.congelado || !!paineis.aberto;
  palco.quadro();

  const focado = e.parado || e.luz < 0.5 ? null : e.focado;
  etiqueta.mostra(focado ? focado.userData.projeto : null);
  etiqueta.passo(dt);
  html.classList.toggle('mm-mira', !!focado);
  // o título sai por marco, logo no começo do mergulho, e volta quando a página volta ao alto
  hero.classList.toggle('fora', p > 0.03);
  requestAnimationFrame(laco);
}
requestAnimationFrame(laco);

window.__magma = { palco, rolagem, caso, paineis, AJUSTE };
}
