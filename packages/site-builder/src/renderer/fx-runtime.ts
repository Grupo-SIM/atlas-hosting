import { FLOW_FIT_JS } from "./flow-fit.js";
import { PAGER_JS } from "./pager.js";
import { SCROLL_NAV_JS } from "./scroll-nav.js";
import { FR_STATUS_JS } from "./sorveteria.js";

/**
 * Script dos efeitos (entrada ao rolar, parallax, seguir o mouse, contador). É uma string porque roda de
 * duas formas: inline no HTML publicado e injetado pelo `FxRuntime` na prévia. Define `window.sbFx()`, que
 * liga os efeitos de todos os blocos com `data-fx` e devolve a função que desliga tudo. `sbFx(raiz)` procura
 * só dentro de `raiz` (miniaturas: `startSiteFx`, uma chamada por cartão em vez de várias varrendo a página).
 * Ao mudar o script, suba `FX_VERSION` (a prévia troca a versão carregada sem recarregar a página).
 *
 * `sbFx(raiz, { edit: true })` é o editor: liga só o que deixa ver as outras telas (setas, bolinhas e miniaturas dos
 * carrosséis, galerias, abas, "carregar mais", páginas da grade), sem autoplay, efeitos, arrastar nem textos trocados
 * pelo script. Cada carrossel ganha `data-sb-nav` com `__sbNav(passo)` e `__sbAt()` ([atual, total]) para os botões do
 * editor, e guarda o slide em `data-sb-at`: o editor desliga e liga de novo a cada mudança no site, e ele volta onde estava.
 * Desligar no editor não desfaz o que está na tela (a próxima ligação redesenha igual, sem piscar).
 */
export const FX_VERSION = 35;

/**
 * Formatação do contador (`data-sb-count`): `dec` casas decimais (o valor do HTML é "4.9" → 1 casa, ou `data-decimals`),
 * `sep` separa os milhares e `dsep` é o separador decimal (padrão ".", como o original do `vsl-milionario`; "," com
 * `data-dsep`). Fica em string própria para o teste rodar a mesma função que vai no navegador.
 */
export const COUNT_FMT_JS = String.raw`function sbCountFmt(n,dec,sep,dsep){var t=dec?Number(n).toFixed(dec):String(n);var i=t.split(".");var a=i[0];if(sep)a=a.replace(/\B(?=(\d{3})+(?!\d))/g,sep);return dec?a+dsep+i[1]:a}`;

/**
 * Valor do contador (`data-sb-count`) no instante `k` (0..1): vai de `from` (`data-from`, padrão 0) até `end`; com
 * casas decimais não arredonda. Fica em string própria para o teste rodar a mesma função que vai no navegador.
 */
export const COUNT_AT_JS =
  "function sbCountAt(from,end,k,dec){var v=from+(end-from)*k;return dec?v:Math.round(v)}";

export const FX_RUNTIME = `(function(){
if(window.sbFx&&window.__sbFxV===${FX_VERSION})return;
window.__sbFxV=${FX_VERSION};
${COUNT_FMT_JS}
${COUNT_AT_JS}
${FR_STATUS_JS}
${FLOW_FIT_JS}
${PAGER_JS}
${SCROLL_NAV_JS}
window.sbFx=function(root,opt){
var D=root||document;
var edit=!!(opt&&opt.edit);
var reduce=edit||(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
D.querySelectorAll(".sb").forEach(function(r){r.classList.add("sb-js");if(edit)r.classList.add("sb-ed")});
var par=[],mice=[],counted=[],off=[];
/* editor: slide guardado (data-sb-at) e os botões ‹ › do editor (__sbNav/__sbAt) */
function edAt(box,n){var v=Number(box.getAttribute("data-sb-at"));return edit&&v>0?Math.min(v,Math.max(0,n-1)):0}
function edKeep(box,i){if(edit)box.setAttribute("data-sb-at",String(i))}
function edNav(box,go,at){if(!edit)return;box.setAttribute("data-sb-nav","");box.__sbNav=go;box.__sbAt=at;off.push(function(){box.removeAttribute("data-sb-nav");box.__sbNav=null;box.__sbAt=null})}
var hoverFine=!!(window.matchMedia&&window.matchMedia("(hover: hover) and (pointer: fine)").matches);
/* inclinação 3D (hover "tilt"): segue o ponteiro, volta ao soltar; reflexo opcional de até 15% */
function frTilt(el,max,glare){
var rect=null,g=null,tm=0;
if(glare){
g=document.createElement("div");g.setAttribute("data-sb-glare","1");
g.style.cssText="position:absolute;inset:0;z-index:5;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity 400ms";
el.appendChild(g);
if(getComputedStyle(el).position==="static")el.style.position="relative";
}
function enter(){clearTimeout(tm);rect=el.getBoundingClientRect();el.style.transition="transform 400ms cubic-bezier(.03,.98,.52,.99)"}
function move(e){
if(!rect||!rect.width)return;
var x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
el.style.transform="perspective(1000px) rotateX("+(-(y-.5)*2*max).toFixed(2)+"deg) rotateY("+((x-.5)*2*max).toFixed(2)+"deg) scale3d(1.02,1.02,1.02)";
if(g){g.style.opacity="1";g.style.background="radial-gradient(circle at "+(x*100).toFixed(1)+"% "+(y*100).toFixed(1)+"%,rgba(255,255,255,.15),rgba(255,255,255,0) 60%)"}
}
function leave(){rect=null;el.style.transform="";if(g)g.style.opacity="0";tm=setTimeout(function(){el.style.transition=""},420)}
el.addEventListener("pointerenter",enter);
el.addEventListener("pointermove",move);
el.addEventListener("pointerleave",leave);
off.push(function(){clearTimeout(tm);el.removeEventListener("pointerenter",enter);el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",leave);el.style.transform="";el.style.transition="";if(g)g.remove()});
}
function resolve(blk,p){
if(!p)return blk;
var n=blk,ix=p.split(".");
for(var i=0;i<ix.length&&n;i++)n=n.children[Number(ix[i])-1];
return n||null;
}
function textNodes(el){
var out=[],w=document.createTreeWalker(el,4),n;
while((n=w.nextNode())){var m=/^\\s*(\\d[\\d.,]*)\\s*$/.exec(n.nodeValue||"");if(m)out.push({node:n,txt:m[1]})}
return out;
}
function prep(el){
var items=textNodes(el).map(function(t){
var end=parseInt(t.txt.replace(/\\D/g,""),10);
return {node:t.node,end:end,fmt:/[.,]/.test(t.txt),orig:t.node.nodeValue};
}).filter(function(i){return isFinite(i.end)});
el.__sbc=items;
items.forEach(function(i){i.node.nodeValue="0"});
off.push(function(){items.forEach(function(i){i.node.nodeValue=i.orig})});
}
function run(el){
var items=el.__sbc||[];
if(!items.length)return;
var t0=null;
function step(t){
if(t0===null)t0=t;
var k=Math.min(1,(t-t0)/1600),e=1-Math.pow(1-k,3);
items.forEach(function(i){
var v=Math.round(i.end*e);
i.node.nodeValue=i.fmt?v.toLocaleString("pt-BR"):String(v);
});
if(k<1)requestAnimationFrame(step);
}
requestAnimationFrame(step);
}
var io=null;
if("IntersectionObserver" in window&&!reduce){
io=new IntersectionObserver(function(es){
es.forEach(function(e){
if(!e.isIntersecting)return;
io.unobserve(e.target);
e.target.classList.add("sb-in");
if(e.target.__sbc)run(e.target);
if(e.target.__sbn)e.target.__sbn();
});
},{threshold:0.15});
off.push(function(){io.disconnect()});
}
/* editor: efeitos, parallax, seguir o mouse, coluna de anúncios e rodízio de anúncios ficam de fora */
if(!edit){
D.querySelectorAll("[data-fx]").forEach(function(blk){
if(blk.getAttribute("data-fx-ready"))return;
blk.setAttribute("data-fx-ready","1");
off.push(function(){blk.removeAttribute("data-fx-ready")});
var cfg=[];
try{cfg=JSON.parse(blk.getAttribute("data-fx")||"[]")}catch(e){return}
cfg.forEach(function(f){
var el=resolve(blk,f.p);
if(!el)return;
var list=f.each?Array.prototype.slice.call(el.children):[el];
list.forEach(function(t){
if(f.s&&!reduce){
t.setAttribute("data-sb-par",getComputedStyle(t).backgroundImage!=="none"?"bg":"el");
par.push({el:t,s:f.s});
}
if(f.m&&!reduce){
t.setAttribute("data-sb-mouse","1");
mice.push({el:t,m:f.m,x:0,y:0});
}
if(f.t&&!reduce&&hoverFine)frTilt(t,f.t,f.g);
if(!io){if(f.e)t.classList.add("sb-in");return}
if(f.c){prep(t)}
if(f.e||f.c)io.observe(t);
});
});
});
var ticking=false;
function frame(){
ticking=false;
var vh=window.innerHeight;
par.forEach(function(p){
var r=p.el.getBoundingClientRect();
if(r.bottom<-300||r.top>vh+300)return;
var d=(r.top+r.height/2-vh/2)*p.s*0.1;
var lim=p.el.getAttribute("data-sb-par")==="bg"?80:240;
p.el.style.setProperty("--sb-py",Math.max(-lim,Math.min(lim,d)).toFixed(1)+"px");
});
}
function onScroll(){if(!ticking){ticking=true;requestAnimationFrame(frame)}}
if(par.length){
window.addEventListener("scroll",onScroll,{passive:true});
window.addEventListener("resize",onScroll);
off.push(function(){window.removeEventListener("scroll",onScroll);window.removeEventListener("resize",onScroll)});
frame();
}
/* seguir o mouse: alvo = distância do ponteiro ao centro da tela (-1..1) x força x 6px, com suavização */
if(mice.length){
var tx=0,ty=0,raf=0;
function glide(){
raf=0;
var moving=false;
mice.forEach(function(p){
var gx=tx*p.m*6,gy=ty*p.m*6;
p.x+=(gx-p.x)*0.12;p.y+=(gy-p.y)*0.12;
if(Math.abs(gx-p.x)>0.2||Math.abs(gy-p.y)>0.2)moving=true;
p.el.style.setProperty("--sb-mx",p.x.toFixed(1)+"px");
p.el.style.setProperty("--sb-my",p.y.toFixed(1)+"px");
});
if(moving)raf=requestAnimationFrame(glide);
}
function onMove(e){
tx=(e.clientX/window.innerWidth-0.5)*2;ty=(e.clientY/window.innerHeight-0.5)*2;
if(!raf)raf=requestAnimationFrame(glide);
}
window.addEventListener("mousemove",onMove,{passive:true});
off.push(function(){
window.removeEventListener("mousemove",onMove);
if(raf)cancelAnimationFrame(raf);
mice.forEach(function(p){p.el.removeAttribute("data-sb-mouse");p.el.style.removeProperty("--sb-mx");p.el.style.removeProperty("--sb-my")});
});
}
/* coluna lateral que continua sobre os blocos de baixo: os anúncios descem até o fim do espaço vazio à direita
(FLOW_FIT_JS); de novo quando a página muda de tamanho (imagens carregando, "Mostrar mais", outra largura) */
window.sbFlowFit(D);
var ffRaf=0;
function ffLater(){if(!ffRaf)ffRaf=requestAnimationFrame(function(){ffRaf=0;window.sbFlowFit(D)})}
var ffRo=window.ResizeObserver?new ResizeObserver(ffLater):null;
if(ffRo)D.querySelectorAll(".sb").forEach(function(r){ffRo.observe(r);var mn=r.querySelector("main");if(mn)ffRo.observe(mn)});
window.addEventListener("resize",ffLater);
window.addEventListener("load",ffLater);
off.push(function(){if(ffRo)ffRo.disconnect();window.removeEventListener("resize",ffLater);window.removeEventListener("load",ffLater);if(ffRaf)cancelAnimationFrame(ffRaf);
D.querySelectorAll(".sb-news-sidecol[data-flow-h]").forEach(function(c){c.removeAttribute("data-flow-h");c.style.removeProperty("--sb-flow")})});
/* espaços com os mesmos anúncios: cada um que aparece na tela começa num anúncio diferente (página longa mostra mais
anúncios ao mesmo tempo; só repete quando há mais espaços que anúncios). Os fora da vista (coluna sem altura) não contam. */
var adUsed={};
function adSeen(el){var r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;for(var p=el.parentElement;p&&p!==D.body;p=p.parentElement){if(getComputedStyle(p).overflow==="visible")continue;var c=p.getBoundingClientRect();if(!(Math.min(r.right,c.right)-Math.max(r.left,c.left)>1&&Math.min(r.bottom,c.bottom)-Math.max(r.top,c.top)>1))return false}return true}
function adSrc(el){var m=/^(IMG|VIDEO)$/.test(el.tagName)?el:el.querySelector("img,video,iframe");return m?m.getAttribute("src")||"":""}
D.querySelectorAll(".sb-ad[data-ads]").forEach(function(ad){
if(ad.getAttribute("data-ad-ready"))return;
ad.setAttribute("data-ad-ready","1");
off.push(function(){ad.removeAttribute("data-ad-ready")});
var its=Array.prototype.slice.call(ad.querySelectorAll(".sb-ad-item"));
function play(v){var p=v.play();if(p&&p.catch)p.catch(function(){})}
function vid(el){return el.tagName==="VIDEO"?el:el.querySelector("video")}
/* GIF do rodízio: recomeça a animação quando chega a vez dele (escondido, ele continua rodando e apareceria no meio) */
var gifN=0;
function regif(el){var g=el.tagName==="IMG"?el:el.querySelector("img");if(!g)return;var s=g.getAttribute("src")||"";if(!/\\.gif(?:[?#]|$)/i.test(s))return;g.setAttribute("src",s.split("#")[0]+"#sb"+(++gifN))}
if(its.length<2){var v0=its[0]&&vid(its[0]);if(v0)play(v0);return}
var sec=(Number(ad.getAttribute("data-sec"))||6)*1000,cur=0,t=null;
/* barrinha de passagem: os traços das mídias que já passaram cheios, o da atual enchendo no tempo dela */
var bar=Array.prototype.slice.call(ad.querySelectorAll(".sb-ad-bar i"));
function seg(n,ms){
bar.forEach(function(b,k){b.classList.remove("run");b.classList.toggle("done",k<n)});
var b=bar[n];if(!b)return;
b.style.setProperty("--sb-ad-d",Math.max(0,ms)+"ms");void b.offsetWidth;b.classList.add("run");
}
function vms(v){return isFinite(v.duration)&&v.duration>0?v.duration*1000:60000}
var shown=false;
function show(n){
if(shown)regif(its[n]);shown=true;
cur=n;
its.forEach(function(el,k){
var on=k===n;
el.classList.toggle("on",on);
var v=vid(el);if(v){if(on){v.currentTime=0;play(v)}else v.pause()}
});
var v=vid(its[n]),ms=v?vms(v):(Number(its[n].getAttribute("data-sec"))*1000||sec);
seg(n,ms);
clearTimeout(t);
t=setTimeout(next,v?60000:ms);
}
function next(){show((cur+1)%its.length)}
its.forEach(function(el,k){var v=vid(el);if(v){v.addEventListener("ended",function(){if(cur===k)next()});v.addEventListener("loadedmetadata",function(){if(cur===k)seg(k,vms(v)-v.currentTime*1000)})}});
var first=0;
if(adSeen(ad)){var srcs=its.map(adSrc),key=srcs.slice().sort().join("|"),o=adUsed[key]||(adUsed[key]=[]),pick=-1;
for(var k=0;k<srcs.length;k++)if(o.indexOf(srcs[k])<0){pick=k;break}
/* todos já na tela: o que apareceu há mais tempo */
if(pick<0)pick=Math.max(0,srcs.indexOf(o[0]));
first=pick;var was=o.indexOf(srcs[first]);if(was>=0)o.splice(was,1);o.push(srcs[first])}
show(first);
off.push(function(){clearTimeout(t)});
});
}
/* carrossel de depoimentos: as setas ficam no NAV_RUNTIME (um cartão por vez); aqui passa sozinho um cartão a cada data-sec,
congela com o mouse em cima e liga as bolinhas (uma por posição: com 2 cartões na tela, 4 depoimentos dão 3 bolinhas) */
D.querySelectorAll(".sb-af-car,.sb-rv-car,.sg-car").forEach(function(c){
if(c.getAttribute("data-car-ready"))return;
c.setAttribute("data-car-ready","1");
off.push(function(){c.removeAttribute("data-car-ready")});
var tr=c.querySelector(".sb-cslider-track"),ds=Array.prototype.slice.call(c.querySelectorAll(".sb-af-dots button,.sb-rv-dots button,.sg-dots button")),hov=false,t=0;
if(!tr||!tr.children.length)return;
var ms=(Number(c.getAttribute("data-sec"))||5)*1000;
function step(){var k=tr.children;return k.length>1?k[1].offsetLeft-k[0].offsetLeft:k[0].getBoundingClientRect().width}
function max(){return tr.scrollWidth-tr.clientWidth}
function last(){var s=step();return s>0?Math.round(max()/s):0}
function pos(){var s=step();return tr.scrollLeft>=max()-4?last():s>0?Math.round(tr.scrollLeft/s):0}
function mark(){var m=pos(),l=last();ds.forEach(function(d,k){d.classList.toggle("on",k===m);d.style.display=k>l?"none":""})}
function to(k){tr.scrollTo({left:Math.min(max(),k*step()),behavior:"smooth"})}
function next(){if(tr.scrollLeft>=max()-4)tr.scrollTo({left:0,behavior:"smooth"});else to(pos()+1)}
function stop(){clearTimeout(t);t=0}
function play(){stop();if(reduce||hov)return;t=setTimeout(function(){if(!document.hidden)next();play()},ms)}
function click(e){var k=ds.indexOf(e.target.closest&&e.target.closest("button"));if(k>=0)to(k);if(k>=0||(e.target.closest&&e.target.closest(".sb-cslider-nav button")))play()}
function enter(){hov=true;stop()}
function leave(){hov=false;play()}
tr.addEventListener("scroll",mark,{passive:true});
window.addEventListener("resize",mark);
c.addEventListener("click",click);
c.addEventListener("mouseenter",enter);
c.addEventListener("mouseleave",leave);
mark();
play();
off.push(function(){stop();tr.removeEventListener("scroll",mark);window.removeEventListener("resize",mark);c.removeEventListener("click",click);c.removeEventListener("mouseenter",enter);c.removeEventListener("mouseleave",leave);ds.forEach(function(d){d.style.display=""})});
});
/* editor: setas dos carrosséis que rolam (no site ficam no NAV_RUNTIME, que o editor não carrega) e os botões do editor */
if(edit)D.querySelectorAll(".sb-shorts,.sb-cslider").forEach(function(box){
var tr=box.querySelector(".sb-shorts-track,.sb-cslider-track");
if(!tr||tr.children.length<2)return;
function navClick(e){var a=e.target.closest&&e.target.closest(".sb-shorts-nav button,.sb-cslider-nav button");if(!a||a.closest(".sb-shorts,.sb-cslider")!==box)return;sbScrollNav(box,Array.prototype.indexOf.call(a.parentNode.children,a)===0?-1:1)}
box.addEventListener("click",navClick);
off.push(function(){box.removeEventListener("click",navClick)});
function gap(){var k=tr.children;return k.length>1?k[1].offsetLeft-k[0].offsetLeft:0}
edNav(box,function(d){sbScrollNav(box,d<0?-1:1)},function(){var g=gap(),max=tr.scrollWidth-tr.clientWidth,all=g>0?Math.round(max/g)+1:1;return [tr.scrollLeft>=max-4?all-1:g>0?Math.round(tr.scrollLeft/g):0,all]});
});
if(!edit)D.querySelectorAll("[data-sb-count]").forEach(function(el){
if(el.getAttribute("data-cnt-ready"))return;
el.setAttribute("data-cnt-ready","1");
var orig=el.textContent,end=Number(el.getAttribute("data-sb-count"))||0,ms=Number(el.getAttribute("data-ms"))||2000;
var pre=el.getAttribute("data-prefix")||"",suf=el.getAttribute("data-suffix")||"",sep=el.getAttribute("data-sep")||"";
var dec=el.getAttribute("data-decimals"),dsep=el.getAttribute("data-dsep")||".",from0=Number(el.getAttribute("data-from"))||0;
if(dec===null){var dm=String(el.getAttribute("data-sb-count")).split(".")[1];dec=dm?dm.length:0}dec=Math.min(6,Math.max(0,Number(dec)||0));
function fmt(n){return pre+sbCountFmt(n,dec,sep,dsep)+suf}
off.push(function(){el.removeAttribute("data-cnt-ready");el.__sbn=null;el.textContent=orig});
if(!io)return;
el.textContent=fmt(from0);
el.__sbn=function(){
var t0=null;
function step(t){
if(t0===null)t0=t;
var k=Math.min(1,(t-t0)/ms);
el.textContent=fmt(sbCountAt(from0,end,k,dec));
if(k<1)requestAnimationFrame(step);
}
requestAnimationFrame(step);
};
io.observe(el);
});
D.querySelectorAll("[data-sb-slider]").forEach(function(box){
if(box.getAttribute("data-sl-ready"))return;
box.setAttribute("data-sl-ready","1");
var track=box.querySelector(".cp-slider-track,.cm-track"),dots=Array.prototype.slice.call(box.querySelectorAll(".cp-dot,.cm-dot"));
var orig=Array.prototype.slice.call(track.children),n=orig.length;
off.push(function(){box.removeAttribute("data-sl-ready")});
if(n<2)return;
var speed=Number(box.getAttribute("data-speed"))||1000,delay=Number(box.getAttribute("data-delay"))||3000;
var cur=0,t=null,ac=new AbortController(),opt={signal:ac.signal};
var clones=edit?[]:orig.slice(0,Math.min(n,4)).map(function(s){var c=s.cloneNode(true);c.setAttribute("aria-hidden","true");track.appendChild(c);return c});
function gap(){return orig[1].offsetLeft-orig[0].offsetLeft}
function place(px,anim){track.style.transition=anim?"transform "+speed+"ms ease":"none";track.style.transform="translate3d("+px+"px,0,0)"}
function mark(){dots.forEach(function(d,k){d.classList.toggle("on",k===cur%n)})}
function go(i,anim){cur=i;place(-i*gap(),anim);mark();edKeep(box,i)}
function wrap(){if(cur>=n){go(cur-n,false);track.offsetHeight}}
function stop(){clearTimeout(t);t=null}
var hov=false;
function play(){stop();if(reduce||hov)return;t=setTimeout(function(){wrap();go(cur+1,true);play()},delay+speed)}
track.addEventListener("transitionend",wrap,opt);
dots.forEach(function(d,k){d.addEventListener("click",function(){wrap();go(k,true);play()},opt)});
box.addEventListener("mouseenter",function(){hov=true;stop()},opt);
box.addEventListener("mouseleave",function(){hov=false;play()},opt);
window.addEventListener("resize",function(){go(cur,false)},opt);
if(edit){
go(edAt(box,n),false);
edNav(box,function(d){go(((cur+d)%n+n)%n,true)},function(){return [cur,n]});
off.push(function(){ac.abort()});
return;
}
var sx=null,dx=0,moved=false;
track.addEventListener("dragstart",function(e){e.preventDefault()},opt);
track.addEventListener("pointerdown",function(e){wrap();sx=e.clientX;dx=0;moved=false;stop();track.style.cursor="grabbing"},opt);
window.addEventListener("pointermove",function(e){if(sx===null)return;dx=e.clientX-sx;if(Math.abs(dx)>5)moved=true;place(-cur*gap()+dx,false)},opt);
function release(){
if(sx===null)return;
sx=null;track.style.cursor="";
if(dx<-40)go(cur+1,true);
else if(dx>40){if(cur===0){go(n,false);track.offsetHeight}go(cur-1,true)}
else go(cur,true);
play();
}
window.addEventListener("pointerup",release,opt);
window.addEventListener("pointercancel",release,opt);
track.addEventListener("click",function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false}},{capture:true,signal:ac.signal});
play();
off.push(function(){stop();ac.abort();clones.forEach(function(c){c.remove()});track.style.transition="";track.style.transform="";track.style.cursor="";cur=0;mark()});
});
/* Atlas: o cabeçalho vira pílula ao rolar a página */
var atHead=edit?null:D.querySelector(".at-head");
if(atHead){var atOn=function(){atHead.classList.toggle("is-scrolled",window.scrollY>24)};window.addEventListener("scroll",atOn,{passive:true});atOn();off.push(function(){window.removeEventListener("scroll",atOn);atHead.classList.remove("is-scrolled")})}
/* SIM: carrossel em laço ([data-si-car]) e Esc fecha o menu lateral (#sb-burger) */
D.querySelectorAll("[data-si-car]").forEach(function(box){
if(box.getAttribute("data-si-ready"))return;
box.setAttribute("data-si-ready","1");
var view=box.querySelector(".si-car-view"),track=box.querySelector(".si-car-track"),dotsEl=box.querySelector(".si-car-dots");
var orig=Array.prototype.slice.call(track.children),n=orig.length;
var pb=box.querySelector(".si-car-arrow.prev"),nb=box.querySelector(".si-car-arrow.next");
var speed=Number(box.getAttribute("data-speed"))||500,delay=Number(box.getAttribute("data-delay"))||5000;
var pause=box.getAttribute("data-pause")!=="0",max=Number(box.getAttribute("data-max"))||1,page=box.getAttribute("data-adv")==="page";
if(box.getAttribute("data-fade")){
/* transição em fade (data-fade): slides empilhados, o atual ganha .on; sem laço de clones */
var fsl=Array.prototype.slice.call(track.children),fn=fsl.length,fcur=0,ft=null,fdots=[],fac=new AbortController(),fo={signal:fac.signal};
var fcf=box.getAttribute("data-effect")==="coverflow";
var ffol=box.getAttribute("data-follow")&&box.parentElement?box.parentElement.querySelector("[data-sb-follow]"):null;
/* data-follow (destaque da Vitrine, "passam juntas"): a lista ao lado mostra as 3 matérias seguintes à do slide */
function ffollow(){if(!ffol||!fsl[fcur])return;var cp=Number(fsl[fcur].getAttribute("data-post"))||0,its=ffol.children,m=its.length;for(var q=0;q<m;q++){var it=its[q],r=((Number(it.getAttribute("data-post"))||0)-cp+m)%m;if(r>=1&&r<=3){it.removeAttribute("data-off");it.style.order=String(r)}else{it.setAttribute("data-off","");it.style.order=""}}}
function fshow(i){fcur=(i+fn)%fn;edKeep(box,fcur);fsl.forEach(function(x,k){x.classList.toggle("on",k===fcur);if(fcf){x.classList.toggle("is-prev",fn>2&&k===(fcur-1+fn)%fn);x.classList.toggle("is-next",fn>1&&k===(fcur+1)%fn)}});fdots.forEach(function(d,k){d.classList.toggle("on",k===fcur)});ffollow()}
function fstop(){clearTimeout(ft);ft=null}
var fhov=false;
function fplay(){fstop();if(reduce||fhov||fn<2||box.getAttribute("data-autoplay")==="0")return;ft=setTimeout(function(){fshow(fcur+1);fplay()},delay+speed)}
if(fn>1){
if(dotsEl&&box.getAttribute("data-dots")){for(var fk=0;fk<fn;fk++){(function(k){var b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Slide "+(k+1));b.addEventListener("click",function(){fshow(k);fplay()},fo);dotsEl.appendChild(b);fdots.push(b)})(fk)}}
if(nb)nb.addEventListener("click",function(){fshow(fcur+1);fplay()},fo);
if(pb)pb.addEventListener("click",function(){fshow(fcur-1);fplay()},fo);
if(pause){box.addEventListener("mouseenter",function(){fhov=true;fstop()},fo);box.addEventListener("mouseleave",function(){fhov=false;fplay()},fo)}
edNav(box,function(d){fshow(fcur+d)},function(){return [fcur,fn]});
}
box.classList.toggle("is-static",fn<2);
fshow(edAt(box,fn));fplay();
off.push(function(){fstop();fac.abort();fdots.forEach(function(d){d.remove()});box.removeAttribute("data-si-ready");if(!edit){box.classList.remove("is-static");fshow(0)}});
return;
}
var ac=new AbortController(),opt={signal:ac.signal};
var cur=edAt(box,n),t=null,clones=[],pv=1,stat=false,dots=[],hov=false;
function pvNow(){return Math.max(1,parseInt(getComputedStyle(box).getPropertyValue("--si-pv"),10)||1)}
function by(){return page?Math.max(1,pv):1}
function step(){return orig.length>1?orig[1].offsetLeft-orig[0].offsetLeft:orig[0].offsetWidth}
function place(px,anim){track.style.transition=anim?"transform "+speed+"ms ease":"none";track.style.transform="translate3d("+px+"px,0,0)"}
function mark(){dots.forEach(function(d,k){d.classList.toggle("on",k===cur%n)})}
function go(i,anim){cur=i;place(-i*step(),anim);mark();edKeep(box,i)}
function wrap(){if(cur>=n){go(cur-n,false);track.offsetHeight}}
function stop(){clearTimeout(t);t=null}
function play(){stop();if(reduce||hov||stat||box.getAttribute("data-autoplay")==="0")return;t=setTimeout(function(){wrap();go(cur+by(),true);play()},delay+speed)}
function build(){
clones.forEach(function(c){c.remove()});clones=[];
pv=pvNow();stat=n<=pv;
box.classList.toggle("is-static",stat);
if(stat){track.style.transform="";stop();return}
clones=edit?[]:orig.slice(0,Math.min(n,max)).map(function(s){var c=s.cloneNode(true);c.setAttribute("aria-hidden","true");track.appendChild(c);return c});
if(dotsEl&&box.getAttribute("data-dots")&&!dots.length){
for(var k=0;k<n;k++){(function(k){var b=document.createElement("button");b.type="button";b.setAttribute("aria-label","Slide "+(k+1));b.addEventListener("click",function(){wrap();go(edit?Math.min(k,edLast()):k,true);play()},opt);dotsEl.appendChild(b);dots.push(b)})(k)}
}
go(edit?Math.min(cur,edLast()):cur%n,false);
}
/* editor (sem clones): o último passo mostra os últimos itens e a volta vai direto ao começo */
function edLast(){return Math.max(0,n-pv)}
function edStep(d){if(stat)return;var last=edLast(),i=cur+d*by();go(i>last?(cur>=last?0:last):i<0?(cur<=0?last:0):i,true)}
build();
track.addEventListener("transitionend",function(e){if(e.target===track)wrap()},opt);
if(nb)nb.addEventListener("click",function(){if(edit){edStep(1);return}wrap();go(cur+by(),true);play()},opt);
if(pb)pb.addEventListener("click",function(){if(edit){edStep(-1);return}if(cur<by()){go(cur+n,false);track.offsetHeight}go(cur-by(),true);play()},opt);
if(pause){box.addEventListener("mouseenter",function(){hov=true;stop()},opt);box.addEventListener("mouseleave",function(){hov=false;play()},opt)}
window.addEventListener("resize",function(){if(pvNow()!==pv||stat)build();else go(cur,false)},opt);
edNav(box,function(d){edStep(d<0?-1:1)},function(){return [cur,stat?1:edLast()+1]});
if(!edit){
var sx=null,dx=0,moved=false;
track.addEventListener("dragstart",function(e){e.preventDefault()},opt);
track.addEventListener("pointerdown",function(e){if(stat)return;wrap();sx=e.clientX;dx=0;moved=false;stop()},opt);
window.addEventListener("pointermove",function(e){if(sx===null)return;dx=e.clientX-sx;if(Math.abs(dx)>5)moved=true;place(-cur*step()+dx,false)},opt);
function release(){if(sx===null)return;sx=null;if(dx<-40)go(cur+by(),true);else if(dx>40){if(cur<by()){go(cur+n,false);track.offsetHeight}go(cur-by(),true)}else go(cur,true);play()}
window.addEventListener("pointerup",release,opt);
window.addEventListener("pointercancel",release,opt);
track.addEventListener("click",function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false}},{capture:true,signal:ac.signal});
}
play();
off.push(function(){stop();ac.abort();clones.forEach(function(c){c.remove()});dots.forEach(function(d){d.remove()});box.removeAttribute("data-si-ready");if(!edit){box.classList.remove("is-static");track.style.transition="";track.style.transform=""}});
});
/* editor: menus, vídeo que vira player, Lottie e cabeçalhos que reagem à rolagem ficam de fora */
if(!edit){
var siBurger=document.getElementById("sb-burger");
if(siBurger&&D.querySelector(".si-drawer,.pg-drop,.vv-drawer,.sa-drawer,.fr-full")){
var siKey=function(e){if(e.key==="Escape")siBurger.checked=false};
document.addEventListener("keydown",siKey);
off.push(function(){document.removeEventListener("keydown",siKey)});
}
/* PagaTG: o menu suspenso fecha ao clicar num item (âncora da própria página não recarrega) */
D.querySelectorAll(".pg-drop a").forEach(function(a){
var pgClose=function(){var b=document.getElementById("sb-burger");if(b)b.checked=false};
a.addEventListener("click",pgClose);
off.push(function(){a.removeEventListener("click",pgClose)});
});
/* O Outro Lado da Internet: a capa do vídeo vira o player no mesmo lugar, com autoplay */
D.querySelectorAll("[data-ol-video]").forEach(function(a){
var go=function(e){
var src=a.getAttribute("data-ol-video")||"";
if(!/^https:\\/\\/(player\\.vimeo\\.com\\/video\\/|www\\.youtube-nocookie\\.com\\/embed\\/|www\\.tiktok\\.com\\/player\\/v1\\/|www\\.instagram\\.com\\/(p|reel|tv)\\/|www\\.facebook\\.com\\/plugins\\/video\\.php)/.test(src))return;
e.preventDefault();
var f=document.createElement("iframe"),auto=src.indexOf("https://www.instagram.com/")===0?"":src.indexOf("https://www.facebook.com/")===0?"autoplay=true":"autoplay=1";
f.src=auto?src+(src.indexOf("?")<0?"?":"&")+auto:src;
f.allow="autoplay; fullscreen; picture-in-picture";f.allowFullscreen=true;f.title="Vídeo";
a.parentNode.replaceChild(f,a);
off.push(function(){if(f.parentNode)f.parentNode.replaceChild(a,f)});
};
a.addEventListener("click",go);
off.push(function(){a.removeEventListener("click",go)});
});
/* Lottie: o player (lottie_light) só é baixado quando a página tem [data-sb-lottie] */
var lots=D.querySelectorAll("[data-sb-lottie]");
if(lots.length&&!reduce){
var anims=[];
off.push(function(){anims.forEach(function(a){try{a.destroy()}catch(e){}});anims=[]});
var startLot=function(){
lots.forEach(function(el){
if(el.getAttribute("data-lot-ready")||!window.lottie)return;
el.setAttribute("data-lot-ready","1");
var url=el.getAttribute("data-sb-lottie")||"";
if(!/^(https?:\\/\\/|\\/)/.test(url))return;
try{anims.push(window.lottie.loadAnimation({container:el,renderer:"svg",loop:el.getAttribute("data-loop")!=="no",autoplay:el.getAttribute("data-autoplay")!=="no",path:url}));var a=anims[anims.length-1];a.setSpeed(Number(el.getAttribute("data-speed"))||1)}catch(e){}
});
};
off.push(function(){lots.forEach(function(el){el.removeAttribute("data-lot-ready");el.textContent=""})});
if(window.lottie)startLot();
else{
var ls=document.getElementById("sb-lottie-js");
if(!ls){ls=document.createElement("script");ls.id="sb-lottie-js";ls.async=true;ls.src="https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie_light.min.js";document.head.appendChild(ls)}
ls.addEventListener("load",startLot);
}
}
/* Seguidores em Alta: cabeçalho transparente -> branco após 60px; some ao descer e volta ao subir */
D.querySelectorAll(".sg-head").forEach(function(h){
var last=0,ticking=false;
function y(e){var t=e&&e.target;return t&&t!==document&&typeof t.scrollTop==="number"?t.scrollTop:(window.pageYOffset||0)}
function upd(e){
ticking=false;
var v=y(e),open=h.querySelector(".sb-burger-input");
h.classList.toggle("is-scrolled",v>60);
if(v>60&&v>last&&!(open&&open.checked))h.classList.add("is-hidden");
else if(v<last||v<=60)h.classList.remove("is-hidden");
last=v;
}
function on(e){if(!ticking){ticking=true;requestAnimationFrame(function(){upd(e)})}}
document.addEventListener("scroll",on,{capture:true,passive:true});
off.push(function(){document.removeEventListener("scroll",on,{capture:true});h.classList.remove("is-scrolled","is-hidden")});
});
}
/* Seguidores em Alta: páginas numeradas ou "carregar mais" nas listas (sem JS aparece tudo) */
D.querySelectorAll(".sg-grid-wrap[data-pager=pages]").forEach(function(w){
var step=Number(w.getAttribute("data-step"))||6,cards=w.querySelectorAll(".sb-post-card"),bs=w.querySelectorAll(".sg-pages [data-page]");
function go(n){
Array.prototype.forEach.call(cards,function(c,i){if(i>=n*step&&i<(n+1)*step)c.removeAttribute("data-sg-hide");else c.setAttribute("data-sg-hide","")});
Array.prototype.forEach.call(bs,function(b){if(Number(b.getAttribute("data-page"))===n)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
}
function click(e){var b=e.target.closest(".sg-pages [data-page]");if(!b)return;go(Number(b.getAttribute("data-page")));var r=w.getBoundingClientRect();if(r.top<0)scrollBy(0,r.top-120)}
w.addEventListener("click",click);
off.push(function(){w.removeEventListener("click",click);go(0)});
});
D.querySelectorAll(".sg-grid-wrap[data-step]:not([data-pager])").forEach(function(w){
var step=Number(w.getAttribute("data-step"))||6,btn=w.querySelector(".sg-more");
function hid(){return Array.prototype.filter.call(w.querySelectorAll("[data-sg-hide]"),function(c){return c.style.display!=="none"})}
function shown(){return Array.prototype.filter.call(w.querySelectorAll(".sb-post-card:not([data-sg-hide])"),function(c){return c.style.display!=="none"}).length}
function reveal(){
var h=hid();
for(var i=0;i<step&&i<h.length;i++)h[i].removeAttribute("data-sg-hide");
if(btn&&!hid().length)btn.hidden=true;
}
function click(e){if(!edit&&e.target.closest(".sg-more"))reveal()}
w.addEventListener("click",click);
var t=setTimeout(function(){if(shown()<step)reveal();if(btn&&!edit)btn.hidden=!hid().length},0);
off.push(function(){clearTimeout(t);w.removeEventListener("click",click);if(btn)btn.hidden=false});
});
/* editor: o que navega, compartilha ou troca texto (datas) fica de fora */
if(!edit){
/* Seletor de categoria (opções com data-href): escolher abre a página da categoria */
function selNav(e){
var s=e.target;
if(!s||!s.matches||!s.matches(".sg-search select,.sg-side-cats select,.sb-mag-cats select,.sb-sidebar .sb-select")||!s.value)return;
var o=s.options[s.selectedIndex],u=o&&o.getAttribute("data-href");
if(u)location.href=u;
}
document.addEventListener("change",selNav);
off.push(function(){document.removeEventListener("change",selNav)});
/* Holofote: data relativa dos cartões ("há 10 horas"); o HTML estático leva a data absoluta */
D.querySelectorAll("[data-hf-ago]").forEach(function(el){
var t=Date.parse(el.getAttribute("datetime")||"");
if(isNaN(t))return;
var s=(Date.now()-t)/1000,n,u;
if(s<0)return;
if(s<3600){n=Math.max(1,Math.floor(s/60));u=n===1?"minuto":"minutos"}
else if(s<86400){n=Math.floor(s/3600);u=n===1?"hora":"horas"}
else if(s<604800){n=Math.floor(s/86400);u=n===1?"dia":"dias"}
else if(s<2592000){n=Math.floor(s/604800);u=n===1?"semana":"semanas"}
else{n=Math.floor(s/2592000);u=n===1?"mês":"meses"}
el.textContent="há "+n+" "+u;
});
/* Diário Aberto: links de compartilhar (o endereço absoluto só existe no navegador) e formulários sem backend */
function ddNet(e){
var s=e.target&&e.target.closest&&e.target.closest(".dd-share");
if(!s)return;
var u,t=s.getAttribute("data-title")||document.title;
try{u=new URL(s.getAttribute("data-url")||location.href,location.href).href}catch(x){u=location.href}
var enc=encodeURIComponent,L={facebook:"https://www.facebook.com/sharer/sharer.php?u="+enc(u),linkedin:"https://www.linkedin.com/sharing/share-offsite/?url="+enc(u),twitter:"https://twitter.com/intent/tweet?url="+enc(u)+"&text="+enc(t),whatsapp:"https://api.whatsapp.com/send?text="+enc(t+" "+u)};
s.querySelectorAll("a[data-dd-net]").forEach(function(a){var h=L[a.getAttribute("data-dd-net")];if(h)a.setAttribute("href",h)});
}
function ddForm(e){
var f=e.target;
if(!f||!f.matches||!f.matches("form[data-dd-form]")||f.getAttribute("action"))return;
e.preventDefault();
f.setAttribute("data-done","");
}
document.addEventListener("mouseover",ddNet);
document.addEventListener("focusin",ddNet);
document.addEventListener("touchstart",ddNet,{passive:true});
document.addEventListener("submit",ddForm);
off.push(function(){document.removeEventListener("mouseover",ddNet);document.removeEventListener("focusin",ddNet);document.removeEventListener("touchstart",ddNet);document.removeEventListener("submit",ddForm)});
/* Zyrion: data de hoje, slider do destaque, carrossel das seções, busca em tela cheia */
D.querySelectorAll("[data-sb-today]").forEach(function(el){
try{el.textContent=new Intl.DateTimeFormat("pt-BR",{day:"numeric",month:"long",year:"numeric"}).format(new Date())}catch(x){}
});
}
function zyRun(box,trackSel,opt){
if(box.getAttribute("data-zy-ready"))return;
box.setAttribute("data-zy-ready","1");
var track=box.querySelector(trackSel);
if(!track||track.children.length<2){return}
var n=track.children.length,cur=0,t=null,hov=false,ac=new AbortController(),o={signal:ac.signal};
var speed=Number(box.getAttribute("data-speed"))||opt.speed,delay=Number(box.getAttribute("data-delay"))||opt.delay;
var clone=null,loop=opt.loop&&!edit;
if(loop){clone=track.children[0].cloneNode(true);clone.setAttribute("aria-hidden","true");track.appendChild(clone)}
function per(){return Number(getComputedStyle(box).getPropertyValue("--zy-per"))||1}
function span(){var a=track.children[0],b=track.children[1];return b.offsetLeft-a.offsetLeft}
function maxI(){return loop?n:Math.max(0,n-per())}
function place(i,anim){track.style.transition=anim?"transform "+speed+"ms ease":"none";track.style.transform="translate3d("+(-i*span())+"px,0,0)"}
function go(i,anim){cur=i;place(i,anim);edKeep(box,i)}
function fix(){if(loop&&cur>=n){go(0,false);track.offsetHeight}}
function next(){fix();if(!loop&&cur>=maxI()){go(0,true)}else go(cur+1,true)}
function prev(){fix();if(cur<=0){if(loop){go(n,false);track.offsetHeight;go(n-1,true)}else go(maxI(),true)}else go(cur-1,true)}
function stop(){clearTimeout(t);t=null}
function play(){stop();if(reduce||hov)return;t=setTimeout(function(){next();play()},delay+speed)}
track.addEventListener("transitionend",fix,o);
if(opt.hover){box.addEventListener("mouseenter",function(){hov=true;stop()},o);box.addEventListener("mouseleave",function(){hov=false;play()},o)}
var arrows=box.querySelectorAll(".zy-car-nav button");
if(arrows[0])arrows[0].addEventListener("click",function(){prev();play()},o);
if(arrows[1])arrows[1].addEventListener("click",function(){next();play()},o);
window.addEventListener("resize",function(){go(Math.min(cur,maxI()),false)},o);
/* editor (sem o clone do laço): volta onde estava, sem arrastar */
if(edit){
go(Math.min(edAt(box,n),maxI()),false);
edNav(box,function(d){if(d<0)prev();else next()},function(){return [cur,maxI()+1]});
off.push(function(){ac.abort();box.removeAttribute("data-zy-ready")});
return;
}
var sx=null,dx=0,moved=false;
track.addEventListener("dragstart",function(e){e.preventDefault()},o);
track.addEventListener("pointerdown",function(e){fix();sx=e.clientX;dx=0;moved=false;stop();track.style.cursor="grabbing"},o);
window.addEventListener("pointermove",function(e){if(sx===null)return;dx=e.clientX-sx;if(Math.abs(dx)>5)moved=true;place(cur-dx/span(),false)},o);
function release(){if(sx===null)return;sx=null;track.style.cursor="";if(dx<-40)next();else if(dx>40)prev();else go(cur,true);play()}
window.addEventListener("pointerup",release,o);
window.addEventListener("pointercancel",release,o);
track.addEventListener("click",function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false}},{capture:true,signal:ac.signal});
play();
off.push(function(){stop();ac.abort();if(clone)clone.remove();track.style.transition="";track.style.transform="";track.style.cursor="";box.removeAttribute("data-zy-ready")});
}
D.querySelectorAll("[data-zy-slider]").forEach(function(b){zyRun(b,".zy-sl-track",{loop:true,speed:800,delay:5000,hover:true})});
D.querySelectorAll("[data-zy-car]").forEach(function(b){zyRun(b,".zy-car-track",{loop:false,speed:500,delay:5000,hover:true})});
var zySearch=edit?null:document.getElementById("zy-search");
if(zySearch){
var zyKey=function(e){if(e.key==="Escape"&&zySearch.checked)zySearch.checked=false};
var zyChg=function(){if(zySearch.checked){var i=D.querySelector(".zy-overlay input[type=search]");if(i)setTimeout(function(){i.focus()},60)}};
document.addEventListener("keydown",zyKey);
zySearch.addEventListener("change",zyChg);
off.push(function(){document.removeEventListener("keydown",zyKey);zySearch.removeEventListener("change",zyChg)});
}
/* Paginação de qualquer bloco de posts ("De onde vêm os posts" → Paginação): ver renderer/pager.ts */
if(!edit)off.push(window.sbPager(D));
/* Marketing Raiz: paginação numerada da grade (sem JS aparece tudo) */
D.querySelectorAll("[data-mr-pages]").forEach(function(w){
var per=Number(w.getAttribute("data-mr-pages"))||10,pager=w.querySelector(".mr-pager");
if(!pager||w.getAttribute("data-mr-ready"))return;
w.setAttribute("data-mr-ready","1");
var cur=1;
function cards(){return Array.prototype.filter.call(w.querySelectorAll(".mr-card"),function(c){return c.style.display!=="none"})}
function show(n){
var list=cards(),pages=Math.max(1,Math.ceil(list.length/per));
cur=Math.min(Math.max(1,n),pages);
list.forEach(function(c,i){if(Math.floor(i/per)+1===cur)c.removeAttribute("data-mr-hide");else c.setAttribute("data-mr-hide","")});
Array.prototype.forEach.call(pager.children,function(b,k){b.hidden=k>=pages;b.classList.toggle("on",k+1===cur)});
edKeep(w,cur);
}
function click(e){
var b=e.target.closest&&e.target.closest("[data-mr-go]");
if(!b)return;
show(Number(b.getAttribute("data-mr-go")));
try{w.scrollIntoView({behavior:"smooth",block:"start"})}catch(x){}
}
pager.addEventListener("click",click);
show(edit?Number(w.getAttribute("data-sb-at"))||1:1);
off.push(function(){
w.removeAttribute("data-mr-ready");
pager.removeEventListener("click",click);
w.querySelectorAll("[data-mr-hide]").forEach(function(c){c.removeAttribute("data-mr-hide")});
Array.prototype.forEach.call(pager.children,function(b,k){b.hidden=false;b.classList.toggle("on",k===0)});
});
});
/* Marketing Raiz: carrossel de mídia com miniaturas (efeito slide, autoplay, laço, pausa no hover, setas). Slides
escondidos na tela atual (ex.: sem arte de computador) ficam fora da conta; a faixa de miniaturas (repetida para fechar
o laço) anda junto, com a miniatura do slide atual na ponta esquerda, como o swiper do original. */
D.querySelectorAll("[data-mr-media]").forEach(function(box){
if(box.getAttribute("data-mr-ready"))return;
box.setAttribute("data-mr-ready","1");
var track=box.querySelector(".mr-media-track"),kids=track?Array.prototype.slice.call(track.children):[],strip=box.querySelector(".mr-thumbs-track"),th=Array.prototype.slice.call(box.querySelectorAll(".mr-thumb-btn"));
off.push(function(){box.removeAttribute("data-mr-ready")});
if(kids.length<2)return;
var sec=(Number(box.getAttribute("data-mr-media"))||5)*1000,speed=Number(box.getAttribute("data-speed"))||500;
var cur=0,n=kids.length,t=null,hov=false,ac=new AbortController(),o={signal:ac.signal};
function shown(el){return window.getComputedStyle(el).display!=="none"}
/* editor: volta ao slide onde estava sem a animação; a transição liga depois */
function ease(on){var v=on?"transform "+speed+"ms ease":"none";track.style.transition=v;if(strip)strip.style.transition=v}
ease(!edit);
function go(i){var vis=kids.filter(shown),tv=th.filter(shown);n=vis.length||1;cur=(i+n)%n;
track.style.transform="translate3d("+(-cur*100)+"%,0,0)";
tv.forEach(function(b,k){b.classList.toggle("on",k===cur)});th.forEach(function(b){if(!shown(b))b.classList.remove("on")});
if(strip&&tv[1])strip.style.transform="translate3d("+(-cur*(tv[1].offsetLeft-tv[0].offsetLeft))+"px,0,0)";
edKeep(box,cur)}
function stop(){clearTimeout(t);t=null}
function play(){stop();if(reduce||hov)return;t=setTimeout(function(){go(cur+1);play()},sec)}
th.forEach(function(b){b.addEventListener("click",function(){var k=th.filter(shown).indexOf(b);if(k<0)return;go(k%Math.max(1,kids.filter(shown).length));play()},o)});
box.querySelectorAll(".mr-arrows button").forEach(function(b,k){b.addEventListener("click",function(){go(cur+(k===0?-1:1));play()},o)});
box.addEventListener("mouseenter",function(){hov=true;stop()},o);
box.addEventListener("mouseleave",function(){hov=false;play()},o);
window.addEventListener("resize",function(){ease(false);go(cur);void track.offsetHeight;ease(true)},o);
go(edAt(box,n));
if(edit){void track.offsetHeight;ease(true)}
edNav(box,function(d){go(cur+d)},function(){return [cur,n]});
play();
off.push(function(){stop();ac.abort();if(edit)return;track.style.transition="";track.style.transform="";if(strip){strip.style.transition="";strip.style.transform=""}th.forEach(function(b,k){b.classList.toggle("on",k===0)})});
});
/* editor: botão atrasado, telas do funil (no editor ficam todas à mostra), voltar ao topo, antes/depois, contagem
regressiva, palavra girando e gavetas ficam de fora */
if(!edit){
/* Marketing Raiz: botão que aparece depois de N segundos (e então pulsa) */
D.querySelectorAll("[data-mr-delay]").forEach(function(el){
if(el.getAttribute("data-mr-ready"))return;
el.setAttribute("data-mr-ready","1");
var t=setTimeout(function(){el.classList.add("on")},(Number(el.getAttribute("data-mr-delay"))||0)*1000);
off.push(function(){clearTimeout(t);el.classList.remove("on");el.removeAttribute("data-mr-ready")});
});
/* Marketing Raiz: telas do funil e do quiz (fade de ~600 ms entre telas; a tela "analisando" roda a barra e avança sozinha) */
D.querySelectorAll("[data-mr-flow]").forEach(function(fl){
if(fl.getAttribute("data-mr-ready"))return;
fl.setAttribute("data-mr-ready","1");
var sc=Array.prototype.filter.call(fl.children,function(c){return c.classList.contains("mr-step")});
if(!sc.length)return;
var cur=0,busy=false,timers=[],iv=null;
function clear(){timers.forEach(clearTimeout);timers=[];if(iv){clearInterval(iv);iv=null}}
function bar(b,i){
var fill=b.querySelector(".mr-bar-fill"),v=Number(b.getAttribute("data-start"));
if(!isFinite(v))v=5;
var st=Number(b.getAttribute("data-step"))||3.7,ms=Number(b.getAttribute("data-interval"))||250;
b.classList.remove("done");
function paint(){var w=Math.min(100,v);fill.style.width=w+"%";fill.textContent=(Math.round(w*10)/10)+"%"}
paint();
iv=setInterval(function(){
v+=st;
if(v>=100){
v=100;clearInterval(iv);iv=null;paint();b.classList.add("done");
timers.push(setTimeout(function(){go(i+1)},2000));
return;
}
paint();
},ms);
}
function enter(i){
var s=sc[i];
s.classList.add("show");
void s.offsetHeight;
s.classList.add("vis");
busy=false;
var b=s.querySelector(".mr-bar");
if(b)bar(b,i);
}
function go(i){
if(i>=sc.length)return;
busy=true;
var from=sc[cur];
clear();
from.classList.remove("vis");
timers.push(setTimeout(function(){from.classList.remove("show");cur=i;enter(i)},600));
}
function click(e){
var b=e.target.closest&&e.target.closest("[data-mr-next]");
if(!b||!fl.contains(b)||busy)return;
go(cur+1);
}
fl.addEventListener("click",click);
enter(0);
off.push(function(){
clear();
fl.removeEventListener("click",click);
fl.removeAttribute("data-mr-ready");
sc.forEach(function(s){s.classList.remove("show","vis")});
fl.querySelectorAll(".mr-bar").forEach(function(b){b.classList.remove("done");var f=b.querySelector(".mr-bar-fill");if(f){f.style.width="";f.textContent=(b.getAttribute("data-start")||"5")+"%"}});
});
});
/* Voltar ao topo (scrollTop): aparece depois de data-at px de rolagem; clique rola até o topo (easeInOutExpo, 1000ms) */
D.querySelectorAll("[data-sb-top]").forEach(function(b){
if(b.getAttribute("data-top-ready"))return;
b.setAttribute("data-top-ready","1");
var at=Number(b.getAttribute("data-at")),src=null,raf=0;
if(!isFinite(at))at=200;
function pos(t){return t&&t!==document&&typeof t.scrollTop==="number"?t.scrollTop:(window.pageYOffset||0)}
function upd(e){if(e&&e.target&&e.target!==document&&typeof e.target.scrollTop==="number")src=e.target;b.classList.toggle("on",pos(e&&e.target)>at)}
function ease(k){return k===0?0:k===1?1:k<0.5?Math.pow(2,20*k-10)/2:(2-Math.pow(2,-20*k+10))/2}
function to(y){if(src)src.scrollTop=y;else window.scrollTo(0,y)}
function click(e){
e.preventDefault();
cancelAnimationFrame(raf);
var from=src?src.scrollTop:(window.pageYOffset||0);
if(reduce||from<=0){to(0);return}
var t0=null;
function step(t){
if(t0===null)t0=t;
var k=Math.min(1,(t-t0)/1000);
to(from*(1-ease(k)));
if(k<1)raf=requestAnimationFrame(step);
}
raf=requestAnimationFrame(step);
}
document.addEventListener("scroll",upd,{capture:true,passive:true});
b.addEventListener("click",click);
upd();
off.push(function(){cancelAnimationFrame(raf);document.removeEventListener("scroll",upd,{capture:true});b.removeEventListener("click",click);b.removeAttribute("data-top-ready");b.classList.remove("on")});
});
D.querySelectorAll("[data-p7-cmp]").forEach(function(c){
if(c.getAttribute("data-cmp-ready"))return;
c.setAttribute("data-cmp-ready","1");
var drag=false,h=c.querySelector(".p7-cmp-h");
function set(p){p=Math.max(0,Math.min(1,p));c.style.setProperty("--p7-pos",(p*100).toFixed(2)+"%");if(h)h.setAttribute("aria-valuenow",String(Math.round(p*100)))}
function at(e){var r=c.getBoundingClientRect();if(r.width)set((e.clientX-r.left)/r.width)}
function down(e){drag=true;c.classList.add("is-drag");try{c.setPointerCapture(e.pointerId)}catch(x){}at(e)}
function move(e){if(drag)at(e)}
function up(e){drag=false;c.classList.remove("is-drag");try{c.releasePointerCapture(e.pointerId)}catch(x){}}
function key(e){var v=Number(h&&h.getAttribute("aria-valuenow"));if(isNaN(v))v=50;if(e.key==="ArrowLeft"){set((v-5)/100);e.preventDefault()}else if(e.key==="ArrowRight"){set((v+5)/100);e.preventDefault()}}
c.addEventListener("pointerdown",down);c.addEventListener("pointermove",move);c.addEventListener("pointerup",up);c.addEventListener("pointercancel",up);
if(h)h.addEventListener("keydown",key);
off.push(function(){c.removeEventListener("pointerdown",down);c.removeEventListener("pointermove",move);c.removeEventListener("pointerup",up);c.removeEventListener("pointercancel",up);if(h)h.removeEventListener("keydown",key);c.removeAttribute("data-cmp-ready");c.classList.remove("is-drag");c.style.removeProperty("--p7-pos")});
});
D.querySelectorAll("[data-p7-cd]").forEach(function(c){
if(c.getAttribute("data-cd-ready"))return;
var end=Number(c.getAttribute("data-p7-cd"))*1000;
if(!end)return;
c.setAttribute("data-cd-ready","1");
var hs=c.querySelector("[data-u=h]"),ms=c.querySelector("[data-u=m]"),ss=c.querySelector("[data-u=s]");
function pad(n){return n<10?"0"+n:String(n)}
function tick(){var t=Math.max(0,Math.floor((end-Date.now())/1000));if(hs)hs.textContent=pad(Math.floor(t/3600)%24);if(ms)ms.textContent=pad(Math.floor(t/60)%60);if(ss)ss.textContent=pad(t%60)}
tick();
var iv=setInterval(tick,1000);
off.push(function(){clearInterval(iv);c.removeAttribute("data-cd-ready")});
});
/* Palavra girando ([data-sb-rotate="flip|fade"]): troca a palavra de data-words (separadas por |) a cada data-ms; a largura acompanha a palavra. Sem JS ou com movimento reduzido fica a primeira */
D.querySelectorAll("[data-sb-rotate]").forEach(function(box){
if(box.getAttribute("data-rot-ready"))return;
var words=(box.getAttribute("data-words")||"").split("|").filter(Boolean),w=box.querySelector(".sb-rot-w");
if(!w||words.length<2||reduce)return;
box.setAttribute("data-rot-ready","1");
var ms=Math.max(800,Number(box.getAttribute("data-ms"))||2500),cur=0,t1=null,t2=null,orig=w.textContent;
function swap(){
if(document.hidden)return;
cur=(cur+1)%words.length;
box.style.width=box.offsetWidth+"px";
w.className="sb-rot-w out";
t1=setTimeout(function(){
w.style.transition="none";
w.className="sb-rot-w pre";
w.textContent=words[cur];
void w.offsetWidth;
box.style.width=w.offsetWidth+"px";
w.style.transition="";
w.className="sb-rot-w";
t2=setTimeout(function(){box.style.width=""},400);
},250);
}
var iv=setInterval(swap,ms);
off.push(function(){clearInterval(iv);clearTimeout(t1);clearTimeout(t2);w.style.transition="";w.className="sb-rot-w";w.textContent=orig;box.style.width="";box.removeAttribute("data-rot-ready")});
});
/* Vereda Viva: a gaveta do menu fecha ao clicar num link; o ano do rodapé é o do navegador */
D.querySelectorAll(".vv-drawer a").forEach(function(a){
var vvClose=function(){var b=document.getElementById("sb-burger");if(b)b.checked=false};
a.addEventListener("click",vvClose);
off.push(function(){a.removeEventListener("click",vvClose)});
});
D.querySelectorAll("[data-vv-year]").forEach(function(e){e.textContent=String(new Date().getFullYear())});
}
/* Vereda Viva: modal de fotos ([data-vv-gal]): setas, miniaturas em grupos de 4, teclas, tela cheia no celular */
D.querySelectorAll("[data-vv-gal]").forEach(function(g){
if(g.getAttribute("data-vv-ready"))return;
g.setAttribute("data-vv-ready","1");
var slides=Array.prototype.slice.call(g.querySelectorAll(".vv-g-slide")),thumbs=Array.prototype.slice.call(g.querySelectorAll(".vv-g-thumb")),n=slides.length,cur=0;
var pb=g.querySelector(".vv-g-arrow.prev"),nb=g.querySelector(".vv-g-arrow.next"),fs=g.querySelector(".vv-g-fs"),x=g.querySelector(".vv-g-x"),box=g.querySelector(".vv-g");
var ac=new AbortController(),o={signal:ac.signal};
function show(i){
cur=(i+n)%n;
slides.forEach(function(s,k){s.classList.toggle("on",k===cur)});
thumbs.forEach(function(t,k){t.classList.toggle("on",k===cur);t.classList.toggle("off",Math.floor(k/4)!==Math.floor(cur/4))});
edKeep(g,cur);
}
thumbs.forEach(function(t,k){t.addEventListener("click",function(){show(k)},o)});
if(pb)pb.addEventListener("click",function(){show(cur-1)},o);
if(nb)nb.addEventListener("click",function(){show(cur+1)},o);
if(fs)fs.addEventListener("click",function(){var on=g.classList.toggle("is-contain");fs.setAttribute("aria-pressed",on?"true":"false")},o);
/* editor: as setas do teclado ficam com o texto que está sendo escrito */
if(!edit)g.addEventListener("keydown",function(e){if(n<2)return;if(e.key==="ArrowLeft"){show(cur-1);e.preventDefault()}else if(e.key==="ArrowRight"){show(cur+1);e.preventDefault()}},o);
g.addEventListener("toggle",function(e){if(e.newState==="open"&&x)x.focus()},o);
g.addEventListener("click",function(e){if(!box||g.classList.contains("is-static")||!g.hidePopover)return;var r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){try{g.hidePopover()}catch(err){}}},o);
show(edAt(g,n));
if(n>1)edNav(g,function(d){show(cur+d)},function(){return [cur,n]});
off.push(function(){ac.abort();g.removeAttribute("data-vv-ready");if(edit)return;g.classList.remove("is-contain");slides.forEach(function(s,k){s.classList.toggle("on",k===0)});thumbs.forEach(function(t,k){t.classList.remove("off");t.classList.toggle("on",k===0)})});
});
/* editor: gavetas, cabeçalhos que reagem à rolagem, anos e horários trocados pelo script ficam de fora */
if(!edit){
/* SAUT: a gaveta do menu fecha ao clicar num link; o ano do rodapé é o do navegador */
D.querySelectorAll(".sa-drawer a").forEach(function(a){
var saClose=function(){var b=document.getElementById("sb-burger");if(b)b.checked=false};
a.addEventListener("click",saClose);
off.push(function(){a.removeEventListener("click",saClose)});
});
D.querySelectorAll("[data-sa-year]").forEach(function(e){e.textContent=String(new Date().getFullYear())});
/* Frescor: o menu em tela cheia fecha ao clicar num link; sombra do cabeçalho depois de 50px de rolagem; ano do rodapé */
D.querySelectorAll(".fr-full a").forEach(function(a){
var frClose=function(){var b=document.getElementById("sb-burger");if(b)b.checked=false};
a.addEventListener("click",frClose);
off.push(function(){a.removeEventListener("click",frClose)});
});
D.querySelectorAll(".fr-bar").forEach(function(bar){
function frY(e){var t=e&&e.target;return t&&t!==document&&typeof t.scrollTop==="number"?t.scrollTop:(window.pageYOffset||0)}
function frUpd(e){bar.classList.toggle("is-scrolled",frY(e)>50)}
document.addEventListener("scroll",frUpd,{passive:true,capture:true});
frUpd();
off.push(function(){document.removeEventListener("scroll",frUpd,true);bar.classList.remove("is-scrolled")});
});
D.querySelectorAll("[data-fr-year]").forEach(function(e){e.textContent=String(new Date().getFullYear())});
/* Frescor: "Aberto agora" / "Abre em X min" / "Fechado agora" no fuso da loja, atualizado a cada minuto */
D.querySelectorAll("[data-fr-hours]").forEach(function(el){
var spec;
try{spec=JSON.parse(el.getAttribute("data-fr-hours")||"")}catch(e){return}
function frUpdHours(){
var r=frStatusAt(spec,Date.now());
el.setAttribute("data-state",r.s);
el.textContent=(r.s==="open"?el.getAttribute("data-open"):r.s==="soon"?(el.getAttribute("data-soon")||"").replace("{n}",String(r.n)):el.getAttribute("data-closed"))||"";
}
frUpdHours();
var frIv=setInterval(frUpdHours,60000);
off.push(function(){clearInterval(frIv);el.removeAttribute("data-state");el.textContent=""});
});
}
/* Frescor: o seletor de unidade mostra só o botão de WhatsApp da unidade escolhida */
D.querySelectorAll("[data-fr-contact]").forEach(function(box){
var sel=box.querySelector("select"),btns=Array.prototype.slice.call(box.querySelectorAll("[data-fr-unit]"));
if(!sel)return;
function frPick(){btns.forEach(function(b){b.classList.toggle("on",b.getAttribute("data-fr-unit")===sel.value)})}
sel.addEventListener("change",frPick);
frPick();
off.push(function(){sel.removeEventListener("change",frPick);btns.forEach(function(b){b.classList.remove("on")})});
});
/* Comunidade Viva: a gaveta fecha ao clicar num link; submenu de redes (hover no CSS; clique, Esc e clique fora); abas: aria-selected; ano do rodapé */
if(!edit){
D.querySelectorAll(".cv-drawer a").forEach(function(a){
var cvClose=function(){var b=document.getElementById("sb-burger");if(b)b.checked=false};
a.addEventListener("click",cvClose);
off.push(function(){a.removeEventListener("click",cvClose)});
});
D.querySelectorAll("[data-cv-soc]").forEach(function(box){
var btn=box.querySelector(".cv-soc-b");
if(!btn)return;
function cvSet(on){box.classList.toggle("is-open",on);btn.setAttribute("aria-expanded",on?"true":"false");if(!on)btn.blur()}
var cvClick=function(){cvSet(!box.classList.contains("is-open"))};
var cvKey=function(e){if(e.key==="Escape"){cvSet(false);box.classList.add("is-shut")}};
var cvDoc=function(e){if(!box.contains(e.target))cvSet(false)};
var cvLeave=function(){box.classList.remove("is-shut")};
btn.addEventListener("click",cvClick);
box.addEventListener("mouseleave",cvLeave);
document.addEventListener("keydown",cvKey);
document.addEventListener("click",cvDoc);
off.push(function(){btn.removeEventListener("click",cvClick);box.removeEventListener("mouseleave",cvLeave);document.removeEventListener("keydown",cvKey);document.removeEventListener("click",cvDoc);box.classList.remove("is-open","is-shut");btn.setAttribute("aria-expanded","false")});
});
}
D.querySelectorAll("[data-cv-tabs]").forEach(function(box){
var radios=Array.prototype.slice.call(box.querySelectorAll("input[type=radio]")),tabs=Array.prototype.slice.call(box.querySelectorAll("[role=tab]"));
function cvSync(){radios.forEach(function(r,i){if(tabs[i])tabs[i].setAttribute("aria-selected",r.checked?"true":"false")})}
radios.forEach(function(r){r.addEventListener("change",cvSync)});
cvSync();
off.push(function(){radios.forEach(function(r){r.removeEventListener("change",cvSync)})});
});
if(!edit){
D.querySelectorAll("[data-cv-year]").forEach(function(e){e.textContent=String(new Date().getFullYear())});
/* Semente Viva: a gaveta fecha ao clicar num link; Esc fecha gaveta e busca; busca ganha foco; cabeçalho fixo depois de 200px de rolagem */
D.querySelectorAll(".sv-drawer a").forEach(function(a){
var svClose=function(){var b=document.getElementById("sb-burger");if(b)b.checked=false};
a.addEventListener("click",svClose);
off.push(function(){a.removeEventListener("click",svClose)});
});
D.querySelectorAll(".sv-head").forEach(function(h){
var svBurger=h.querySelector(".sv-burger-input"),svSearch=h.querySelector(".sv-search-input"),svInput=h.querySelector(".sv-sform input");
function svY(e){var t=e&&e.target;return t&&t!==document&&typeof t.scrollTop==="number"?t.scrollTop:(window.pageYOffset||0)}
function svStick(e){h.classList.toggle("is-stuck",svY(e)>200)}
function svKey(e){if(e.key!=="Escape")return;if(svBurger)svBurger.checked=false;if(svSearch)svSearch.checked=false}
function svFocus(){if(svSearch&&svSearch.checked&&svInput)svInput.focus()}
document.addEventListener("scroll",svStick,{passive:true,capture:true});
document.addEventListener("keydown",svKey);
if(svSearch)svSearch.addEventListener("change",svFocus);
svStick();
off.push(function(){document.removeEventListener("scroll",svStick,true);document.removeEventListener("keydown",svKey);if(svSearch)svSearch.removeEventListener("change",svFocus);h.classList.remove("is-stuck")});
});
/* Semente Viva: botões "Copiar" do PIX (Clipboard API; sem ela, copia por um campo temporário) */
D.querySelectorAll("[data-sv-copy]").forEach(function(btn){
var svOrig=btn.textContent,svTm=null;
function svDone(){btn.textContent=btn.getAttribute("data-done")||svOrig;btn.classList.add("is-done");clearTimeout(svTm);svTm=setTimeout(function(){btn.textContent=svOrig;btn.classList.remove("is-done")},2200)}
function svFallback(v){var ta=document.createElement("textarea");ta.value=v;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy")}catch(e){}ta.remove();svDone()}
var svCopy=function(){var v=btn.getAttribute("data-sv-copy")||"";if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(v).then(svDone,function(){svFallback(v)})}else svFallback(v)};
btn.addEventListener("click",svCopy);
off.push(function(){btn.removeEventListener("click",svCopy);clearTimeout(svTm);btn.textContent=svOrig;btn.classList.remove("is-done")});
});
}
/* Semente Viva: abas por área (radios nativos; aqui só o aria-selected acompanha) e ano do rodapé */
D.querySelectorAll("[data-sv-tabs]").forEach(function(box){
var radios=Array.prototype.slice.call(box.querySelectorAll("input[type=radio]")),tabs=Array.prototype.slice.call(box.querySelectorAll("[role=tab]"));
function svSync(){radios.forEach(function(r,i){if(tabs[i])tabs[i].setAttribute("aria-selected",r.checked?"true":"false")})}
radios.forEach(function(r){r.addEventListener("change",svSync)});
svSync();
off.push(function(){radios.forEach(function(r){r.removeEventListener("change",svSync)})});
});
if(!edit)D.querySelectorAll("[data-sv-year]").forEach(function(e){e.textContent=String(new Date().getFullYear())});
return function(){off.forEach(function(f){f()})};
};
})();`;
