// Entrada do runtime do template Magma no Criador de Sites (empacotado por `scripts/magma-runtime.mjs` num arquivo
// só, com o Three.js e o Lenis). Sobe sozinho no site publicado e na prévia, quando a página tem o poço
// (`.sb-mm .palco`) e pelo menos um projeto; uma vez por página (`window.__magmaViva`).
import { PROJETOS, RAIZ } from './dados.js';
import { inicia } from './main.js';

if (RAIZ?.querySelector('.palco') && PROJETOS.length && !window.__magmaViva) {
  // o script de abertura do bloco já marcou o <html>; numa navegação sem recarregar ele não roda, então repete aqui
  document.documentElement.classList.add('mm-site');
  inicia();
}
