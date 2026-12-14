/**
 * Setas dos carrosséis que rolam (vídeos curtos `.sb-shorts`, `.sb-cslider` e os de depoimentos): `sbScrollNav(caixa, -1 | 1)`.
 * Fica em string própria porque vai em dois scripts: no `NAV_RUNTIME` (site publicado e prévia, um clique no documento)
 * e no `FX_RUNTIME` com `edit` (o editor, que não carrega a navegação de links).
 */
export const SCROLL_NAV_JS = `function sbScrollNav(box,dir){
var track=box.querySelector(".sb-shorts-track,.sb-cslider-track");
if(!track)return;
var max=track.scrollWidth-track.clientWidth,loop=box.classList.contains("sb-cslider");
/* carrossel de depoimentos dos templates: a seta passa um cartão por vez (o do Portal e os shorts andam ~uma tela) */
var kids=track.children,one=loop&&box.matches(".sb-af-car,.sb-rv-car,.sg-car")&&kids.length>1,gap=one?kids[1].offsetLeft-kids[0].offsetLeft:0;
if(loop&&dir>0&&track.scrollLeft>=max-4)track.scrollTo({left:0,behavior:"smooth"});
else if(loop&&dir<0&&track.scrollLeft<=4)track.scrollTo({left:max,behavior:"smooth"});
else if(one&&gap>0)track.scrollTo({left:Math.min(max,Math.max(0,(Math.round(track.scrollLeft/gap)+dir)*gap)),behavior:"smooth"});
else track.scrollBy({left:dir*track.clientWidth*0.8,behavior:"smooth"});
}`;
