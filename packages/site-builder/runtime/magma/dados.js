// No lugar do projetos.js e do config.js do pacote original: no Criador de Sites os projetos, o personagem e os rótulos
// vêm das props do bloco "Poço de projetos em 3D (Magma)", que o render grava num JSON dentro da página
// (`<script type="application/json" class="mm-dados">`). Lido uma vez, quando o runtime sobe.

const raiz = document.querySelector('.sb-mm');
const bruto = raiz?.querySelector('.mm-dados')?.textContent || '{}';
let dados = {};
try { dados = JSON.parse(bruto); } catch { dados = {}; }

// o poço tem sempre COLUNAS × FILEIRAS cards (a câmera e o enquadramento foram acertados para 10 × 3)
export const COLUNAS = 10;
export const FILEIRAS = 3;

// cada projeto: id, nome, tipo, ano, papel, texto (parágrafos) e as imagens já resolvidas pelo bloco
// (capa 1600, card 1024, cardP 512 para o celular, prints = as duas da página do projeto)
export const PROJETOS = (Array.isArray(dados.projetos) ? dados.projetos : []).map((p, i) => ({
  id: String(i),
  nome: p.nome || '',
  tipo: p.tipo || '',
  ano: p.ano || '',
  papel: p.papel || '',
  texto: Array.isArray(p.texto) ? p.texto : [],
  capa: p.capa || p.card || '',
  card: p.card || p.capa || '',
  cardP: p.cardP || p.card || p.capa || '',
  prints: Array.isArray(p.prints) ? p.prints : [],
}));

// a imagem do projeto pelo nome que o pacote original usava no arquivo (`card`, `card-p`, `capa`, `1`, `2`)
export function imagem(p, qual) {
  if (!p) return '';
  if (qual === 'card-p') return p.cardP;
  if (qual === 'card') return p.card;
  if (qual === 'capa') return p.capa;
  return p.prints[Number(qual) - 1] || '';
}

// o personagem da sala (mesmos campos do AVATAR do config.js original; `arquivo` e `celular` são endereços)
const a = dados.avatar || {};
export const AVATAR = {
  arquivo: a.arquivo || null,
  celular: a.celular || a.arquivo || null,
  altura: Number(a.altura) > 0 ? Number(a.altura) : 1.78,
  giro: Number(a.giro) || 0,
  clipes: Array.isArray(a.clipes) ? a.clipes : ['parado', 'olhando'],
};

// textos que o JS escreve (o resto já vem no HTML do bloco)
export const ROTULOS = {
  copiado: dados.rotulos?.copiado || 'E-mail copiado',
};

export const RAIZ = raiz;
