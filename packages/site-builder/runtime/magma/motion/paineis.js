// Os painéis: a lista de todos os projetos, o menu e o contato. Páginas inteiras por cima da cena (que congela
// enquanto um deles está aberto), com Esc para fechar, Tab preso dentro e o foco de volta a quem abriu.
import { PROJETOS, imagem, ROTULOS } from '../dados.js';
import { prendeFoco } from './foco.js';

const SAI = 460; // a saída do painel (ms), igual à transição do CSS

export function criaPaineis({ aoMudar, aoEscolherObra }) {
  const paineis = {
    obras: document.querySelector('.obras'),
    menu: document.querySelector('.menu'),
    contato: document.querySelector('.contato'),
  };
  let aberto = null;     // nome do painel aberto
  let quem = null;       // quem abriu (recebe o foco de volta)

  // a grade de todos os projetos
  const grade = paineis.obras.querySelector('.obras-grade');
  grade.replaceChildren(...PROJETOS.map((p, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'obra';
    b.type = 'button';
    b.dataset.obra = i;
    const moldura = document.createElement('span');
    moldura.className = 'obra-img';
    const img = new Image(512, 294);
    img.src = imagem(p, 'card-p');
    img.srcset = `${imagem(p, 'card-p')} 512w, ${imagem(p, 'card')} 1024w`;
    img.sizes = '(max-width: 760px) 46vw, 300px';
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    moldura.append(img);
    const nome = Object.assign(document.createElement('span'), { className: 'obra-nome', textContent: p.nome });
    const tipo = Object.assign(document.createElement('span'), { className: 'obra-tipo', textContent: p.tipo });
    b.append(moldura, nome, tipo);
    li.append(b);
    return li;
  }));
  paineis.obras.querySelector('.obras-total').textContent = PROJETOS.length;

  // mostra um painel. Trocando de um para outro, o novo entra por cima e o antigo só sai depois (sem ver a cena no
  // meio). instantaneo: volta sem transição (quando o case que estava por cima fecha).
  function mostra(nome, { instantaneo = false, foco = null } = {}) {
    const el = paineis[nome];
    if (!el) return;
    const anterior = aberto && aberto !== nome ? paineis[aberto] : null;
    if (!aberto && !instantaneo) quem = document.activeElement;
    aberto = nome;
    el.hidden = false;
    el.classList.add('na-frente');
    if (instantaneo) el.style.transition = 'none';
    else el.scrollTop = 0;
    void el.offsetWidth;
    el.classList.add('aberto');
    if (instantaneo) { void el.offsetWidth; el.style.transition = ''; }
    if (anterior) {
      setTimeout(() => {
        anterior.classList.remove('aberto');
        anterior.hidden = true;
        el.classList.remove('na-frente');
      }, SAI);
    } else {
      el.classList.remove('na-frente');
    }
    (foco || el.querySelector('[data-fecha]')).focus({ preventScroll: true });
    aoMudar();
  }

  // fecha o painel aberto. instantaneo: some na hora (o case já cobre a tela); devolveFoco: false quando ele vai
  // voltar depois (lista → case → lista)
  function fecha({ instantaneo = false, devolveFoco = true } = {}) {
    if (!aberto) return;
    const el = paineis[aberto];
    aberto = null;
    el.classList.remove('aberto');
    if (instantaneo) el.hidden = true;
    else setTimeout(() => { if (!el.classList.contains('aberto')) el.hidden = true; }, SAI);
    if (devolveFoco) {
      if (quem?.isConnected && quem.getClientRects().length) quem.focus({ preventScroll: true });
      quem = null;
    }
    aoMudar();
  }

  async function copia(botao) {
    const texto = botao.dataset.copia;
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; } catch { /* sem permissão: cai no jeito antigo */ }
    if (!ok) {
      const t = Object.assign(document.createElement('textarea'), { value: texto });
      t.setAttribute('readonly', '');
      t.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(t);
      t.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      t.remove();
    }
    botao.dataset.rotulo ??= botao.textContent.trim();
    botao.style.minWidth = `${botao.offsetWidth}px`; // a pílula não muda de largura com o texto novo
    botao.textContent = ok ? ROTULOS.copiado : texto;
    clearTimeout(botao._volta);
    botao._volta = setTimeout(() => { botao.textContent = botao.dataset.rotulo; }, 2200);
  }

  document.addEventListener('click', e => {
    const abre = e.target.closest('[data-abre]');
    if (abre) { e.preventDefault(); mostra(abre.dataset.abre); return; }
    if (e.target.closest('[data-fecha]')) { e.preventDefault(); fecha(); return; }
    const obra = e.target.closest('[data-obra]');
    if (obra) { aoEscolherObra(Number(obra.dataset.obra), obra); return; }
    const c = e.target.closest('[data-copia]');
    if (c) copia(c);
  });

  document.addEventListener('keydown', e => {
    if (!aberto) return;
    if (e.key === 'Escape') { e.preventDefault(); fecha(); return; }
    prendeFoco(e, paineis[aberto]);
  });

  return {
    mostra, fecha,
    get aberto() { return aberto; },
    obra: i => grade.querySelector(`[data-obra="${i}"]`),
  };
}
