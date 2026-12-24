/**
 * Variante "magma" (`theme.variant = "magma"`): portfólio de web designer numa cena 3D só (poço de projetos visto de
 * cima que vira três anéis em volta do título; ao rolar, a câmera mergulha até o personagem na pedra, no chão de
 * lava). O bloco é o `mmPortfolio` (`blocks/magma.tsx`) e o movimento é o runtime de `runtime/magma/` (o código do
 * pacote original), empacotado em `frontend/public/magma/` por `scripts/magma-runtime.mjs`.
 *
 * `ORIGINAL_CSS` é o CSS do pacote (tokens, base, pílulas, barra, hero, pé, etiqueta, case e painéis) com cada
 * seletor sob `.sb-mm` e as classes do `<html>` com o prefixo `mm-` (`mm-site`, `mm-js`, `mm-luz-acesa`, `mm-trava`,
 * `mm-mira`, `mm-reduzido`, postas pelo script de abertura do bloco e pelo runtime). Os tons do texto (`--texto-2`,
 * `--texto-3`, `--linha`) seguem a cor do texto do tema. `EDIT_CSS` é a versão parada do editor e das miniaturas.
 */
export const isMagma = (theme: Record<string, string>) =>
  theme.variant === "magma";

/** Onde ficam o runtime, o avatar e as imagens da demo (pasta `frontend/public/magma/` do Atlas). */
export const MAGMA_ASSETS = "https://atlashosting.com.br/magma/";

const safe = (v: string | undefined, fallback: string) =>
  v && !/[;{}<>]/.test(v) ? v : fallback;

/**
 * Os papéis da paleta (`tokens.css` do pacote): a brasa é a cor principal do tema, o grafite é o fundo e o texto é a
 * cor do texto; o resto são cores extras da variante (`variant-tokens.ts`). A cena 3D lê `--brasa`, `--grafite` e
 * `--fundo` da raiz do site.
 */
export function magmaVars(
  theme: Record<string, string>
): Record<string, string> {
  return {
    "--barra-acesa": safe(theme.bar, "#1a0b06"),
    "--brasa": safe(theme.accent, "#ff5a1a"),
    "--brasa-quente": safe(theme.warm, "#ffb15c"),
    "--brasa-tinta": safe(theme.ink, "#1d0b03"),
    "--fundo": safe(theme.deep, "#120a07"),
    "--grafite": safe(theme.bg, "#2a2521"),
    "--painel": safe(theme.panel, "#140c09"),
    "--texto": safe(theme.fg, "#f5eee8"),
  };
}

const ORIGINAL_CSS = `
.sb-mm{--grafite:#2a2521;--fundo:#120a07;--barra-acesa:#1a0b06;--brasa:#ff5a1a;--brasa-quente:#ffb15c;--texto:#f5eee8;--texto-2:color-mix(in srgb,var(--texto) 64%,transparent);--texto-3:color-mix(in srgb,var(--texto) 42%,transparent);--linha:color-mix(in srgb,var(--texto) 16%,transparent);--vidro:rgba(24, 15, 11, 0.58);--painel:#140c09;--f-texto:'Geist Variable', 'Geist',system-ui,sans-serif;--f-destaque:'Zodiak', 'Times New Roman',serif;--su:min(1px, 100vw / 1280);--margem:max(20px,calc(32 * var(--su)));--curva:cubic-bezier(0.22, 1, 0.36, 1);--curva-io:cubic-bezier(0.65, 0, 0.35, 1)}
@media (max-width:760px){.sb-mm{--su:min(1px, 100vw / 390);--margem:20px}}
.sb-mm *,.sb-mm *::before,.sb-mm *::after{box-sizing:border-box}
html.mm-site{-webkit-text-size-adjust:100%}
html.mm-site body{margin:0;overscroll-behavior-y:none}
.sb-mm{margin:0;font-family:var(--f-texto);font-size:16px;line-height:1.5;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;overscroll-behavior-y:none}
.sb-mm img{display:block;max-width:100%}
.sb-mm button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.sb-mm a,.sb-mm button{-webkit-tap-highlight-color:transparent}
.sb-mm a{color:inherit;text-decoration:none}
.sb-mm em{font-family:var(--f-destaque);font-style:italic;font-weight:400}
.sb-mm [hidden]{display:none !important}
.sb-mm :focus-visible{outline:2px solid var(--brasa-quente);outline-offset:3px;border-radius:6px}
.sb-mm .palco{position:fixed;left:0;top:0;width:100%;height:100vh;height:100lvh;display:block;z-index:0}
html.mm-mira .sb-mm .palco{cursor:pointer}
.sb-mm .trilho{position:relative;height:260vh;height:260svh;z-index:1;pointer-events:none}
.sb-mm .trilho > *{pointer-events:auto}
.sb-mm .pular{position:fixed;left:12px;top:12px;z-index:100;padding:10px 16px;border-radius:999px;background:var(--texto);color:var(--fundo);font-size:14px;transform:translateY(-160%);transition:transform 0.3s var(--curva)}
.sb-mm .pular:focus-visible{transform:none}
html.mm-site,.sb-mm .case-rolagem,.sb-mm .painel{scrollbar-width:none}
html.mm-site::-webkit-scrollbar,.sb-mm .case-rolagem::-webkit-scrollbar,.sb-mm .painel::-webkit-scrollbar{display:none}
.sb-mm .rolagem{position:absolute;top:8px;right:3px;bottom:8px;width:12px;z-index:5;pointer-events:none}
.sb-mm .rolagem-pagina,.sb-mm .painel > .rolagem{position:fixed}
.sb-mm .rolagem-pagina{z-index:30}
.sb-mm .rolagem.vazia,html.mm-trava .sb-mm .rolagem-pagina{display:none}
.sb-mm .rolagem-alca{position:absolute;top:0;right:0;width:12px;pointer-events:auto;cursor:grab;touch-action:none}
.sb-mm .rolagem-alca::after{content:'';position:absolute;top:0;bottom:0;right:2px;width:4px;border-radius:4px;background:var(--texto);opacity:0;transition:opacity 0.35s var(--curva),width 0.2s var(--curva)}
.sb-mm .rolagem.acesa .rolagem-alca::after{opacity:0.34}
.sb-mm .rolagem.arrasto .rolagem-alca{cursor:grabbing}
.sb-mm .rolagem.arrasto .rolagem-alca::after{width:6px;opacity:0.62}
@media (hover:hover){.sb-mm .rolagem-alca:hover::after{width:6px;opacity:0.62}}
@media (hover:none){.sb-mm .rolagem-alca{pointer-events:none}}
html.mm-trava,html.mm-trava body{overflow:hidden}
.sb-mm .pilula{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:38px;padding:0 17px;border-radius:999px;font-size:14px;font-weight:500;letter-spacing:-0.005em;white-space:nowrap;transition:background-color 0.3s var(--curva),color 0.3s var(--curva),border-color 0.3s var(--curva),transform 0.3s var(--curva)}
.sb-mm .pilula:active{transform:scale(0.96)}
.sb-mm .pilula,.sb-mm .redondo{position:relative}
.sb-mm .pilula::after,.sb-mm .redondo::after{content:'';position:absolute;inset:-4px;border-radius:inherit}
.sb-mm .pilula svg{fill:currentColor;flex:none}
.sb-mm .pilula-brasa{background:var(--brasa);color:var(--brasa-tinta)}
.sb-mm .pilula-clara{background:var(--texto);color:#170d09}
.sb-mm .pilula-vidro{background:var(--vidro);color:var(--texto);box-shadow:inset 0 0 0 1px var(--linha)}
.sb-mm .pilula-contorno{color:var(--texto);box-shadow:inset 0 0 0 1px rgba(245, 238, 232, 0.5)}
.sb-mm .pilula-contorno span{transition:transform 0.3s var(--curva);display:inline-block}
.sb-mm .pilula-grande{height:50px;padding:0 24px;font-size:16px}
.sb-mm .redondo{width:38px;height:38px;border-radius:50%;display:inline-grid;place-items:center;box-shadow:inset 0 0 0 1px rgba(245, 238, 232, 0.55);font-size:16px;transition:background-color 0.3s var(--curva),color 0.3s var(--curva),transform 0.3s var(--curva)}
.sb-mm .redondo:active{transform:scale(0.94)}
.sb-mm .marca{display:inline-flex;align-items:baseline;gap:3px;font-size:23px;font-weight:600;letter-spacing:-0.055em;line-height:1;color:var(--texto);transition:opacity 0.3s var(--curva)}
.sb-mm .marca{position:relative}
.sb-mm .marca::after{content:'';position:absolute;inset:-11px -8px}
.sb-mm .marca-ponto{width:7px;height:7px;border-radius:50%;background:var(--brasa);box-shadow:0 0 10px var(--brasa);transform:translateY(-1px)}
@media (hover:hover){.sb-mm .pilula-brasa:hover{background:var(--brasa-quente)}.sb-mm .pilula-clara:hover{background:#fff}.sb-mm .pilula-vidro:hover{background:rgba(48, 29, 20, 0.78);box-shadow:inset 0 0 0 1px rgba(245, 238, 232, 0.34)}.sb-mm .pilula-contorno:hover{background:var(--texto);color:#170d09;box-shadow:inset 0 0 0 1px var(--texto)}.sb-mm .pilula-contorno:hover span{transform:translateX(2px)}.sb-mm .redondo:hover{background:var(--texto);color:#170d09}.sb-mm .marca:hover{opacity:0.78}}
.sb-mm .barra{position:fixed;top:0;left:0;right:0;z-index:20;display:flex;align-items:center;justify-content:space-between;padding:max(18px,env(safe-area-inset-top)) var(--margem) 18px;pointer-events:none}
.sb-mm .barra > *{pointer-events:auto}
.sb-mm .barra-acoes{display:flex;gap:8px}
@media (max-width:520px){.sb-mm .barra{padding-top:max(14px,env(safe-area-inset-top))}.sb-mm .barra .pilula{height:36px;padding:0 14px;font-size:13px}}
.sb-mm .hero{position:fixed;inset:0;z-index:10;pointer-events:none;display:grid;place-items:center;transition:opacity 0.55s var(--curva),transform 0.8s var(--curva)}
.sb-mm .hero.fora{opacity:0;transform:scale(0.96)}
.sb-mm .hero-titulo{margin:0;text-align:center;font-weight:400;font-size:clamp(26px,calc(min(100vw, 100vh) * 0.066), 64px);line-height:1.02;letter-spacing:-0.045em;color:var(--texto);text-shadow:0 2px 30px rgba(18, 8, 4, 0.55)}
.sb-mm .hero-linha{display:block}
.sb-mm .hero-titulo em{font-size:1.08em;letter-spacing:-0.02em;padding-right:0.04em}
.sb-mm .hero-lado{position:absolute;top:50%;transform:translateY(-50%);width:240px;margin:0;font-size:15px;line-height:1.42;color:var(--texto-2)}
.sb-mm .hero-esq{left:var(--margem)}
.sb-mm .hero-dir{right:var(--margem)}
html.mm-js .sb-mm .hero-lado{opacity:0;transition:opacity 0.9s var(--curva) 0.25s}
html.mm-luz-acesa .sb-mm .hero-lado{opacity:1}
@media (max-width:900px) and (orientation:landscape){.sb-mm .hero-lado{width:180px;font-size:14px}}
@media (orientation:portrait){.sb-mm .hero{bottom:auto;height:100vh;height:100svh;padding:150px 0 80px}.sb-mm .hero-titulo{font-size:clamp(24px,min(8.8vw,calc(0.157 * min(60vw, (100vh - 230px) / 2))), 64px)}.sb-mm .hero-lado{top:76px;transform:none;width:auto;max-width:330px;font-size:15px}.sb-mm .hero-esq{left:var(--margem);right:var(--margem)}.sb-mm .hero-dir{display:none}}
@supports (height:100svh){@media (orientation:portrait){.sb-mm .hero-titulo{font-size:clamp(24px,min(8.8vw,calc(0.157 * min(60vw, (100svh - 230px) / 2))), 64px)}}}
.sb-mm .pe{position:fixed;right:var(--margem);bottom:max(22px,env(safe-area-inset-bottom));z-index:15;display:flex;flex-direction:column;align-items:flex-end;gap:10px}
.sb-mm .pe-rotulo{margin:8px 4px 0 0;font-size:13px;color:var(--texto-3)}
.sb-mm .pe-redes{display:flex;gap:6px;margin:0;padding:0;list-style:none}
.sb-mm .pe-redes .pilula{height:32px;padding:0 13px;font-size:13px}
html.mm-js .sb-mm .pe{opacity:0;transition:opacity 0.9s var(--curva) 0.35s}
html.mm-luz-acesa .sb-mm .pe{opacity:1}
@media (max-width:760px){.sb-mm .pe{bottom:max(18px,env(safe-area-inset-bottom));right:20px}.sb-mm .pe-rotulo,.sb-mm .pe-redes{display:none}}
.sb-mm .etiqueta{position:fixed;left:0;top:0;z-index:30;pointer-events:none;display:flex;align-items:center;gap:10px;padding:5px 14px 5px 5px;border-radius:12px;background:rgba(20, 12, 9, 0.86);box-shadow:inset 0 0 0 1px var(--linha), 0 10px 30px rgba(0, 0, 0, 0.35);opacity:0;transition:opacity 0.22s var(--curva);will-change:transform}
.sb-mm .etiqueta.vista{opacity:1}
.sb-mm .etiqueta-img{width:64px;height:37px;border-radius:7px;object-fit:cover;object-position:top}
.sb-mm .etiqueta-txt{display:flex;flex-direction:column;line-height:1.2}
.sb-mm .etiqueta-nome{font-size:14px;font-weight:500}
.sb-mm .etiqueta-tipo{font-size:12px;color:var(--texto-2)}
@media (hover:none){.sb-mm .etiqueta{display:none}}
.sb-mm .case{position:fixed;inset:0;z-index:40}
.sb-mm .case.sobre{z-index:55}
.sb-mm .case-fundo{position:absolute;inset:0;width:100%;height:100%;display:block}
.sb-mm .case::before{content:'';position:absolute;inset:0;z-index:1;pointer-events:none;background:radial-gradient(120% 90% at 50% 0%,rgba(20, 10, 6, 0.55),rgba(14, 8, 6, 0.86))}
.sb-mm .case-topo{position:absolute;z-index:3;top:0;left:0;right:0;height:74px;display:flex;align-items:center;justify-content:space-between;padding:0 var(--margem);background:linear-gradient(rgba(14, 8, 6, 0.85),rgba(14, 8, 6, 0))}
.sb-mm .case-acoes{display:flex;gap:8px}
.sb-mm .case-rolagem{position:absolute;inset:0;z-index:2;overflow-y:auto;overscroll-behavior:contain;outline:none}
.sb-mm .case-miolo{width:min(1120px,calc(100% - 2 * var(--margem)),calc((100svh - 250px) * 1.739));margin:0 auto;padding:92px 0 140px}
.sb-mm .moldura{margin:0;border-radius:18px;overflow:hidden;background:#1c120e;box-shadow:0 0 0 1px rgba(255, 238, 226, 0.5), 0 0 46px color-mix(in srgb,var(--brasa) 22%,transparent), 0 30px 80px rgba(0, 0, 0, 0.45)}
.sb-mm .moldura img{width:100%;height:auto}
.sb-mm .case-capa{aspect-ratio:1600 / 920}
.sb-mm .case-capa img{height:100%;object-fit:cover;object-position:top}
.sb-mm .case-info{display:grid;grid-template-columns:5fr 6fr;gap:64px;margin:40px 0 104px}
.sb-mm .case-nome{margin:0 0 12px;font-size:clamp(40px, 5vw, 64px);font-weight:400;letter-spacing:-0.045em;line-height:1}
.sb-mm .case-tipo{margin:0;font-size:16px;color:var(--texto-2)}
.sb-mm .case-ficha{display:flex;gap:40px;margin:32px 0 0}
.sb-mm .case-ficha dt{font-size:12px;color:var(--texto-3);margin-bottom:4px}
.sb-mm .case-ficha dd{margin:0;font-size:15px}
.sb-mm .case-texto p{margin:0 0 18px;font-size:18px;line-height:1.55;color:var(--texto-2)}
.sb-mm .case-texto p:first-child{color:var(--texto)}
.sb-mm .case-print{margin-bottom:40px}
.sb-mm .case-mais{margin-top:128px}
.sb-mm .case-mais-titulo{margin:0 0 28px;font-size:clamp(32px, 3.6vw, 48px);font-weight:400;letter-spacing:-0.045em;line-height:1}
.sb-mm .case-mais-lista{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3, 1fr);gap:20px}
.sb-mm .case-mais-item{display:block}
.sb-mm .case-mais-img{display:block;aspect-ratio:1600 / 920}
.sb-mm .case-mais-img img{height:100%;object-fit:cover;object-position:top;transition:transform 0.7s var(--curva)}
.sb-mm .case-mais-nome{display:block;margin-top:14px;font-size:22px;font-weight:500;letter-spacing:-0.03em;line-height:1.1;transition:color 0.35s var(--curva)}
.sb-mm .case-mais-tipo{display:block;margin-top:4px;font-size:14px;color:var(--texto-2)}
.sb-mm .case-mais-item:focus-visible{outline:none}
.sb-mm .case-mais-item:focus-visible .case-mais-nome{color:var(--brasa-quente)}
.sb-mm .case-mais-item:focus-visible .case-mais-img{box-shadow:0 0 0 2px var(--brasa-quente), 0 0 46px color-mix(in srgb,var(--brasa) 30%,transparent)}
.sb-mm .case-info,.sb-mm .case-print,.sb-mm .case-mais{transition:opacity 0.6s var(--curva),transform 0.8s var(--curva)}
.sb-mm .case.entrando .case-info,.sb-mm .case.entrando .case-print,.sb-mm .case.entrando .case-mais{opacity:0;transform:translateY(26px)}
.sb-mm .case-topo,.sb-mm .case-fundo,.sb-mm .case::before{transition:opacity 0.45s var(--curva)}
.sb-mm .case.entrando .case-topo,.sb-mm .case.entrando .case-fundo,.sb-mm .case.entrando::before{opacity:0}
.sb-mm .case.saindo .case-rolagem{opacity:0;transition:opacity 0.35s var(--curva)}
.sb-mm .case.saindo .case-topo,.sb-mm .case.saindo .case-fundo,.sb-mm .case.saindo::before{opacity:0}
.sb-mm .case-capa.voando{visibility:hidden}
.sb-mm .voo{position:fixed;left:0;top:0;z-index:45;pointer-events:none;transform-origin:0 0;border-radius:14px;overflow:hidden;background-size:cover;background-position:top center;box-shadow:0 0 0 1px rgba(255, 238, 226, 0.5), 0 0 46px color-mix(in srgb,var(--brasa) 22%,transparent)}
@media (max-width:760px){.sb-mm .case-topo{height:64px}.sb-mm .case-miolo{padding-top:76px;padding-bottom:96px}.sb-mm .moldura{border-radius:12px}.sb-mm .case-info{grid-template-columns:1fr;gap:28px;margin:36px 0 64px}.sb-mm .case-texto p{font-size:16px}.sb-mm .case-print{margin-bottom:24px}.sb-mm .case-mais{margin-top:80px}.sb-mm .case-mais-lista{grid-template-columns:1fr;gap:16px}.sb-mm .case-mais-item{display:grid;grid-template-columns:44% 1fr;column-gap:16px;align-items:center}.sb-mm .case-mais-img{grid-row:span 2}.sb-mm .case-mais-nome{margin-top:0;font-size:20px;align-self:end}.sb-mm .case-mais-tipo{align-self:start}.sb-mm .case-acoes .redondo{width:36px;height:36px}}
@media (hover:hover){.sb-mm .case-mais-item:hover .case-mais-nome{color:var(--brasa-quente)}.sb-mm .case-mais-item:hover .case-mais-img img{transform:scale(1.04)}}
.sb-mm .painel{position:fixed;inset:0;z-index:50;overflow-y:auto;overscroll-behavior:contain;padding:0 var(--margem) 88px;background:radial-gradient(90% 60% at 50% 110%,color-mix(in srgb,var(--brasa) 16%,transparent),color-mix(in srgb,var(--brasa) 0%,transparent) 70%),var(--painel);opacity:0;transform:translateY(14px);transition:opacity 0.45s var(--curva),transform 0.6s var(--curva)}
.sb-mm .painel.aberto{opacity:1;transform:none}
.sb-mm .painel.na-frente{z-index:51}
.sb-mm .painel-topo{position:sticky;top:0;z-index:2;height:74px;display:flex;align-items:center;justify-content:space-between;background:linear-gradient(var(--painel) 62%,rgba(20, 12, 9, 0))}
.sb-mm .painel-titulo{margin:0;font-size:24px;font-weight:500;letter-spacing:-0.03em}
.sb-mm .painel-rotulo{display:inline-flex;align-items:center;gap:10px;font-size:14px;color:var(--texto-2)}
.sb-mm .obras-total{font-size:14px;color:var(--texto-3);font-weight:400;vertical-align:super;margin-left:2px}
.sb-mm .obras-grade{list-style:none;margin:20px auto 0;padding:0;max-width:1240px;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px, 1fr));gap:32px 20px}
.sb-mm .obra{display:block;width:100%;text-align:left}
.sb-mm .obra-img{display:block;aspect-ratio:1600 / 920;border-radius:12px;overflow:hidden;background:#1c120e;box-shadow:0 0 0 1px var(--linha);transition:box-shadow 0.35s var(--curva)}
.sb-mm .obra-img img{width:100%;height:100%;object-fit:cover;object-position:top;transition:transform 0.7s var(--curva)}
.sb-mm .obra-nome{display:block;margin-top:12px;font-size:18px;font-weight:500;letter-spacing:-0.02em}
.sb-mm .obra-tipo{display:block;margin-top:2px;font-size:14px;color:var(--texto-2)}
.sb-mm .obra:focus-visible .obra-img{box-shadow:0 0 0 1px rgba(255, 238, 226, 0.6), 0 0 30px color-mix(in srgb,var(--brasa) 30%,transparent)}
.sb-mm .obra:focus-visible{outline:none}
.sb-mm .menu-miolo{max-width:1240px;margin:0 auto;min-height:calc(100svh - 74px - 88px);display:grid;grid-template-columns:1.15fr 1fr;gap:64px;align-items:end;padding-top:40px}
.sb-mm .menu-links a{display:block;width:fit-content;font-size:clamp(44px, 5.6vw, 76px);line-height:1.06;letter-spacing:-0.05em;color:var(--texto);transition:color 0.3s var(--curva),transform 0.4s var(--curva)}
.sb-mm .menu-links a:focus-visible{color:var(--brasa-quente);transform:translateX(10px)}
.sb-mm .menu-bio{margin:0 0 24px;font-size:18px;line-height:1.55;color:var(--texto);max-width:460px}
.sb-mm .menu-servicos{margin:0 0 32px;padding:0;list-style:none;font-size:15px;color:var(--texto-2)}
.sb-mm .menu-servicos li{padding:9px 0;border-top:1px solid var(--linha)}
.sb-mm .menu-email{font-size:20px;letter-spacing:-0.02em;border-bottom:1px solid rgba(245, 238, 232, 0.4);padding-bottom:2px;transition:color 0.3s var(--curva),border-color 0.3s var(--curva)}
.sb-mm .contato-titulo{margin:14vh 0 0;max-width:900px;font-size:clamp(40px, 5vw, 64px);font-weight:400;letter-spacing:-0.045em;line-height:1.02}
.sb-mm .contato-titulo em{font-size:1.06em}
.sb-mm .contato-texto{max-width:560px;margin:24px 0 40px;font-size:18px;line-height:1.55;color:var(--texto-2)}
.sb-mm .contato-acoes{display:flex;flex-wrap:wrap;gap:10px}
.sb-mm .ponto-vivo{width:8px;height:8px;border-radius:50%;background:#6ee36a;box-shadow:0 0 10px rgba(110, 227, 106, 0.8)}
@media (max-width:760px){.sb-mm .painel-topo{height:64px}.sb-mm .obras-grade{grid-template-columns:1fr 1fr;gap:24px 12px}.sb-mm .obra-nome{font-size:16px}.sb-mm .obra-tipo{font-size:13px}.sb-mm .menu-miolo{grid-template-columns:1fr;gap:40px;align-items:start;padding-top:24px}.sb-mm .menu-links a{font-size:46px}.sb-mm .contato-titulo{margin-top:8vh}.sb-mm .contato-acoes .pilula{width:100%}}
@media (hover:hover){.sb-mm .obra:hover .obra-img{box-shadow:0 0 0 1px rgba(255, 238, 226, 0.6), 0 0 30px color-mix(in srgb,var(--brasa) 30%,transparent)}.sb-mm .obra:hover .obra-img img{transform:scale(1.04)}.sb-mm .menu-links a:hover{color:var(--brasa-quente);transform:translateX(10px)}.sb-mm .menu-email:hover{color:var(--brasa-quente);border-color:var(--brasa-quente)}}
html.mm-js .sb-mm .marco{opacity:0}
`;

/**
 * Editor e miniaturas: a cena não roda (sem o runtime); a home aparece parada, com a imagem da cena acesa
 * (`poster`) atrás da barra, do título, dos textos dos lados e do pé, e as três janelas (todos os projetos, menu e
 * contato) vêm abertas embaixo, uma depois da outra, para clicar e editar. As medidas da tela da home vão em `cqw`
 * (a largura da moldura do editor), com a mesma proporção da página a 1440 px.
 */
const EDIT_CSS = `
/* o portfólio ocupa a tela toda (cena fixa e trilho de rolagem): sem a folga de 96px que o CSS base dá ao main */
.sb-mm main:has(>.sb-block .mm-cena,>.sb-block .mm-e){padding-top:0!important}
.sb-mm .marca-logo{display:block;height:23px;width:auto;max-width:160px;object-fit:contain}
.sb-mm .mm-e{background:var(--grafite);color:var(--texto)}
.sb-mm .mm-e-tela{position:relative;container-type:inline-size;aspect-ratio:1440/900;min-height:460px;overflow:hidden;background:var(--fundo) center/cover no-repeat}
.sb-mm .mm-e-barra{position:absolute;z-index:2;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;padding:18px var(--margem)}
.sb-mm .mm-e-hero{position:absolute;inset:0;display:grid;place-items:center}
.sb-mm .mm-e .hero-titulo{font-size:clamp(22px,4.45cqw,64px)}
.sb-mm .mm-e-pe{position:absolute;z-index:2;right:var(--margem);bottom:22px;display:flex;flex-direction:column;align-items:flex-end;gap:10px}
.sb-mm .mm-e-pe .pe-rotulo{margin:8px 4px 0 0}
.sb-mm .mm-e-janela{position:relative;padding:0 var(--margem) 72px;background:radial-gradient(90% 60% at 50% 110%,color-mix(in srgb,var(--brasa) 16%,transparent),transparent 70%),var(--painel);border-top:1px solid var(--linha)}
.sb-mm .mm-e-janela .painel-topo{position:static;background:none}
.sb-mm .mm-e-nota{margin:0;padding:22px 0 0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--texto-3)}
.sb-mm .mm-e-janela .menu-miolo{min-height:0;padding-top:12px}
.sb-mm .mm-e-janela .contato-titulo{margin-top:12px}
.sb-mm .mm-e-vazio{display:grid;place-items:center;aspect-ratio:1600/920;border-radius:12px;background:#1c120e;color:var(--texto-3);font-size:13px}
/* a prévia desktop não segue a orientação da janela do editor (o original troca de layout em retrato) */
.sb-mm:not(.sb-narrow) .mm-e .hero-lado{top:50%;transform:translateY(-50%);width:16.7cqw;max-width:none;font-size:clamp(9px,1.04cqw,15px)}
.sb-mm:not(.sb-narrow) .mm-e .hero-dir{display:block}
.sb-narrow .sb-mm .mm-e-tela,.sb-mm.sb-narrow .mm-e-tela{aspect-ratio:390/844}
.sb-mm.sb-narrow .mm-e .hero-titulo{font-size:clamp(22px,8.8cqw,40px)}
.sb-mm.sb-narrow .mm-e .hero-lado{top:76px;transform:none;width:auto;max-width:330px;font-size:15px}
.sb-mm.sb-narrow .mm-e .hero-esq{left:var(--margem);right:var(--margem)}
.sb-mm.sb-narrow .mm-e .hero-dir,.sb-mm.sb-narrow .mm-e-pe .pe-rotulo,.sb-mm.sb-narrow .mm-e-pe .pe-redes{display:none}
.sb-mm.sb-narrow .obras-grade{grid-template-columns:1fr 1fr;gap:24px 12px}
.sb-mm.sb-narrow .menu-miolo{grid-template-columns:1fr;gap:40px;align-items:start}
.sb-mm.sb-narrow .menu-links a{font-size:46px}
`;

export const magmaCss = ORIGINAL_CSS + EDIT_CSS;
