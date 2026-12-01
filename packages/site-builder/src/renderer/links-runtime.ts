/**
 * Links próprios dos itens (`Block.links`, gravados pelo botão "Link" do editor num texto, ícone ou imagem sem campo
 * de link): o bloco leva `data-sb-links` (caminho `nth-child` → endereço) e este script, no site publicado, acha cada
 * item. Num `<a>` troca o endereço; nos outros, o item vira clicável (Enter também abre). Endereço de fora abre em
 * nova aba. Só entra nas páginas que têm algum (`exportStatic`).
 */
export const LINKS_RUNTIME = `(function(){document.querySelectorAll("[data-sb-links]").forEach(function(b){var m;try{m=JSON.parse(b.getAttribute("data-sb-links")||"{}")}catch(e){return}
Object.keys(m).forEach(function(p){var el=b;p.split(".").forEach(function(n){el=el&&el.children[+n-1]});var u=m[p];if(!el||!u)return;var ext=/^(https?:)?\\/\\//i.test(u);
if(el.tagName==="A"){el.setAttribute("href",u);if(ext){el.target="_blank";el.rel="noopener"}return}
var go=function(){if(ext)window.open(u,"_blank","noopener");else location.href=u};el.setAttribute("role","link");el.tabIndex=0;el.style.cursor="pointer";
el.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("a")!==null&&e.target.closest("a")!==el)return;e.preventDefault();go()});
el.addEventListener("keydown",function(e){if(e.key==="Enter")go()})})})})();`;
