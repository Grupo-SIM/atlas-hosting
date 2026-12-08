/**
 * Submenu dos cabeçalhos dos templates (`DropCaret` + `DropMenu` em `blocks/helpers.tsx`): o item com subitens vira
 * `.sb-dd`; no computador a lista `.sb-dd-menu` abre embaixo dele ao passar o mouse (ou com o foco do teclado).
 * As cores e a fonte de cada template vêm depois, no CSS da variante; `ddStacked` é a versão do menu do celular
 * (lista aberta, sem caixa flutuante), que cada variante chama dentro da própria regra de tela pequena.
 */
export const DD_CSS = `
.sb-dd{position:relative}
.sb-dd>a{display:inline-flex;align-items:center;gap:8px}
.sb-dd-caret{flex:none;width:6px;height:6px;margin-top:-4px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg);opacity:.7;transition:transform .2s}
.sb-dd:hover>a .sb-dd-caret,.sb-dd:focus-within>a .sb-dd-caret{transform:translateY(3px) rotate(225deg)}
.sb-dd-menu{position:absolute;top:100%;left:0;z-index:60;display:flex;flex-direction:column;min-width:220px;padding:8px 0;background:#fff;border-radius:8px;box-shadow:0 14px 34px rgba(15,20,40,.16);text-align:left;opacity:0;visibility:hidden;transform:translateY(8px);transition:opacity .2s,transform .2s,visibility 0s linear .2s}
.sb-dd:hover>.sb-dd-menu,.sb-dd:focus-within>.sb-dd-menu{opacity:1;visibility:visible;transform:none;transition-delay:0s}
.sb-dd-menu a{display:block;padding:10px 20px;color:#1c1c1c;font-size:15px;line-height:1.35;white-space:nowrap;text-decoration:none}
.sb-dd-menu a:hover,.sb-dd-menu a:focus{background:rgba(0,0,0,.05)}
`;

/** Menu do celular: os subitens ficam abertos logo abaixo do item, sem caixa flutuante. `x` = escopo da regra. */
export const ddStacked = (x: string) => `
${x} .sb-dd{display:block}
${x} .sb-dd .sb-dd-caret{display:none}
${x} .sb-dd-menu{position:static;display:flex;min-width:0;padding:0;background:none;border-radius:0;box-shadow:none;opacity:1;visibility:visible;transform:none;transition:none;text-align:inherit}
${x} .sb-dd-menu a{white-space:normal;font-size:.88em;font-weight:500;opacity:.85}
`;
