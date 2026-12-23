import { BLOCK_ANCHOR, type Block } from "../model/index.js";
import { ELEMENT_PATH } from "../model/style.js";

/**
 * IDs dos itens (`elId` no estilo do item: "ID do botão" na aba Conteúdo, "ID" em Avançado → Layout), caminho
 * `nth-child` → id. Só os válidos (mesma regra da âncora do bloco) e um por id.
 */
export function elementIds(block: Block): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  const seen = new Set<string>();
  for (const [path, style] of Object.entries(block.elStyles ?? {})) {
    const id = typeof style?.elId === "string" ? style.elId.trim() : "";
    if (!(ELEMENT_PATH.test(path) && BLOCK_ANCHOR.test(id)) || seen.has(id))
      continue;
    seen.add(id);
    out[path] = id;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * No site publicado, põe o `id` de cada item (`data-sb-ids` do bloco). Id que já existe na página fica com quem já
 * tinha (o bloco duplicado leva o mesmo). Chegando com `#id` no endereço, rola até o item.
 */
export const IDS_RUNTIME = `(function(){document.querySelectorAll("[data-sb-ids]").forEach(function(b){var m;try{m=JSON.parse(b.getAttribute("data-sb-ids")||"{}")}catch(e){return}
Object.keys(m).forEach(function(p){var el=b;p.split(".").forEach(function(n){el=el&&el.children[+n-1]});var id=m[p];if(!el||!id||document.getElementById(id))return;el.id=id})});
var h=decodeURIComponent(location.hash.slice(1));if(h){var t=document.getElementById(h);if(t&&t.scrollIntoView)t.scrollIntoView()}})();`;
