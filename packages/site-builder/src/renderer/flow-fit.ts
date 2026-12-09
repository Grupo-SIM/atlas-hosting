/**
 * Coluna lateral do feed que continua sobre os blocos de baixo (`sideFlow`, `.sb-news-sidecol[data-flow]`): os
 * anúncios dela descem até o fim do espaço vazio à direita — as notícias do próprio feed e os blocos de baixo, seguidos,
 * que deixam a direita livre (`data-side-free`: vídeos curtos sem anúncio ao lado, feed sem coluna) —, quantos couberem
 * (o CSS corta os que não cabem: `.sb-news-sidecol[data-flow-h]` com a altura em `--sb-flow`). Antes do script, e no
 * celular (coluna no fluxo, com altura), ficam só os escolhidos. A conta é em px da página: no editor com zoom, a medida
 * da tela é dividida pela escala.
 *
 * É uma string porque roda de duas formas: dentro do `FX_RUNTIME` (site publicado e prévia) e injetada pelo `FlowFit`
 * no editor e na prévia do modal Anúncios (que desenham o site no modo de edição, sem os efeitos). Define
 * `window.sbFlowFit(raiz)`. Ao mudar o script, suba `FLOW_FIT_VERSION` (e o `FX_VERSION`).
 */
export const FLOW_FIT_VERSION = 1;

export const FLOW_FIT_JS = `window.__sbFlowV=${FLOW_FIT_VERSION};
window.sbFlowFit=function(D){
(D||document).querySelectorAll(".sb-news-sidecol[data-flow][data-fit]").forEach(function(col){
var ads=col.querySelector(".sb-news-sideads");if(!ads)return;
col.removeAttribute("data-flow-h");
if(col.offsetHeight>0||!ads.offsetWidth)return;
var r=ads.getBoundingClientRect(),k=r.width/ads.offsetWidth||1,list=col.parentElement&&col.parentElement.querySelector(".sb-news-feed");
var end=list?list.getBoundingClientRect().bottom:r.top;
var blk=col.closest("[data-block-id]");
for(var b=blk&&blk.nextElementSibling;b;b=b.nextElementSibling){
if(!b.hasAttribute("data-block-id")||!b.offsetHeight)continue;
var m=b.matches("[data-side-free]")?b:b.querySelector("[data-side-free]");if(!m)break;
end=Math.max(end,m.getBoundingClientRect().bottom)}
var h=Math.floor((end-r.top)/k);
if(h>ads.offsetHeight){col.style.setProperty("--sb-flow",h+"px");col.setAttribute("data-flow-h","")}
});
};`;
