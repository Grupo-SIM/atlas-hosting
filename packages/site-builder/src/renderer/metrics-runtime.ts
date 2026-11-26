/**
 * Script das métricas no site publicado (vai inline no HTML, ver `static/exportStatic.tsx`):
 *
 * 1. Na página de um post, avisa o Atlas que ele foi visto — uma vez por sessão do navegador (sem cookie) e nunca
 *    para robôs. `sendBeacon` manda como texto, então não há pré-requisição de CORS.
 * 2. Cada lista automática (`[data-sb-metric]`: "Mais lidos"…) busca o ranking atual e se refaz a partir do molde
 *    `<template data-sb-metric-item>` dela. Se o Atlas não responder, fica a lista que já veio no HTML (a ordem do
 *    momento da publicação).
 */
const RUNTIME = `(function(c){
var ua=navigator.userAgent||"";
var bot=navigator.webdriver||/bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|whatsapp/i.test(ua);
if(c.p&&!bot){var k="sbv:"+c.s+":"+c.p,seen=false;
try{seen=sessionStorage.getItem(k)==="1";sessionStorage.setItem(k,"1")}catch(e){}
if(!seen){var b=JSON.stringify({post:c.p,site:c.s});
try{if(!(navigator.sendBeacon&&navigator.sendBeacon(c.e,b)))fetch(c.e,{body:b,keepalive:true,method:"POST",mode:"no-cors"})}catch(e){}}}
document.querySelectorAll("[data-sb-metric]").forEach(function(list){
var tpl=list.querySelector("template[data-sb-metric-item]");if(!tpl)return;
var a=function(n,d){return list.getAttribute(n)||d};
var q="?site="+encodeURIComponent(c.s)+"&metric="+encodeURIComponent(a("data-sb-metric","views"))+"&days="+encodeURIComponent(a("data-days","7"))+"&limit="+encodeURIComponent(a("data-limit","5"))+(a("data-cat","")?"&cat="+encodeURIComponent(a("data-cat","")):"");
fetch(c.e+q).then(function(r){return r.ok?r.json():null}).then(function(d){
if(!d||!d.ok||!d.posts||!d.posts.length)return;
var proto=(tpl.content&&tpl.content.firstElementChild)||tpl.firstElementChild;if(!proto)return;
Array.prototype.slice.call(list.children).forEach(function(ch){if(ch!==tpl)ch.remove()});
d.posts.forEach(function(p,i){var el=proto.cloneNode(true);
var all=function(s,f){Array.prototype.forEach.call(el.querySelectorAll(s),f)};
all("[data-m-link]",function(x){x.setAttribute("href",p.url)});
all("[data-m-title]",function(x){x.textContent=p.title});
all("[data-m-n]",function(x){x.textContent=String(i+1)});
all("[data-m-cat]",function(x){x.textContent=p.category||"";x.hidden=!p.category});
all("img[data-m-img]",function(x){if(p.image){x.src=p.image;x.hidden=false}else{x.removeAttribute("src");x.hidden=true}});
list.insertBefore(el,tpl)});
}).catch(function(){})});
})`;

/**
 * O script com a configuração do site: rota do Atlas, id do site e, na página de um post, o id dele (`post`).
 * O JSON é escapado para não fechar a tag `<script>`.
 */
export function metricsScript(config: {
  endpoint: string;
  post?: string;
  siteId: string;
}): string {
  const json = JSON.stringify({
    e: config.endpoint,
    p: config.post ?? "",
    s: config.siteId,
  }).replace(/</g, "\\u003c");
  return `${RUNTIME}(${json});`;
}
