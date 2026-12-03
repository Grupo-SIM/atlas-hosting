/**
 * Dados automáticos do bloco "Economia, agenda e horóscopo" no site publicado: cada bloco no automático leva
 * `data-sb-widgets` (signo, ligas, textos do selo "ao vivo" e do "Mais jogos"); ao abrir a página, e de novo a cada
 * minuto enquanto ela está aberta (e visível), este script busca a rota do Atlas (`endpoint`, com cache das APIs
 * públicas) e atualiza o Ibovespa (com o gráfico do dia), as moedas, os jogos (de hoje e dos próximos dias, com
 * escudos) e o horóscopo do dia. Clicar num signo da grade busca o horóscopo dele (e o link da previsão completa vai
 * para a página dele, se o dono do site não pôs um link próprio). Sem resposta, fica o que saiu na publicação. Entra
 * em todas as páginas de um site que tem o bloco em algum lugar (`exportStatic`): a navegação sem recarregar troca
 * só a raiz `.sb` e chama `window.__sbWidgets()` (nav-runtime), que liga os blocos novos (cada um uma vez só).
 * Monta o mesmo HTML de `blocks/portal-hub.tsx`.
 */
export const widgetsScript = (endpoint: string) =>
  `(function(){var E=${JSON.stringify(endpoint)},SHOWN=4,EVERY=60000;function el(t,c,x){var n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n}
function pct(v){return(v<0?"\\u25bc ":"\\u25b2 ")+Math.abs(v).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+"%"}
var NS="http://www.w3.org/2000/svg";
function spark(pts,up){if(!pts||pts.length<2)return null;var mn=Math.min.apply(null,pts),mx=Math.max.apply(null,pts),sp=mx-mn||1,d="";
pts.forEach(function(v,i){var x=(i/(pts.length-1))*100,y=30-((v-mn)/sp)*28;d+=(i?"L":"M")+x.toFixed(1)+" "+y.toFixed(1)+" "});
var s=document.createElementNS(NS,"svg");s.setAttribute("class","sb-hub-spark "+(up?"is-up":"is-down"));s.setAttribute("viewBox","0 0 100 32");s.setAttribute("preserveAspectRatio","none");s.setAttribute("aria-hidden","true");
var a=document.createElementNS(NS,"path");a.setAttribute("class","area");a.setAttribute("d",d+"L100 32 L0 32 Z");var l=document.createElementNS(NS,"path");l.setAttribute("class","line");l.setAttribute("d",d);s.appendChild(a);s.appendChild(l);return s}
function init(){document.querySelectorAll("[data-sb-widgets]").forEach(function(sec){if(sec.__sbw)return;sec.__sbw=1;var c;try{c=JSON.parse(sec.getAttribute("data-sb-widgets")||"{}")}catch(e){return}
var want=c.sign,w=function(k){return sec.querySelector('[data-w="'+k+'"]')};
function get(sign){return fetch(E+"?sign="+encodeURIComponent(sign||"")+"&leagues="+encodeURIComponent((c.leagues||[]).join(","))).then(function(r){return r.ok?r.json():null})}
function team(t,away){var s=el("span","sb-hub-team"),i=null;if(t.logo){i=el("img");i.alt="";i.loading="lazy";i.src=t.logo}if(away&&i)s.appendChild(i);s.appendChild(document.createTextNode(t.name||""));if(!away&&i)s.appendChild(i);return s}
function eco(e){if(!e)return;var t=w("eco-title"),s=w("eco-sub"),ch=w("eco-change"),sk=w("eco-spark"),rows=w("eco-rows"),u=w("eco-updated"),n=w("eco-note");if(t)t.textContent=e.headline;if(s)s.textContent=e.sub;
if(ch){ch.textContent=pct(e.change);ch.className=e.change<0?"sb-hub-down":"sb-hub-up"}
if(sk){sk.innerHTML="";var g=spark(e.spark,e.change>=0);if(g)sk.appendChild(g)}
if(rows){rows.innerHTML="";e.rows.forEach(function(r){var dt=el("dt");if(r.code)dt.appendChild(el("i","sb-hub-cur",r.code));dt.appendChild(document.createTextNode(r.label));var dd=el("dd","",r.value);
if(typeof r.change==="number")dd.appendChild(el("small","sb-hub-chg "+(r.change<0?"is-down":"is-up"),pct(r.change)));rows.appendChild(dt);rows.appendChild(dd)})}
if(u)u.textContent=e.updated||"";if(n)n.textContent=e.source||""}
function agenda(a){var g=w("games"),ti=w("agenda-title");if(!(a&&g))return;if(ti&&a.today===false)ti.textContent="Pr\\u00f3ximos jogos";
var open=!!g.querySelector(".sb-hub-more-toggle[open]");g.innerHTML="";if(!a.games.length)g.appendChild(el("small","","Sem jogos nos pr\\u00f3ximos dias nesses campeonatos."));
a.games.slice(0,12).forEach(function(x,i){var b=el("div",i<SHOWN?"sb-hub-game":"sb-hub-game sb-hub-game-x"),l=el("small","sb-hub-game-league",x.league);if(x.when)l.appendChild(el("b","sb-hub-game-when",x.when));if(x.live)l.appendChild(el("em","sb-hub-live",(c.live||"Ao vivo")+(x.clock?" "+x.clock:"")));b.appendChild(l);
if(x.home&&x.away){var r=el("div","sb-hub-game-row");r.appendChild(team(x.home));r.appendChild(el("strong","",x.center||"\\u00d7"));r.appendChild(team(x.away,true));b.appendChild(r)}else b.appendChild(el("p","sb-hub-score",x.match));g.appendChild(b)});
if(a.games.length>SHOWN){var m=el("details","sb-hub-more-toggle");if(open)m.open=true;m.appendChild(el("summary","",c.more||"Mais jogos \\u203a"));g.appendChild(m)}}
function horo(h){if(!h||(h.value&&h.value!==want))return;var hs=w("horo-sign"),hd=w("horo-dates"),hy=w("horo-date"),ht=w("horo-text"),hi=w("horo-icon"),hn=w("horo-note"),hl=w("horo-link");if(hs)hs.textContent=h.sign;if(hd)hd.textContent=h.dates;if(hy)hy.textContent=h.date?"Previs\\u00e3o de "+h.date:"";if(ht)ht.textContent=h.text;if(hn)hn.textContent=h.source||"";
if(hl&&h.link&&!hl.getAttribute("data-custom"))hl.setAttribute("href",h.link);
sec.querySelectorAll("[data-sign]").forEach(function(b){var on=b.getAttribute("data-sign")===h.value;b.className=on?"is-on":"";if(on&&hi)hi.textContent=b.textContent})}
sec.querySelectorAll("[data-sign]").forEach(function(b){b.addEventListener("click",function(){var v=b.getAttribute("data-sign");want=v;sec.querySelectorAll("[data-sign]").forEach(function(x){x.className=x===b?"is-on":""});get(v).then(function(d){if(d)horo(d.horoscopo)}).catch(function(){})})});
var lastScores="";
function scard(x){var d=el("div","sb-score"),t=x.live?((c.live||"Ao vivo")+(x.clock?" "+x.clock:"")):[x.when,x.center].filter(Boolean).join(" \\u00b7 ");d.appendChild(el("small","",t));[x.home,x.away].forEach(function(tm){var b=el("b");if(tm&&tm.logo){var i=el("img");i.alt="";i.loading="lazy";i.src=tm.logo;b.appendChild(i)}b.appendChild(document.createTextNode((tm&&tm.name)||""));d.appendChild(b)});d.appendChild(el("small","",x.league));return d}
function scores(a){var tr=w("scores");if(!(a&&tr))return;var gs=a.games||[],sig=JSON.stringify(gs);if(sig===lastScores)return;lastScores=sig;tr.innerHTML="";
if(!gs.length){sec.classList.remove("is-roll");tr.appendChild(el("small","sb-scores-empty","Sem jogos nos pr\\u00f3ximos dias nesses campeonatos."));return}
gs.forEach(function(x){tr.appendChild(scard(x))});
if(gs.length>1){var cp=el("div","sb-scores-copy");cp.setAttribute("aria-hidden","true");gs.forEach(function(x){cp.appendChild(scard(x))});tr.appendChild(cp);sec.classList.add("is-roll");tr.style.setProperty("--sb-scores-dur",Math.max(20,gs.length*5)+"s")}else sec.classList.remove("is-roll")}
function load(){get(want).then(function(d){if(!d)return;if(c.scores){scores(d.agenda);return}eco(d.economia);agenda(d.agenda);horo(d.horoscopo)}).catch(function(){})}
load();var iv=setInterval(function(){if(!sec.isConnected){clearInterval(iv);return}if(!document.hidden)load()},EVERY)})}
window.__sbWidgets=init;init()})();`;
