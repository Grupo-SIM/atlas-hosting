/**
 * Põe cada item solto no lugar escolhido para o tablet ou o celular (`Block.seats`, em `data-sb-seat` no embrulho
 * `.sb-free`): junto de um item do bloco, que ganha a margem para ele caber. É por script porque o conteúdo do bloco é de
 * cada template (o item solto não é irmão dele no HTML, e mudar a ordem quebraria os caminhos de `elStyles`). Sem script,
 * o item fica como sempre ficou: antes ou depois do bloco.
 *
 * O vizinho sumiu (card atrás do "ver mais", lista que encolheu)? Vale o último irmão à vista antes dele.
 *
 * O anúncio "No meio do texto" (`blocks/ad-space.tsx`) usa o mesmo, também no computador (`desktop`): fica depois do
 * parágrafo escolhido e, com `every`, os outros dele (`.sb-adflow-i`) entram a cada N irmãos — ou a cada N blocos do
 * mesmo tipo, na página em que cada parágrafo é um bloco. `cap` = largura máxima (px).
 *
 * `window.sbSeats(root?)` desfaz o que fez antes e refaz do zero; pode ser chamada quantas vezes for. As medidas são
 * `offset*`: não mudam com o zoom do editor nem com os efeitos de entrada (`transform`).
 */
export const SEAT_VERSION = 2;

export const SEAT_JS = `(function(){if(window.__sbSeatV===${SEAT_VERSION})return;window.__sbSeatV=${SEAT_VERSION};
var KEY="__sbSeat";
function undo(x){var o=x[KEY];if(!o)return;Object.keys(o).forEach(function(k){if(o[k][0])x.style.setProperty(k,o[k][0],o[k][1]);else x.style.removeProperty(k)});delete x[KEY]}
function put(x,k,v){var o=x[KEY]||(x[KEY]={});if(!o[k])o[k]=[x.style.getPropertyValue(k),x.style.getPropertyPriority(k)];x.style.setProperty(k,v,"important")}
function prev(el){for(el=el&&el.previousElementSibling;el;el=el.previousElementSibling)if(el.offsetHeight&&!/absolute|fixed/.test(getComputedStyle(el).position))return el;return null}
function find(b,s){var el=b,side=s.side,ns=String(s.at).split("."),i,k,v;for(i=0;i<ns.length;i++){k=el.children[+ns[i]-1];
if(!k||!k.offsetHeight&&getComputedStyle(k).display!=="contents"){if(side==="over"||el===b)return null;v=k?prev(k):el.lastElementChild;if(v&&!v.offsetHeight)v=prev(v);return v?{a:v,side:"after"}:{a:el,side:side}}el=k}
return el!==b&&el.offsetHeight?{a:el,side:side}:null}
function num(v){return parseFloat(v)||0}
function pos(el,host){var x=0,y=0;while(el&&el!==host){x+=el.offsetLeft;y+=el.offsetTop;var p=el.offsetParent;if(p&&p!==host){x+=p.clientLeft;y+=p.clientTop}el=p}return el===host?{x:x,y:y}:null}
function abs(el){var x=0,y=0,p;while(el){x+=el.offsetLeft;y+=el.offsetTop;p=el.offsetParent;if(p){x+=p.clientLeft;y+=p.clientTop}el=p}return{x:x,y:y}}
function off(b,host){if(b===host)return{x:0,y:0};var p=abs(b),q=abs(host);return{x:p.x-q.x+b.clientLeft-host.clientLeft,y:p.y-q.y+b.clientTop-host.clientTop}}
function alone(a,h){for(;a&&a!==h;a=a.parentElement)if(Array.prototype.filter.call(a.parentElement.children,function(k){return k.offsetHeight&&!k.classList.contains("sb-free")&&!/absolute|fixed/.test(getComputedStyle(k).position)}).length>1)return false;return true}
function nextB(b,n){var p=b,x=b,t=b.getAttribute("data-block-type");while(x=x.nextElementSibling){if(!x.offsetHeight||x.getAttribute("data-block-type")!==t)continue;if(n<=0)return p;p=x;n--}return null}
function device(root){if(root.classList.contains("sb-edit")){var w=root.offsetWidth;return w<=767?"mobile":w<=1024?"tablet":"desktop"}
return matchMedia("(max-width:767px)").matches?"mobile":matchMedia("(max-width:1024px)").matches?"tablet":"desktop"}
function next(a,n){var p=a,x=a,c;while(x=x.nextElementSibling){if(!x.offsetHeight||x.classList.contains("sb-free")||/absolute|fixed/.test(getComputedStyle(x).position))continue;if(x.offsetTop<p.offsetTop+p.offsetHeight-4)return null;if(n<=0)return p;p=x;n--}return null}
function space(a,host){var p=a.parentElement;while(p!==host&&getComputedStyle(p).display==="contents")p=p.parentElement;var c=getComputedStyle(p),at=p===host?{x:0,y:0}:pos(p,host);if(!at)return null;
var l=at.x+(p===host?0:p.clientLeft)+num(c.paddingLeft),r=at.x+(p===host?0:p.clientLeft)+p.clientWidth-num(c.paddingRight);
l=Math.max(l,16);r=Math.min(r,host.clientWidth-16);return r-l<40?null:{l:l,w:r-l}}
function run(root){var dev=device(root),list=[];
root.querySelectorAll("[data-sb-seated]").forEach(function(x){undo(x);x.removeAttribute("data-sb-seated")});
root.querySelectorAll(".sb-free[data-sb-seat]").forEach(function(f){var m;try{m=JSON.parse(f.getAttribute("data-sb-seat")||"{}")}catch(e){return}
var s=m[dev],host=f.parentElement,t=s&&s.at&&host&&find(host,s),a=t&&t.a;if(!a||!f.offsetHeight&&!f.querySelector("img,video"))return;
var it={a:a,cap:m.cap,f:f,host:host,own:host,s:Object.assign({},s,{side:t.side})},ks=m.every?f.querySelectorAll(".sb-adflow-i"):[],solo=ks.length>1&&alone(a,host),j,b,o,q;list.push(it);
for(j=1;j<ks.length&&t.side==="after";j++){o=solo?nextB(host,j*m.every):host;if(!o)break;if(solo){q=find(o,s);b=q&&q.a}else b=next(a,j*m.every);if(!b)break;list.push({a:b,cap:m.cap,f:ks[j],host:host,own:o,s:it.s,up:it})}});
function mark(x){x.setAttribute("data-sb-seated","")}
list=list.filter(function(i){i.box=i.s.side==="over"?null:space(i.a,i.own);return i.box||i.s.side==="over"});
list.forEach(function(i){var f=i.f,s=i.s;mark(f);if(i.up)put(f,"display","block");
if(s.color)f.querySelectorAll(".sb-tb>*").forEach(function(t){mark(t);put(t,"color",s.color);put(t,"-webkit-text-fill-color","currentcolor")});
if(getComputedStyle(i.own).display==="block"){mark(i.own);put(i.own,"display","flow-root")}
put(f,"position","absolute");put(f,"margin","0");put(f,"left","0");put(f,"top","0");put(f,"order","0");
i.w=(i.box?i.box.w:i.a.offsetWidth)*s.w/100;if(i.cap)i.w=Math.min(i.w,i.cap);put(f,"width",i.w+"px")});
var seen=[];
list.forEach(function(i){if(i.s.side==="over")return;var g=seen.filter(function(x){return x.a===i.a&&x.side===i.s.side})[0];
if(!g){var k=i.s.side==="after"?"margin-bottom":"margin-top",m=Math.max(0,num(getComputedStyle(i.a).getPropertyValue(k)));g={a:i.a,gap:Math.max(12,Math.min(24,m||16)),k:k,own:m,side:i.s.side,sum:0};seen.push(g)}
i.g=g;i.off=g.sum;g.sum+=i.f.offsetHeight+g.gap});
seen.forEach(function(g){mark(g.a);put(g.a,g.k,(g.sum+Math.max(g.own,g.gap))+"px")});
list.forEach(function(i){var p=pos(i.a,i.own),s=i.s,d;if(!p){return}
if(s.side==="over"){put(i.f,"left",(p.x+i.a.offsetWidth*(s.x||0)/100)+"px");put(i.f,"top",(p.y+i.a.offsetHeight*(s.y||0)/100)+"px");return}
var free=i.box.w-i.w,u=i.up;d=off(i.own,i.host);i.x=d.x+i.box.l+(s.align==="center"?free/2:s.align==="right"?free:0);i.y=d.y+(s.side==="after"?p.y+i.a.offsetHeight+i.g.gap+i.off:p.y-i.g.sum+i.off);
put(i.f,"left",(i.x-(u?u.x||0:0))+"px");put(i.f,"top",(i.y-(u?u.y||0:0))+"px")})}
window.sbSeats=function(root){root=root||document;var y=window.scrollY,all=root.matches&&root.matches(".sb")?[root]:root.querySelectorAll(".sb");
Array.prototype.forEach.call(all,run);if(root===document&&Math.abs(window.scrollY-y)>1)window.scrollTo(0,y)};
})();`;

/** No site publicado: aplica ao abrir e de novo quando a tela, as fontes ou as fotos mudam as medidas. */
export const SEAT_RUNTIME = `${SEAT_JS}(function(){if(window.__sbSeatOff)window.__sbSeatOff();var t=0,go=function(){if(!t)t=requestAnimationFrame(function(){t=0;window.sbSeats()})};
window.sbSeats();window.addEventListener("resize",go);window.addEventListener("load",go);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(go);
var ro=window.ResizeObserver?new ResizeObserver(go):null;if(ro)document.querySelectorAll(".sb-free[data-sb-seat]").forEach(function(f){ro.observe(f);if(f.parentElement)ro.observe(f.parentElement)});
window.__sbSeatOff=function(){window.removeEventListener("resize",go);window.removeEventListener("load",go);if(ro)ro.disconnect();if(t)cancelAnimationFrame(t)}})();`;
