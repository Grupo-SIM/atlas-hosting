// O palco: renderizador, cena, câmera e o laço. Liga o poço, o fundo e o Caio; recebe o progresso do mergulho
// (0 = home, 1 = sala), o mouse e a luz da abertura, e devolve o card sob o cursor.
import * as THREE from 'three';
import { criaPoco, cantosDoCard } from './poco.js';
import { criaFundo } from './chao.js';
import { criaCaio } from './caio.js';
import { poseDaCamera, aplica, enquadra } from './camera.js';
import { RAIZ } from '../dados.js';

export function criaPalco(canvas, { celular, reduzido = false }) {
  const css = getComputedStyle(RAIZ || document.documentElement);
  const cor = nome => new THREE.Color(css.getPropertyValue(nome).trim());
  const brasa = cor('--brasa');
  const grafite = cor('--grafite');
  const escuro = cor('--fundo');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !celular, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, celular ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(grafite);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(80, 1, 0.05, 80);

  const poco = criaPoco({ brasa, celular });
  cena.add(poco.grupo);
  const fundo = criaFundo({ renderer, brasa, grafite, escuro, celular });
  cena.add(fundo.grupo);
  const caio = criaCaio({ cena, brasa, celular, topoPedra: fundo.topoPedra });

  // estado vindo de fora
  const estado = {
    p: 0,            // progresso do mergulho (já suavizado por quem chama)
    luz: 0,          // abertura: 0 = grafite, 1 = brasa acesa
    mouse: new THREE.Vector2(9, 9),   // em coordenadas da tela (-1..1); 9 = fora
    mouseSuave: new THREE.Vector2(),
    aponta: true,    // o cursor está sobre a cena (e não sobre um botão)
    giro: 0,         // giro do poço em volta do eixo
    vel: 0,          // velocidade do giro, com mola (sem tranco ao entrar e sair de um card)
    parado: false,   // com o case ou um painel aberto o palco congela
    focado: null,
  };

  const ray = new THREE.Raycaster();
  // o canvas tem 100lvh: a barra do Safari aparecendo e sumindo não muda o tamanho dele (nem realoca o WebGL). A
  // sonda mede o 100svh, a altura visível com a barra, onde o anel da home se encaixa.
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(sonda);
  const tela = { w: 0, h: 0, hv: 0, anel: 1, desvio: 0 };
  function mede() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === tela.w && h === tela.h)) return;
    tela.w = w;
    tela.h = h;
    tela.hv = Math.min(h, sonda.offsetHeight || h);
    Object.assign(tela, enquadra(tela));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  mede();
  window.addEventListener('resize', mede);

  let antes = performance.now();
  let tempo = 0;
  const fundoCor = new THREE.Color();
  let luzAntes = -1;

  // px da janela → -1..1 do canvas (ele começa no topo da janela e pode passar do pé, com 100lvh)
  const ndc = (x, y) => ({ x: (x / tela.w) * 2 - 1, y: 1 - (y / tela.h) * 2 });

  function cardEm(x, y) {
    ray.setFromCamera({ x, y }, camera);
    const hit = ray.intersectObjects(poco.cards, false)[0];
    return hit ? hit.object : null;
  }

  // resolução que se ajusta: se a média dos quadros passar de 24 ms (abaixo de ~40 quadros/s) por dois segundos
  // seguidos (GPU fraca), a densidade de pixels desce um degrau, até 1. Só desce; aba escondida ou pausa não contam.
  const lenta = { soma: 0, n: 0 };
  function ajustaResolucao(bruto) {
    if (document.hidden || bruto > 0.25) { lenta.soma = lenta.n = 0; return; }
    lenta.soma += bruto;
    lenta.n++;
    if (lenta.soma < 2) return;
    const media = lenta.soma / lenta.n;
    lenta.soma = lenta.n = 0;
    const pr = renderer.getPixelRatio();
    if (media > 0.024 && pr > 1) {
      renderer.setPixelRatio(Math.max(1, pr - 0.25));
      renderer.setSize(tela.w, tela.h, false);
    }
  }

  function quadro() {
    const agora = performance.now();
    const bruto = (agora - antes) / 1000;
    const dt = Math.min(bruto, 1 / 20);
    antes = agora;
    if (estado.parado) return;
    ajustaResolucao(bruto);
    tempo += dt;
    const { p, luz } = estado;

    // o poço gira o tempo todo em volta do Caio: devagar na home (~2,9°/s) e um pouco mais na sala (~4,6°/s), onde
    // os cards passam perto da câmera; com um card em foco, quase para (dá para clicar). Cada fileira num sentido:
    // a de cima e a de baixo para um lado, a do meio para o outro
    const velocidade = reduzido ? 0 : THREE.MathUtils.lerp(0.05, 0.08, Math.min(1, p * 1.4)) * (estado.focado ? 0.15 : 1);
    estado.vel += (velocidade - estado.vel) * (1 - Math.exp(-dt * 3));
    estado.giro += estado.vel * dt;
    poco.fileiras.forEach((f, i) => { f.rotation.y = estado.giro * (i % 2 ? -1 : 1); });

    // mouse com mola (paralaxe da sala)
    const fora = estado.mouse.x > 5 || reduzido;
    const k = 1 - Math.exp(-dt * 2.6);
    estado.mouseSuave.x += ((fora ? 0 : estado.mouse.x) - estado.mouseSuave.x) * k;
    estado.mouseSuave.y += ((fora ? 0 : estado.mouse.y) - estado.mouseSuave.y) * k;

    aplica(camera, poseDaCamera(p, tela, estado.mouseSuave), tela);
    camera.updateMatrixWorld();

    // card sob o cursor
    const achou = estado.mouse.x < 5 && estado.aponta ? cardEm(estado.mouse.x, estado.mouse.y) : null;
    estado.focado = achou;

    const kFoco = 1 - Math.exp(-dt * 9);
    const kTem = 1 - Math.exp(-dt * 3.2);
    for (const card of poco.cards) {
      const ud = card.userData;
      ud.alvoFoco = card === achou ? 1 : 0;
      ud.foco += (ud.alvoFoco - ud.foco) * kFoco;
      ud.tem += (ud.temAlvo - ud.tem) * kTem;
      const u = card.material.uniforms;
      u.uLuz.value = luz;
      u.uFoco.value = ud.foco;
      u.uTem.value = ud.tem;
      const h = ud.halo.material.uniforms;
      h.uLuz.value = luz;
      h.uFoco.value = ud.foco;
    }
    fundo.uniforms.uLuz.value = luz;
    fundo.uniforms.uTempo.value = tempo;
    caio.passo(dt, luz);
    if (luz !== luzAntes) { renderer.setClearColor(fundoCor.copy(grafite).lerp(escuro, luz)); luzAntes = luz; }
    renderer.render(cena, camera);
  }

  // projeção dos cantos do card na tela (px), para a imagem do case nascer em cima dele; null se algum canto estiver
  // atrás da câmera
  const naCamera = new THREE.Vector3();
  function cantosNaTela(card) {
    const pts = cantosDoCard(card);
    if (pts.some(v => naCamera.copy(v).applyMatrix4(camera.matrixWorldInverse).z > -camera.near)) return null;
    return pts.map(v => {
      v.project(camera);
      return { x: (v.x + 1) / 2 * tela.w, y: (1 - v.y) / 2 * tela.h };
    });
  }

  // um quadro da cena, pequeno e desfocado, para o fundo do case. O desfoque é feito uma vez, em JS (o filtro do
  // canvas não existe no Safari); esticado pelo CSS, o quadro pequeno vira um borrão liso.
  // um quadro novo mesmo com o palco congelado (o case mudou o que está na cena)
  function redesenha() {
    const estava = estado.parado;
    estado.parado = false;
    quadro();
    estado.parado = estava;
  }

  function retrato(escala = 0.06) {
    redesenha();
    const c = document.createElement('canvas');
    c.width = Math.max(24, Math.round(tela.w * escala));
    c.height = Math.max(24, Math.round(tela.h * escala));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderer.domElement, 0, 0, c.width, c.height);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < 3; i++) borra(img, 2);
    ctx.putImageData(img, 0, 0);
    return c;
  }

  return { renderer, cena, camera, estado, poco, caio, quadro, redesenha, ndc, cardEm, cantosNaTela, retrato, mede, tela };
}

// desfoque de caixa separável (horizontal e vertical), com a borda repetida
function borra({ data, width: w, height: h }, r) {
  const tmp = new Float32Array(data.length);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += data[(y * w + Math.min(w - 1, Math.max(0, x + k))) * 4 + c];
        tmp[(y * w + x) * 4 + c] = s / n;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += tmp[(Math.min(h - 1, Math.max(0, y + k)) * w + x) * 4 + c];
        data[(y * w + x) * 4 + c] = s / n;
      }
    }
  }
}
