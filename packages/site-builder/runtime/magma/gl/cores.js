// As cores da cena que saem da brasa (o token --brasa de src/styles/tokens.css): o fundo escuro e a ponta clara das
// rachaduras, o brilho mais quente da parede e o tom que a luz da sala dá às telas dos cards. Cada uma foi acertada
// para a brasa da demo; trocando o token, ela acompanha a cor nova na mesma proporção.
import * as THREE from 'three';

const DEMO = new THREE.Color('#ff5a1a'); // a brasa da demo, em que os alvos abaixo foram medidos

// f(cor) vezes a correção que faz f(brasa da demo) dar exatamente o alvo
function segue(cor, f, alvo) {
  const a = f(DEMO), b = f(cor);
  return new THREE.Vector3(...[0, 1, 2].map(i => (a[i] > 0 ? (b[i] * alvo[i]) / a[i] : alvo[i])));
}
const rgb = c => [c.r, c.g, c.b];
const pot = e => c => rgb(c).map(v => Math.pow(v, e));
// a cor esticada até o canal mais forte valer 1, misturada com o branco
const tom = k => c => {
  const m = Math.max(c.r, c.g, c.b, 1e-6);
  return rgb(c).map(v => 1 - k + (k * v) / m);
};

export function coresDaBrasa(brasa) {
  return {
    escura: segue(brasa, rgb, [0.16, 0.018, 0.004]),        // o fundo das rachaduras
    quente: segue(brasa, pot(0.45), [1.0, 0.36, 0.08]),     // a ponta clara das rachaduras
    clara: segue(brasa, pot(0.4), [1.0, 0.42, 0.16]),       // o miolo mais quente da parede de luz
    tela: segue(brasa, tom(0.15), [1.0, 0.88, 0.8]),        // a luz da sala sobre as telas dos cards
  };
}
