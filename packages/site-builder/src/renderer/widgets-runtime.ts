/**
 * Dados automáticos do bloco "Economia, agenda e horóscopo" no site publicado: cada bloco no automático leva
 * `data-sb-widgets` (signo, ligas, textos do selo "ao vivo" e do "Mais jogos"); ao abrir a página, este script busca a
 * rota do Atlas (`endpoint`, com cache das APIs públicas) e atualiza o Ibovespa e as moedas, os jogos do dia (com
 * escudos) e o horóscopo. Clicar num signo da grade busca o horóscopo dele. Sem resposta, fica o que saiu na
 * publicação. Só entra nas páginas que têm o bloco (`exportStatic`). Monta o mesmo HTML de `blocks/portal-hub.tsx`.
 */
export const widgetsScript = (endpoint: string) =>
  `(function(){var E=${JSON.stringify(endpoint)},SHOWN=3;function el(t,c,x){var n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n}
document.querySelectorAll("[data-sb-widgets]").forEach(function(sec){var c;try{c=JSON.parse(sec.getAttribute("data-sb-widgets")||"{}")}catch(e){return}
var want=c.sign,w=function(k){return sec.querySelector('[data-w="'+k+'"]')};
function get(sign){return fetch(E+"?sign="+encodeURIComponent(sign||"")+"&leagues="+encodeURIComponent((c.leagues||[]).join(","))).then(function(r){return r.ok?r.json():null})}
function team(t,away){var s=el("span","sb-hub-team"),i=null;if(t.logo){i=el("img");i.alt="";i.loading="lazy";i.src=t.logo}if(away&&i)s.appendChild(i);s.appendChild(document.createTextNode(t.name||""));if(!away&&i)s.appendChild(i);return s}
function horo(h){if(!h||(h.value&&h.value!==want))return;var hs=w("horo-sign"),hd=w("horo-dates"),ht=w("horo-text"),hi=w("horo-icon"),hn=w("horo-note");if(hs)hs.textContent=h.sign;if(hd)hd.textContent=h.dates;if(ht)ht.textContent=h.text;if(hn)hn.textContent=h.source||"";
sec.querySelectorAll("[data-sign]").forEach(function(b){var on=b.getAttribute("data-sign")===h.value;b.className=on?"is-on":"";if(on&&hi)hi.textContent=b.textContent})}
sec.querySelectorAll("[data-sign]").forEach(function(b){b.addEventListener("click",function(){var v=b.getAttribute("data-sign");want=v;sec.querySelectorAll("[data-sign]").forEach(function(x){x.className=x===b?"is-on":""});get(v).then(function(d){if(d)horo(d.horoscopo)}).catch(function(){})})});
get(c.sign).then(function(d){if(!d)return;
var e=d.economia;if(e){var t=w("eco-title"),s=w("eco-sub"),ch=w("eco-change"),rows=w("eco-rows"),u=w("eco-updated"),n=w("eco-note");if(t)t.textContent=e.headline;if(s)s.textContent=e.sub;
if(ch){ch.textContent=(e.change<0?"\\u25bc ":"\\u25b2 ")+Math.abs(e.change).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+"%";ch.className=e.change<0?"sb-hub-down":"sb-hub-up"}
if(rows){rows.innerHTML="";e.rows.forEach(function(r){rows.appendChild(el("dt","",r.label));rows.appendChild(el("dd","",r.value))})}if(u)u.textContent=e.updated||"";if(n)n.textContent=e.source||""}
var a=d.agenda,g=w("games");if(a&&g){g.innerHTML="";if(!a.games.length)g.appendChild(el("small","","Sem jogos hoje nesses campeonatos."));
a.games.slice(0,12).forEach(function(x,i){var b=el("div",i<SHOWN?"sb-hub-game":"sb-hub-game sb-hub-game-x"),l=el("small","sb-hub-game-league",x.league);if(x.live)l.appendChild(el("em","sb-hub-live",c.live||"Ao vivo"));b.appendChild(l);
if(x.home&&x.away){var r=el("div","sb-hub-game-row");r.appendChild(team(x.home));r.appendChild(el("strong","",x.center||"\\u00d7"));r.appendChild(team(x.away,true));b.appendChild(r)}else b.appendChild(el("p","sb-hub-score",x.match));g.appendChild(b)});
if(a.games.length>SHOWN){var m=el("details","sb-hub-more-toggle");m.appendChild(el("summary","",c.more||"Mais jogos \\u203a"));g.appendChild(m)}}
horo(d.horoscopo)}).catch(function(){})})})();`;
