/**
 * Dados automáticos do bloco "Economia, agenda e horóscopo" no site publicado: cada bloco no automático leva
 * `data-sb-widgets` (signo, ligas, texto do selo "ao vivo"); ao abrir a página, este script busca a rota do Atlas
 * (`endpoint`, com cache das APIs públicas) e atualiza o Ibovespa e as moedas, os jogos do dia e o horóscopo. Sem resposta, fica o que
 * saiu na publicação. Só entra nas páginas que têm o bloco (`exportStatic`).
 */
export const widgetsScript = (endpoint: string) =>
  `(function(){var E=${JSON.stringify(endpoint)};function el(t,c,x){var n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n}
document.querySelectorAll("[data-sb-widgets]").forEach(function(sec){var c;try{c=JSON.parse(sec.getAttribute("data-sb-widgets")||"{}")}catch(e){return}
var w=function(k){return sec.querySelector('[data-w="'+k+'"]')};
fetch(E+"?sign="+encodeURIComponent(c.sign||"")+"&leagues="+encodeURIComponent((c.leagues||[]).join(","))).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d)return;
var e=d.economia;if(e){var t=w("eco-title"),s=w("eco-sub"),ch=w("eco-change"),rows=w("eco-rows"),u=w("eco-updated"),n=w("eco-note");if(t)t.textContent=e.headline;if(s)s.textContent=e.sub;
if(ch){ch.textContent=(e.change<0?"\\u25bc ":"\\u25b2 ")+Math.abs(e.change).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+"%";ch.className=e.change<0?"sb-hub-down":"sb-hub-up"}
if(rows){rows.innerHTML="";e.rows.forEach(function(r){rows.appendChild(el("dt","",r.label));rows.appendChild(el("dd","",r.value))})}if(u)u.textContent=e.updated||"";if(n)n.textContent=e.source||""}
var a=d.agenda,g=w("games");if(a&&g){g.innerHTML="";if(!a.games.length)g.appendChild(el("small","","Sem jogos hoje nesses campeonatos."));
a.games.slice(0,4).forEach(function(x){var b=el("div");b.appendChild(el("small","",x.league));b.appendChild(el("p","sb-hub-score",x.match));if(x.live)b.appendChild(el("span","sb-hub-live",c.live||"Ao vivo"));g.appendChild(b)})}
var h=d.horoscopo;if(h){var hs=w("horo-sign"),hd=w("horo-dates"),ht=w("horo-text");if(hs)hs.textContent=h.sign;if(hd)hd.textContent=h.dates;if(ht)ht.textContent=h.text}
}).catch(function(){})})})();`;
