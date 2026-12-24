// O caminho da câmera, de 0 (no alto do poço, olhando para baixo) a 1 (na sala, na altura do Caio).
// Primeiro desce pelo eixo girando; depois orbita em volta do Caio, de cima até a frente, e endireita.
import * as THREE from 'three';
import { RAIO, TOPO } from './poco.js';

const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const janela = (p, a, b) => lim((p - a) / (b - a));
const sobeDesce = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);     // easeInOutCubic
const suave = t => -(Math.cos(Math.PI * t) - 1) / 2;                                       // easeInOutSine
const sai = t => 1 - Math.pow(1 - t, 3);                                                   // easeOutCubic
const grau = Math.PI / 180;

// ponto em volta do qual a câmera orbita (o peito do Caio, um pouco abaixo)
const PIVO = new THREE.Vector3(0, 1.22, 0);
const ALTURA_TOPO = 5.7;  // quanto a câmera fica acima da borda do poço na home
const ANEL = 0.93;        // deitada: o anel de fora ocupa 93% da meia altura da tela

// Em pé (celular), o anel fica no vão entre o texto de cima e o botão de baixo, com o raio limitado pela largura
// (60% dela) e pela altura visível que sobra. O hero.css faz a mesma conta para o tamanho do título.
export const TOPO_LIVRE = 150;
export const PE_LIVRE = 80;

// tela: w × h é o canvas (100lvh, não muda com a barra do Safari); hv é a altura visível na abertura (100svh).
// Devolve o raio do anel em frações da meia altura e quantos px o centro dele desce em relação ao meio do canvas.
export function enquadra({ w, h, hv }) {
  if (w > h) return { anel: ANEL, desvio: 0 };
  const raio = Math.max(0.3 * w, Math.min(0.6 * w, (hv - TOPO_LIVRE - PE_LIVRE) / 2));
  const centro = (TOPO_LIVRE + hv - PE_LIVRE) / 2;
  return { anel: raio / (h / 2), desvio: centro - h / 2 };
}

export function fovDoTopo(anel) {
  // a borda de cima do poço (raio RAIO, a ALTURA_TOPO da câmera) cai a anel × meia altura do centro do anel
  return 2 * Math.atan((RAIO / ALTURA_TOPO) / anel) / grau;
}

// os números do caminho num lugar só (o laboratório do dev mexe neles ao vivo)
export const AJUSTE = {
  dSala: 4.4,          // distância do pivô na sala (m), paisagem
  dSalaRetrato: 4.45,  // e em pé
  phiFim: 86,          // o quanto a câmera endireita no fim (90 = horizontal)
  vies: 3,             // inclinação extra no fim (graus, + = para cima)
  fovSala: 52,         // lente da sala na paisagem (graus, vertical)
  fovRetrato: 34,      // quanto a lente abre a mais em pé
  giro: -74,           // giro em volta do eixo durante a descida (graus)
};

export function fovDaSala(aspecto) {
  // no celular (retrato) a lente abre para caber o Caio e um pedaço da parede
  return aspecto >= 1 ? AJUSTE.fovSala : AJUSTE.fovSala + (1 - aspecto) * AJUSTE.fovRetrato;
}

export function poseDaCamera(p, tela, extra = { x: 0, y: 0 }) {
  const aspecto = tela.w / tela.h;
  const alto = TOPO + ALTURA_TOPO;
  // distância ao pivô: desce do alto até a sala
  const dTopo = alto - PIVO.y;
  const dSala = aspecto >= 1 ? AJUSTE.dSala : AJUSTE.dSalaRetrato;
  const d = THREE.MathUtils.lerp(dTopo, dSala, sobeDesce(janela(p, 0, 0.64)));
  // órbita: de cima (0°) até quase de frente
  const phi = AJUSTE.phiFim * grau * suave(janela(p, 0.4, 1));
  // giro em volta do eixo durante a descida (some no fim)
  const psi = AJUSTE.giro * grau * (1 - sobeDesce(janela(p, 0, 0.86)));
  const vies = AJUSTE.vies * grau * suave(janela(p, 0.55, 1));

  const pos = new THREE.Vector3(
    PIVO.x + d * Math.sin(phi) * Math.sin(psi),
    PIVO.y + d * Math.cos(phi),
    PIVO.z + d * Math.sin(phi) * Math.cos(psi),
  );
  // o mouse só mexe na sala
  const naSala = sai(janela(p, 0.8, 1));
  pos.x += extra.x * 0.32 * naSala;
  pos.y += extra.y * 0.14 * naSala;

  const pitch = -(Math.PI / 2 - phi) + vies + extra.y * 1.6 * grau * naSala;
  const yaw = psi - extra.x * 2.4 * grau * naSala;
  const fov = THREE.MathUtils.lerp(fovDoTopo(tela.anel), fovDaSala(aspecto), suave(janela(p, 0.18, 1)));
  // o centro do anel desce para o vão livre do celular só na home; no mergulho volta ao meio
  const desvio = tela.desvio * (1 - suave(janela(p, 0, 0.45)));
  return { pos, pitch, yaw, fov, desvio };
}

export function aplica(camera, pose, tela) {
  camera.position.copy(pose.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(pose.pitch, pose.yaw, 0);
  camera.fov = pose.fov;
  if (Math.abs(pose.desvio) > 0.25) camera.setViewOffset(tela.w, tela.h, 0, -pose.desvio, tela.w, tela.h);
  else if (camera.view?.enabled) camera.clearViewOffset();
  else camera.updateProjectionMatrix();
}
