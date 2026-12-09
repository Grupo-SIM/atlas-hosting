import type { PostSource } from "../model/index.js";

/**
 * Paginação dos posts de qualquer bloco que lista posts (`Block.posts.paging`, em "De onde vêm os posts"): "Carregar
 * mais" ou páginas numeradas (1, 2, 3…). O renderer desenha o bloco de novo para cada página, com os posts seguintes
 * (`skip` + página × `per`), em cópias escondidas logo depois dele (mesmo `data-block-id`, então os estilos do bloco
 * valem nelas), e a barra `.sb-paging` dentro do bloco. No site, o `PAGER_JS` (dentro do `FX_RUNTIME`) mostra uma
 * página por vez ou vai acrescentando as próximas; as cópias que não trazem nenhum post novo não contam como página.
 */

export type PagingMode = NonNullable<PostSource["paging"]>;

/** Máximo de páginas desenhadas por bloco (o HTML de cada página é o bloco inteiro de novo). */
export const PAGER_MAX = 30;
/** Limites de posts por página. */
export const PER_MIN = 1;
export const PER_MAX = 60;

/** A paginação valendo no bloco: o modo e quantos posts por página (o que o bloco mostra de uma vez). */
export function pagingOf(
  src: PostSource | undefined
): { mode: PagingMode; per: number } | null {
  const mode = src?.paging;
  if (mode !== "more" && mode !== "pages") return null;
  const per = Math.floor(Number(src?.per) || 0);
  if (per < PER_MIN) return null;
  return { mode, per: Math.min(PER_MAX, per) };
}

/** Quantas páginas: os posts da origem divididos pelos posts por página (até `PAGER_MAX`). */
export const pageCount = (total: number, per: number) =>
  per > 0 ? Math.min(PAGER_MAX, Math.ceil(Math.max(0, total) / per)) : 0;

/**
 * Os números que a barra mostra com `n` páginas na página `cur`: todos até 7; com mais, a 1ª, a última e as vizinhas
 * da atual, com 0 no lugar de "…". Igual ao `sbPagerItems` do `PAGER_JS` (o teste confere os dois).
 */
export function pagerItems(n: number, cur: number): number[] {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  let lo = Math.max(2, cur - 1);
  let hi = Math.min(n - 1, cur + 1);
  if (cur <= 3) {
    lo = 2;
    hi = 4;
  }
  if (cur >= n - 2) {
    lo = n - 3;
    hi = n - 1;
  }
  const out = [1];
  if (lo > 2) out.push(0);
  for (let i = lo; i <= hi; i++) out.push(i);
  if (hi < n - 1) out.push(0);
  out.push(n);
  return out;
}

export const PAGER_ITEMS_JS =
  "function sbPagerItems(n,c){var o=[],i;if(n<=7){for(i=1;i<=n;i++)o.push(i);return o}var lo=Math.max(2,c-1),hi=Math.min(n-1,c+1);if(c<=3){lo=2;hi=4}if(c>=n-2){lo=n-3;hi=n-1}o.push(1);if(lo>2)o.push(0);for(i=lo;i<=hi;i++)o.push(i);if(hi<n-1)o.push(0);o.push(n);return o}";

/**
 * Script da paginação (`window.sbPager(raiz)`, devolve a função que desfaz). Para cada `.sb-paging` com cópias do bloco
 * logo depois dele: confere quais cópias trazem posts novos (links que as páginas de antes não tinham), leva a barra
 * para depois da última página e liga os botões. "Carregar mais" mostra a próxima cópia e esconde nela o que é igual
 * ao bloco de cima (título, botões, colunas) e os posts que já apareceram (`data-sb-same`).
 */
export const PAGER_JS = `${PAGER_ITEMS_JS}
window.sbPager=function(D){
var offs=[];
function hrefs(el){var o={};el.querySelectorAll("a[href]").forEach(function(a){o[a.getAttribute("href")]=1});return o}
function trim(a,b,prev){
if(a.isEqualNode(b)){b.setAttribute("data-sb-same","");return}
var k=Object.keys(hrefs(b));
if(k.length<=1){if(k.length===1&&prev[k[0]]&&!b.querySelector("[data-sb-pager]"))b.setAttribute("data-sb-same","");return}
for(var i=0;i<b.children.length;i++)if(a.children[i])trim(a.children[i],b.children[i],prev)}
(D||document).querySelectorAll("[data-sb-pager]").forEach(function(nav){
if(nav.getAttribute("data-sb-ready"))return;
var host=nav.closest("[data-block-id]");if(!host)return;
var id=host.getAttribute("data-block-id"),mode=nav.getAttribute("data-sb-pager"),copies=[];
for(var s=host.nextElementSibling;s&&s.getAttribute("data-block-id")===id&&s.hasAttribute("data-sb-page");s=s.nextElementSibling)copies.push(s);
if(!copies.length)return;
nav.setAttribute("data-sb-ready","1");
var home=nav.parentNode,spot=document.createComment("sb-pager");home.insertBefore(spot,nav);
var seen=hrefs(host),pages=[host];
for(var i=0;i<copies.length;i++){var h=hrefs(copies[i]),nw=false;for(var key in h)if(!seen[key]){nw=true;seen[key]=1}if(!nw)break;pages.push(copies[i])}
var n=pages.length,ac=new AbortController(),o={signal:ac.signal};
copies[copies.length-1].after(nav);
nav.setAttribute("data-pages",String(n));
offs.push(function(){ac.abort();spot.parentNode&&spot.parentNode.insertBefore(nav,spot);spot.remove();nav.hidden=true;nav.removeAttribute("data-sb-ready");host.hidden=false;copies.forEach(function(c){c.hidden=true;c.querySelectorAll("[data-sb-same]").forEach(function(x){x.removeAttribute("data-sb-same")})})});
if(n<2)return;
nav.hidden=false;
if(mode==="more"){
var shown=1,prev=hrefs(host);
nav.addEventListener("click",function(e){
if(!(e.target.closest&&e.target.closest(".sb-paging-more"))||shown>=n)return;
var pg=pages[shown];trim(host,pg,prev);
var h=hrefs(pg);for(var k in h)prev[k]=1;
pg.hidden=false;shown++;
if(shown>=n)nav.hidden=true},o);
return}
var cur=1,list=nav.querySelector(".sb-paging-nums"),back=nav.querySelector(".sb-paging-prev"),fwd=nav.querySelector(".sb-paging-next");
function draw(){
if(list){list.textContent="";sbPagerItems(n,cur).forEach(function(v){var el;if(v){el=document.createElement("button");el.type="button";el.setAttribute("data-go",String(v));if(v===cur){el.className="on";el.setAttribute("aria-current","page")}el.textContent=String(v)}else{el=document.createElement("span");el.className="sb-paging-gap";el.textContent="…"}list.appendChild(el)})}
if(back)back.disabled=cur===1;if(fwd)fwd.disabled=cur===n}
function go(c){
cur=Math.min(Math.max(1,c),n);
pages.forEach(function(p,k){p.hidden=k+1!==cur});
draw();
var top=pages[cur-1].getBoundingClientRect().top;
if(top<0)try{pages[cur-1].scrollIntoView({behavior:"smooth",block:"start"})}catch(e){}}
nav.addEventListener("click",function(e){
var b=e.target.closest&&e.target.closest("button");if(!b||b.disabled)return;
if(b===back)go(cur-1);else if(b===fwd)go(cur+1);else if(b.getAttribute("data-go"))go(Number(b.getAttribute("data-go")))},o);
draw()});
return function(){offs.forEach(function(f){f()});offs=[]}};`;
