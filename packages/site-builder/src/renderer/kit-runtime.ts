/**
 * Brilho que segue o mouse nos cards do bento (Magic UI `magic-card`): grava a posição do ponteiro em `--mx`/`--my`
 * do card; o CSS (`renderer/kit.ts`) desenha o brilho ali. Sai do card: o brilho vai para fora. Só entra nas
 * páginas que têm um card desses (`data-kit-glow`).
 */
export const KIT_RUNTIME = `(function(){var last=null;function off(c){c.style.setProperty("--mx","-400px");c.style.setProperty("--my","-400px")}
document.addEventListener("pointermove",function(e){var c=e.target&&e.target.closest?e.target.closest("[data-kit-glow]"):null;if(last&&last!==c)off(last);last=c;if(!c)return;var r=c.getBoundingClientRect();c.style.setProperty("--mx",(e.clientX-r.left)+"px");c.style.setProperty("--my",(e.clientY-r.top)+"px")},{passive:true});
document.addEventListener("pointerleave",function(){if(last)off(last);last=null})})();`;
