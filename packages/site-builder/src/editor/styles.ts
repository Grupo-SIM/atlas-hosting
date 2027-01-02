import { HEX_RING } from "../model/style.js";

/** Lugar vazio de uma moldura no editor, como no Canva: céu e morros. No site publicado, o lugar vazio não aparece. */
const FRAME_VIEW = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='xMidYMax slice'><rect width='100' height='100' fill='#c9e8fb'/><path d='M12 40a8 8 0 0 1 15-4 7 7 0 0 1 11 4zM62 28a7 7 0 0 1 13-3 6 6 0 0 1 9 3z' fill='#fff'/><path d='M0 74c22-20 40-20 60-4s28 12 40 4v26H0z' fill='#a5d65c'/><path d='M0 88c30-14 60-14 100-2v14H0z' fill='#7cbf3f'/></svg>`
).replace(/'/g, "%27")}") center/cover no-repeat`;
/**
 * CSS do chrome do editor. Visual portado do protótipo "Editor Visual"
 * (neutros quentes, lima #d6f34a nas ações, roxo #6a5ad8 na seleção).
 * Sem `>` nem `&` — vai dentro de <style>.
 */
export const editorCss = `
.sbe{--ink:#1d1c1a;--mute:#6e6b65;--soft:#9a968e;--line:#e5e2db;--line2:#ece9e2;--field:#e0ddd5;--panel:#fcfbf8;--chip:#f1efea;--lime:#d6f34a;--violet:#6a5ad8;--violet-bg:#ebe8f8;--danger:#a3292f;
  display:flex;gap:0;padding:0;box-sizing:border-box;height:calc(100vh - 4rem);min-height:520px;background:#e9e7e1;color:var(--ink);font:13px/1.4 Roboto,system-ui,sans-serif;position:relative;overflow:hidden;-webkit-font-smoothing:antialiased}
.sbe *{box-sizing:border-box}
/* Botões e campos do editor. Fora do site (.sb): estes estilos vazavam para o canvas e mudavam botão, busca e ícone. */
.sbe button:where(:not(.sb *)){font:inherit;color:inherit;cursor:pointer}
.sbe button:disabled:where(:not(.sb *)){opacity:.45;cursor:default}
.sbe button:not([class]):where(:not(.sb *)){background:#fff;border:1px solid var(--field);border-radius:8px;padding:5px 10px}
.sbe input[type=text]:where(:not(.sb *)),.sbe input[type=search]:where(:not(.sb *)),.sbe input[type=date]:where(:not(.sb *)),.sbe input[type=number]:where(:not(.sb *)),.sbe input[type=password]:where(:not(.sb *)),.sbe input:not([type]):where(:not(.sb *)),.sbe textarea:where(:not(.sb *)),.sbe select:where(:not(.sb *)){font:inherit;color:inherit;background:#fff;border:1px solid var(--field);border-radius:8px;padding:6px 10px;outline:none;min-width:0;width:100%}
.sbe input:focus:where(:not(.sb *)),.sbe textarea:focus:where(:not(.sb *)),.sbe select:focus:where(:not(.sb *)){border-color:#b9b4a8}
.sbe input[type=range]:where(:not(.sb *)){accent-color:var(--ink);padding:0;border:0;background:transparent;width:110px;flex:none}

.sbe-panel-card{background:var(--panel);border:0;border-radius:0;display:flex;flex-direction:column;overflow:hidden;min-height:0;flex-shrink:0}
.sbe-panel-card{transition:width .28s cubic-bezier(.2,.8,.2,1),opacity .2s ease,border-color .28s ease}
.sbe-panel-card.collapsed{width:0!important;opacity:0;border-color:transparent;pointer-events:none}
.sbe-leftmain{flex:1;min-width:var(--pw,clamp(228px,20vw,288px));min-height:0;display:flex;flex-direction:column;container-type:inline-size}
.sbe-right>*{min-width:var(--pw,clamp(240px,22vw,290px))}
.sbe.resizing .sbe-panel-card{transition:none}
@media (prefers-reduced-motion:reduce){.sbe-panel-card{transition:none}}
.sbe-left{flex-direction:row;width:calc(clamp(228px,20vw,288px) + 72px);border-right:1px solid var(--line)}
.sbe-right{width:clamp(240px,22vw,290px);border-left:1px solid var(--line)}
.sbe-left.with-rail.collapsed{width:72px!important;opacity:1;border-color:var(--line);pointer-events:auto}
.sbe-left.with-rail .sbe-leftmain{transition:opacity .2s ease}
.sbe-left.with-rail.collapsed .sbe-leftmain{opacity:0}
.sbe-left.with-rail.collapsed .sbe-rail{border-right-color:transparent}
.sbe-resizer{flex:none;width:9px;margin:0 -4px;position:relative;z-index:12;cursor:col-resize;touch-action:none}
.sbe-resizer::after{content:"";position:absolute;top:0;bottom:0;left:4px;width:2px;background:transparent;transition:background-color .15s}
.sbe-resizer:hover::after,.sbe-resizer:active::after{background:var(--violet)}
.sbe-right[hidden]{display:none}
.sbe-center{flex:1;min-width:0;background:var(--panel);border:0;border-radius:0;display:flex;flex-direction:column;overflow:hidden;position:relative}
.sbe-scroll{flex:1;overflow:auto;min-height:0}
.sbe-frame *{scroll-snap-type:none!important}
.sbe-frame [data-sg-hide]{display:none!important}

.sbl{display:flex;flex-direction:column}
.sbl-search{display:flex;align-items:center;gap:8px;height:36px;padding:0 10px;border:1px solid var(--field);border-radius:10px;background:#fff;color:var(--mute)}
.sbe .sbl-search input{flex:1;min-width:0;width:auto;height:32px;padding:0;border:0;border-radius:0;background:transparent}
.sbl-none{padding:14px 16px}
.sbt-sec{display:flex;flex-direction:column;gap:8px;padding:14px 16px 0}
.sbt-sec:last-child{padding-bottom:18px}
.sbt-sec h4{margin:0;font-size:12.5px;font-weight:600;color:var(--ink)}
.sbe .sbt-main,.sbe .sbt-ai{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:38px;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer}
.sbe .sbt-main{border:0;background:var(--violet);color:#fff}
.sbe .sbt-main:hover{background:#5747c9}
.sbe .sbt-ai{border:1px solid var(--field);background:#fff;color:var(--ink)}
.sbe .sbt-ai:hover,.sbe .sbt-row:hover,.sbe .sbt-card:hover{border-color:var(--violet)}
.sbe .sbt-brand{display:flex;align-items:center;gap:6px;padding:0;border:0;background:transparent;color:var(--ink);font-size:12.5px;font-weight:600}
.sbt-brand[aria-expanded=false] svg{transform:rotate(-90deg)}
.sbe .sbt-row{display:block;width:100%;padding:11px 14px;border:1px solid var(--field);border-radius:10px;background:#fff;color:var(--ink);line-height:1.3;text-align:left;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.sbe .sbt-upload{font-size:12.5px;font-weight:600;text-align:center}
.sbt-none{margin:14px 16px 0}
.sbt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
.sbe .sbt-card{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;height:92px;padding:8px;border:1px solid var(--field);border-radius:10px;background:#fff;color:var(--ink);overflow:hidden;cursor:pointer}
.sbe .sbt-card>span{max-width:100%;text-align:center}
.sbe .sbt-card.fx-neon,.sbe .sbt-card.fx-glow,.sbe .sbt-card.fx-3d{background:#14131a}
.sbt-card.fx-marker>span{padding:2px 7px}
.sbl .sbe-sec-head:disabled{opacity:1}
.sbl-top{display:flex;flex-direction:column;gap:10px;padding:0 16px 14px;border-bottom:1px solid var(--line2)}
.sbl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:12px 10px}
.sbe .sbl-grid button{display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0;padding:0;border:0;border-radius:10px;background:transparent;color:var(--ink)}
.sbl-grid button:hover .sbl-thumb,.sbl-grid button:focus-visible .sbl-thumb{border-color:var(--violet);box-shadow:0 2px 10px rgba(106,90,216,.18)}
.sbl-thumb{display:flex;align-items:center;justify-content:center;width:100%;height:84px;border:1px solid var(--line2);border-radius:10px;background:var(--chip);color:var(--mute);overflow:hidden}
.sbl-name{max-width:100%;padding:0 2px;font-size:12px;line-height:1.25;text-align:center;overflow-wrap:anywhere}
.sbl-mine{position:relative;display:flex}
.sbl-mine>button:first-child{flex:1;width:100%}
.sbl-sub{padding:0 4px;color:var(--soft);font-size:10px;line-height:1.2;text-align:center}
.sbe .sbl-mine .sbl-del{position:absolute;top:4px;right:4px;display:none;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:50%;background:#fff;color:var(--ink);box-shadow:0 1px 3px #0003}
.sbl-mine:hover .sbl-del,.sbe .sbl-mine .sbl-del:focus-visible{display:flex}
.sbe .sbl-mine .sbl-ren{right:28px}
.sbe .sbl-mine .sbl-std{position:absolute;top:4px;left:4px;display:flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#fff;color:#6d28d9;box-shadow:0 1px 3px #0003;pointer-events:none}
.sbl-trashed>button:first-child{cursor:default;opacity:.6}
.sbe .sbl-trashed .sbl-del{display:flex}
.sbl-empty{margin:0;padding:10px 12px;border:1px dashed var(--line);border-radius:10px;color:var(--mute);font-size:12px;line-height:1.45}
.sbl-badge{padding:3px 10px;border-radius:999px;background:#e11d48;color:#fff;font-size:11px;font-weight:700}
.sbl-hexring{display:block;width:52px;aspect-ratio:1.155;background:linear-gradient(135deg,#6a5ad8,#22c55e);clip-path:${HEX_RING}}
.sbl-frame-row{display:flex;flex-direction:column;gap:10px;padding:14px 16px 4px}
.sbl>.sbl-frames{padding:14px 16px}
.sbl-frame-row header{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sbl-frame-row h4{margin:0;font-size:13px;font-weight:600}
.sbe .sbl-all{padding:2px 0;border:0;background:transparent;color:var(--violet);font-size:12px;cursor:pointer}
.sbl-frames{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.sbe .sbl-frames>button{display:flex;align-items:center;justify-content:center;height:92px;padding:0;border:1px solid transparent;border-radius:10px;background:transparent;cursor:grab}
.sbe .sbl-frames>button:hover,.sbe .sbl-frames>button:focus-visible{border-color:var(--violet);background:var(--chip)}
.sbl-frm{display:block;max-width:100%}
.sbl-frm .sb-frm{position:relative;margin:0}
.sbl-frm-view{background:${FRAME_VIEW}}
.sbl-frames-head{display:flex;align-items:center;gap:8px}
.sbl-frames-head h3{flex:1;margin:0;font-size:15px;font-weight:600}
.sbe .sbl-frames-head>button{display:inline-flex;padding:6px;border:0;border-radius:8px;background:transparent;cursor:pointer}
.sbe .sbl-frames-head>button:hover{background:var(--chip)}
.sb-edit [data-sb-frame]:has(>.sb-img-empty){background:${FRAME_VIEW}}
.sb-edit .sb-frm-media:has(>.sb-img-empty)>.sb-img-empty,.sb-edit .sb-dev-screen:has(>.sb-img-empty)>.sb-img-empty{background:transparent;min-height:0}
.sbe-canvas.framing .sbe-mediabox{display:none!important}
.sbe-photo{position:fixed;z-index:9;cursor:grab;touch-action:none;outline:2px solid var(--violet)}
.sbe-photo:active{cursor:grabbing}
.sbe-photo img{display:block;width:100%;height:100%;opacity:.35;pointer-events:none}
.sbe-photo i{position:absolute;width:14px;height:14px;margin:-7px;border:2px solid var(--violet);border-radius:50%;background:#fff}
.sbe-photo .nw{left:0;top:0;cursor:nwse-resize}
.sbe-photo .ne{left:100%;top:0;cursor:nesw-resize}
.sbe-photo .sw{left:0;top:100%;cursor:nesw-resize}
.sbe-photo .se{left:100%;top:100%;cursor:nwse-resize}
.sbl-polaroid{display:flex;padding:5px 5px 11px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);transform:rotate(-4deg)}
.sbl-polaroid i{display:block;width:28px;height:24px;background:linear-gradient(135deg,#6a5ad8,#22c55e)}
.sbe-left .sbe-seg button{padding:7px 4px;font-size:12px;gap:4px}
@container (max-width:330px){.sbe-left .sbe-seg button{padding:7px 2px}.sbe-left .sbe-seg button>svg{display:none}}
.sbe-seg{display:flex;gap:2px;background:var(--chip);padding:3px;border-radius:10px}
.sbe-seg button{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;border:0;border-radius:8px;padding:7px 6px;background:transparent;color:var(--mute)}
.sbe-seg button.on{background:#fff;color:var(--ink);font-weight:500;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.sbe-seg.mini{padding:2px;border-radius:8px}
.sbe-seg.mini button{padding:0 6px;height:26px;min-width:28px;border-radius:6px;font-size:11px;flex:1}
.sbe-seg.mini button.on{box-shadow:0 1px 2px rgba(0,0,0,.08)}
.sbe-soon{font-size:9px;font-weight:500;background:var(--ink);color:var(--lime);padding:2px 5px;border-radius:999px}

.sbe-top{height:48px;flex-shrink:0;display:flex;align-items:center;gap:8px;padding:0 12px 0 10px;font-size:13px;color:var(--mute);white-space:nowrap}
.sbe-crumb{display:flex;align-items:center;gap:8px;min-width:0;flex:1}
.sbe-crumb span{overflow:hidden;text-overflow:ellipsis}
.sbe-crumb strong{color:var(--ink);font-weight:500}
.sbe-where{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
.sbe-ibtn{width:30px;height:30px;flex-shrink:0;border:0;border-radius:8px;background:transparent;display:flex;align-items:center;justify-content:center;color:var(--ink)}
.sbe-ibtn:hover:not(:disabled){background:var(--chip)}
.sbe-ibtn.on{background:var(--chip);box-shadow:inset 0 0 0 1px var(--field);color:var(--violet)}
.sbe-tools{display:flex;flex-shrink:0;gap:2px;padding:2px;border-radius:10px;border:1px solid var(--field)}
.sbe-pill{display:flex;flex-shrink:0;align-items:center;gap:7px;border:1px solid var(--field);background:#fff;border-radius:999px;padding:5px 12px;font-size:12px;color:var(--ink)}
.sbe-pill i{width:7px;height:7px;border-radius:50%;background:#8b5cf6;display:block}
.sbe-pill.saving i{background:#d99a1e}
.sbe-pill.error i{background:var(--danger)}
.sbe-pill.unsaved i{background:#e8590c}
.sbe-savectl{position:relative;display:flex;flex-shrink:0;align-items:center;gap:6px}
.sbe .sbe-pillbtn{cursor:pointer;font:inherit;font-size:12px}
.sbe-pillbtn .chev{color:var(--mute)}
.sbe-pillbtn[aria-expanded=true] .chev{transform:rotate(180deg)}
.sbe .sbe-savebtn{display:flex;align-items:center;gap:6px}
.sbe-savepop{position:absolute;top:calc(100% + 6px);right:0;z-index:60;width:260px;padding:12px;border:1px solid var(--line);border-radius:12px;background:#fff;box-shadow:0 12px 32px rgba(0,0,0,.14);display:flex;flex-direction:column;gap:8px}
.sbe-savepop .sbe-line{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;font-weight:600;color:var(--ink)}
.sbe-pill.live i{background:#22a06b}
.sbe-pill.wait i{background:#d99a1e;animation:sbe-pulse 1.2s ease-in-out infinite}
.sbe-pill.idle i{background:#9a968e;animation:sbe-pulse 1.2s ease-in-out infinite}
@keyframes sbe-pulse{50%{opacity:.35}}
.sbe-ads{display:flex;flex-shrink:0;align-items:center;gap:8px;border-radius:999px!important;padding:7px 14px 7px 12px;font-size:13px;font-weight:500;transition:box-shadow .2s,background-color .2s,color .2s}
.sbe-ads i{flex:none;width:9px;height:9px;border-radius:50%;transition:background-color .2s,box-shadow .2s}
.sbe-ads.on{background:var(--lime)!important;border:0!important;color:var(--ink);box-shadow:0 0 0 2px rgba(214,243,74,.45),0 0 14px 3px rgba(214,243,74,.6)}
.sbe-ads.on i{background:#16a34a;box-shadow:0 0 0 2px rgba(22,163,74,.22),0 0 6px 1px rgba(22,163,74,.7)}
.sbe-ads.off{background:#ecebe6!important;border:1px solid #dcdad2!important;color:#8a877f}
.sbe-ads.off i{background:#dc2626}
.sbe-lime{display:flex;flex-shrink:0;align-items:center;gap:6px;background:var(--lime)!important;border:0!important;border-radius:999px!important;padding:7px 14px;font-size:13px;font-weight:500;color:var(--ink)}
.sbe-bar2{min-height:40px;flex-shrink:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:4px 12px;border-bottom:1px solid var(--line2);white-space:nowrap}
.sbe-bar2 .sbe-seg{padding:2px;border-radius:8px}
.sbe-bar2 .sbe-seg button{padding:0;width:30px;height:26px;border-radius:6px}
.sbe-bar2 select{width:auto;height:28px;padding:0 8px;font-size:12px}
/* "Só neste aparelho": ligado, o botão fica roxo e a moldura do site ganha um contorno roxo */
.sbe-only{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--mute);font-size:12px;cursor:pointer}
.sbe-only:hover{color:var(--ink);border-color:var(--field)}
.sbe-only.on{background:var(--violet);border-color:var(--violet);color:#fff;font-weight:600}
.sbe-frame.sbe-scoped{box-shadow:0 0 0 2px var(--violet),0 10px 30px rgba(30,28,24,.08)}
.sbe-devnote{display:flex;align-items:center;gap:7px;margin:10px 12px 0;padding:7px 8px 7px 10px;border-radius:10px;background:#efecfb;color:#4b3fb0;font-size:12px;font-weight:600}
.sbe-right>.sbe-devnote{min-width:0}
.sbe-devnote span{flex:1;min-width:0}
.sbe-devnote button{flex:none;border:0;border-radius:7px;padding:4px 8px;background:#fff;color:#4b3fb0;font-size:11.5px;font-weight:600;cursor:pointer}
.sbe-devnote button:hover{background:#4b3fb0;color:#fff}
.sbe-muted{font-size:12px;color:var(--soft);overflow:hidden;text-overflow:ellipsis;min-width:0}
.sbe-link{background:transparent;border:0;font-size:12px;color:#55524c;text-decoration:underline;padding:0}
.sbe-spacer{flex:1}

.sbe-canvas{flex:1;overflow:auto;background:#f3f1ec;padding:0 16px 16px;min-height:0;touch-action:pan-x pan-y}
/* Espaço acima da página: num ::before, não no padding — o sticky gruda dentro do padding do canvas e o cabeçalho fixo
   dos templates deixava uma fresta de 16px por onde a página aparecia ao rolar (no site publicado ele cola no topo). */
.sbe-canvas::before{content:"";display:block;height:16px}
/* Zoom com pinça em andamento: as barras flutuantes (posicionadas pelo zoom antigo) somem até terminar. */
.sbe-zooming .sbq-bar,.sbe-zooming .sbe-carnav,.sbe-zooming .sbe-areabox,.sbe-zooming .sbe-areatag,.sbe-zooming .sbe-movebar,.sbe-zooming .sbe-plus .row,.sbe-zooming .sbe-mediabox,.sbe-zooming .sbe-framebar{visibility:hidden!important}
.sbe-frame{position:relative;isolation:isolate;contain:layout;container:sbf/inline-size;margin:0 auto;border-radius:10px;overflow:clip;box-shadow:0 0 0 1px var(--field),0 10px 30px rgba(30,28,24,.08)}
/* Janela das cores do outro modo de cor (ColorModeEditor): prévia própria, fora do canvas do editor. */
.sbe-cmode{width:min(1440px,96vw)!important;height:min(920px,92vh);max-height:92vh!important}
.sbe-cmode .cm-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}
.sbe-cmode .cm-head h3{margin:0;font-size:16px;font-weight:600}
.sbe-cmode .cm-switch{margin-left:auto}
.sbe-cmode .cm-note{display:flex;align-items:center;gap:8px;padding:8px 16px;background:#fff6dc;color:#6b4e00;font-size:12.5px;border-bottom:1px solid var(--line)}
.sbe-cmode .cm-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 300px}
.sbe-cmode .cm-view{overflow:auto;background:var(--chip);padding:16px}
.sbe-cmode .cm-side{border-left:1px solid var(--line);overflow:auto;padding:14px;display:flex;flex-direction:column;gap:18px}
.sbe-cmode .cm-side section{display:flex;flex-direction:column;gap:8px}
.sbe-cmode .cm-list{display:flex;flex-direction:column;gap:6px}
.sbe-cmode .cm-row{display:flex;align-items:center;gap:8px}
.sbe-cmode .cm-was{width:14px;height:14px;border-radius:4px;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.sbe-cmode .cm-label{display:flex;flex-direction:column;flex:1;font-size:12.5px;line-height:1.2}
.sbe-cmode .cm-label small{color:var(--mute);font-family:ui-monospace,monospace;font-size:11px}
.sbe-cm-frame{position:relative;isolation:isolate;contain:layout;container:sbf/inline-size;margin:0 auto;border-radius:10px;overflow:clip;box-shadow:0 0 0 1px var(--field),0 10px 30px rgba(30,28,24,.08)}
.sbe-cm-frame[data-sb-mode] *{cursor:pointer!important}
.sbe-cm-frame [data-cm-hover]{outline:1px dashed #6a5ad8!important;outline-offset:-1px}
.sbe-cm-frame [data-cm-sel]{outline:2px solid #6a5ad8!important;outline-offset:-2px}
@media (max-width:760px){.sbe-cmode .cm-body{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto}.sbe-cmode .cm-side{border-left:0;border-top:1px solid var(--line);max-height:40vh}.sbe-cmode .cm-switch{display:none}}
.sbe-canvas .sb-block{cursor:default}
.sbe-frame .sb-block:is([data-block-type=whatsappFloat],[data-block-type=kitWhatsapp]){position:sticky;bottom:0;height:0;z-index:4}
.sbe-frame .sb-float,.sbe-frame .sb .sb-wa{position:absolute}
.sbe-canvas .sb-header .sb-logo,.sbe-canvas .sb-header .sb-logo-img{cursor:grab;touch-action:none;user-select:none}
.sbe-canvas img{-webkit-user-drag:none;user-select:none}
.sbe-canvas iframe{pointer-events:none}
/* Só a mídia do post recebe o mouse: a faixa em volta dela não vira uma "caixa" que se seleciona e se move. */
.sbe-canvas .sb-post-item>.sb-image{pointer-events:none}
.sbe-canvas .sb-post-media{pointer-events:auto}
.sbe-canvas.framing img{cursor:grab}
.sbe-canvas.hand,.sbe-canvas.hand *{cursor:grab!important;user-select:none}
.sbe-canvas.hand.panning,.sbe-canvas.hand.panning *{cursor:grabbing!important}
.sbe-canvas [data-sbe-editing]{cursor:text;outline:2px solid var(--violet);outline-offset:2px;border-radius:2px;user-select:text;-webkit-user-select:text;min-width:1ch}
.sbe-canvas [data-sbe-raw],.sbe-canvas [data-sbe-raw] *{text-transform:none!important}
.sbe-canvas.panning,.sbe-canvas.panning *{cursor:grabbing!important;user-select:none}
.sbe-framebar{position:fixed;z-index:20;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:6px 8px 6px 12px;border-radius:999px;background:#1b1b1f;color:#fff;font-size:12px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
.sbe-framebar button{border:0;border-radius:999px;padding:5px 11px;background:#d6f34a;color:#111;font-weight:700;font-size:12px;cursor:pointer}
.sbe-mediabox{display:none;position:fixed;z-index:7;pointer-events:none;box-sizing:border-box;border:1px dashed var(--violet)}
.sbe-mediabox .h{position:absolute;display:block;width:12px;height:12px;box-sizing:border-box;background:#fff;border:2px solid var(--violet);border-radius:3px;pointer-events:auto;touch-action:none}
/* Item pequeno (ex.: o logo do cabeçalho): as alças dos lados encolhem e as quinas ficam por cima, sempre alcançáveis. */
.sbe-mediabox .nw,.sbe-mediabox .ne,.sbe-mediabox .sw,.sbe-mediabox .se{z-index:1}
.sbe-mediabox .nw{left:-7px;top:-7px;cursor:nwse-resize}
.sbe-mediabox .ne{right:-7px;top:-7px;cursor:nesw-resize}
.sbe-mediabox .sw{left:-7px;bottom:-7px;cursor:nesw-resize}
.sbe-mediabox .se{right:-7px;bottom:-7px;cursor:nwse-resize}
.sbe-mediabox .w,.sbe-mediabox .e{top:50%;width:10px;height:clamp(8px,calc(100% - 26px),30px);translate:0 -50%;cursor:ew-resize}
.sbe-mediabox .w{left:-7px}
.sbe-mediabox .e{right:-7px}
.sbe-mediabox[data-kind=shape] .nw,.sbe-mediabox[data-kind=shape] .ne{display:none}
.sbe-mediabox[data-kind=shape][data-align=left] .w,.sbe-mediabox[data-kind=shape][data-align=right] .e{display:none}
.sbe-mediabox[data-kind=block]{border:0}
.sbe-mediabox[data-kind=block] .nw,.sbe-mediabox[data-kind=block] .ne{display:none}
.sbe-mediabox[data-kind=block][data-align=left] .sw,.sbe-mediabox[data-kind=block][data-align=right] .se{display:none}
.sbe-mediabox .n{left:50%;top:-7px;width:clamp(8px,calc(100% - 26px),30px);height:10px;translate:-50% 0;cursor:ns-resize}
.sbe-mediabox:not([data-kind=box]):not([data-kind=el][data-crop=yes]) .n{display:none}
.sbe-mediabox[data-kind=box]{border:0}
.sbe-mediabox[data-kind=group]{border:0}
.sbe-mediabox[data-kind=group] :is(.n,.s,.e,.w){display:none}
.sbe-mediabox[data-kind=block][data-align=left] .w,.sbe-mediabox[data-kind=block][data-align=right] .e{display:none}
.sbe-mediabox[data-crop=no]:not([data-kind=box]) .s{display:none}
.sbe-mediabox .s{left:50%;bottom:-7px;width:clamp(8px,calc(100% - 26px),30px);height:10px;translate:-50% 0;cursor:ns-resize}
.sbfx{display:flex;flex-direction:column;gap:8px}
.sbfx>b{font-size:11px;font-weight:500;color:var(--mute);margin-top:4px}
.sbfx>b:first-child{margin-top:0}
.sbfx .sbe-line{gap:8px}
.sbfx .sbe-line input[type=range]{flex:1;width:auto}
.sbfx-val{flex:none;width:44px;text-align:right;color:var(--mute);font-size:12px}
.sbfx-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sbfx-seg{display:flex;gap:2px;padding:2px;background:var(--chip);border-radius:8px;flex-wrap:wrap}
.sbfx-seg button{padding:5px 9px;border:0;border-radius:6px;background:transparent;color:var(--mute);font-size:12px}
.sbfx-seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.sbfx-btn{padding:6px 10px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px}
.sbe-spacing{display:flex;flex-direction:column;gap:6px}
.sbe-screen{position:relative;min-width:0}
.sbe .sbe-screen-btn{display:flex;align-items:center;gap:6px;max-width:100%;padding:4px 8px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px;font-weight:500}
.sbe .sbe-screen-btn:hover,.sbe .sbe-screen-btn.on{background:var(--chip)}
.sbe-screen-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:60;width:280px;max-height:70vh;overflow:auto;display:flex;flex-direction:column;gap:2px;padding:8px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.14);white-space:normal}
.sbe-screen-pop>b{margin:6px 8px 2px;font-size:11px;font-weight:600;color:var(--mute);text-transform:uppercase;letter-spacing:.04em}
.sbe-screen-pop>b:first-child{margin-top:0}
.sbe .sbe-screen-pop>button{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 8px;border:0;border-radius:8px;background:transparent;color:var(--ink);font-size:13px;text-align:left}
.sbe .sbe-screen-pop>button:hover{background:var(--chip)}
.sbe .sbe-screen-pop>button.on{background:#eef0ff;color:#4338ca;font-weight:600}
.sbe-screen-pop>button em{flex:none;font-style:normal;font-size:12px;color:var(--mute)}
.sbe-screen-pop>button small{display:block;font-size:11px;font-weight:400;color:var(--soft)}
.sbe-screen-custom{display:flex;align-items:center;gap:6px;padding:4px 8px}
.sbe-screen-custom input{width:96px;height:30px;padding:0 8px;border:1px solid var(--field);border-radius:8px;font-size:13px}
.sbe-screen-custom.on input{border-color:#6366f1}
.sbe-screen-custom>span{font-size:12px;color:var(--mute)}
.sbe .sbe-screen-custom button{margin-left:auto;padding:6px 12px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px;font-weight:500}
.sbe-screen-pop .sbe-tip{margin:6px 8px 0}
.sbe-spacing>span{font-size:12px;font-weight:500;color:var(--ink)}
.sbe-spacing input[type=range]{flex:1;width:auto;min-width:0}
.sbe-spacing .sbe-num{flex:none;width:58px!important}
.sbp{display:flex;flex-direction:column;gap:10px;width:208px}
.sbp-box{position:relative;height:140px;border-radius:10px;cursor:crosshair;touch-action:none;background-image:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent)}
.sbp-hue{position:relative;height:14px;border-radius:999px;cursor:pointer;touch-action:none;background:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
.sbp-dot{position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.35),0 2px 6px rgba(0,0,0,.35);pointer-events:none}
.sbp-hue .sbp-dot{top:50%}
.sbp-row{display:flex;align-items:center;gap:8px}
.sbp-hex{flex:1;min-width:0;display:flex;align-items:center;gap:8px;height:34px;padding:0 8px;border:1px solid var(--field);border-radius:8px;background:#fff}
.sbp-hex i{flex:none;width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.sbe .sbp-hex input{flex:1;min-width:0;width:auto;height:30px;padding:0;border:0;border-radius:0;background:transparent;font-family:ui-monospace,monospace;text-transform:uppercase}
.sbp-eye{flex:none;display:flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink)}
.sbp-wrap{display:inline-flex}
.sbp-tabbed{gap:10px}
.sbp-tabs{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid var(--line)}
.sbe .sbp-tabs button{padding:6px 4px 8px;border:0;border-bottom:3px solid transparent;margin-bottom:-1px;background:transparent;color:var(--mute);font-size:12.5px;font-weight:600}
.sbe .sbp-tabs button.on{color:var(--ink);border-bottom-color:var(--violet)}
.sbp-grad-preview{height:26px;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.sbp-grad-preview i{display:block;height:100%;border-radius:inherit}
.sbp-pop-grad{max-height:calc(100vh - 16px);overflow-y:auto;overscroll-behavior:contain}
.sbp-pop-grad .sbp{width:236px}
.sbp-pop-grad .sbp-box{height:112px}
.sbp-grad{display:flex;flex-direction:column;gap:9px}
.sbp-grad .sbp-angle span{flex:none;width:64px}
.sbp-checker{background-color:#fff;background-image:linear-gradient(45deg,#d9d9d9 25%,transparent 25%,transparent 75%,#d9d9d9 75%),linear-gradient(45deg,#d9d9d9 25%,transparent 25%,transparent 75%,#d9d9d9 75%);background-size:10px 10px;background-position:0 0,5px 5px}
.sbp-presets{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.sbe .sbp-presets button{height:22px;padding:0;border:0;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);cursor:pointer}
.sbe .sbp-presets button:hover{transform:scale(1.08)}
.sbp-seg{display:flex;gap:2px;padding:2px;background:var(--chip);border-radius:8px}
.sbe .sbp-seg button{flex:1;padding:5px 6px;border:0;border-radius:6px;background:transparent;color:var(--mute);font-size:12px}
.sbe .sbp-seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.sbp-gbar{position:relative;height:22px;margin:4px 8px;border-radius:6px;cursor:copy;touch-action:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.sbp-gbar>i{position:absolute;inset:0;border-radius:inherit;pointer-events:none}
.sbe .sbp-gstop{position:absolute;top:50%;width:16px;height:30px;margin:-15px 0 0 -8px;padding:2px;border:0;border-radius:6px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.3),0 2px 5px rgba(0,0,0,.3);cursor:grab;touch-action:none}
.sbe .sbp-gstop.on{box-shadow:0 0 0 2px var(--violet),0 2px 6px rgba(0,0,0,.35);z-index:1}
.sbp-gstop i{display:block;width:100%;height:100%;border-radius:4px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15);pointer-events:none}
.sbp-grad-row{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mute)}
.sbp-grad-row span{flex:1}
.sbe .sbp-mini{padding:4px 8px;border:1px solid var(--field);border-radius:7px;background:#fff;color:var(--ink);font-size:11.5px}
.sbe .sbp-mini:disabled{opacity:.45}
.sbp-dirs{display:grid;grid-template-columns:repeat(9,1fr);gap:3px}
.sbe .sbp-dirs button{height:24px;padding:0;border:1px solid var(--field);border-radius:6px;background:#fff;color:var(--ink);font-size:13px;line-height:1}
.sbe .sbp-dirs button.on{border-color:var(--violet);background:var(--violet);color:#fff}
.sbp-center{display:flex;align-items:center;gap:10px;font-size:12px}
.sbp-center>div{display:grid;grid-template-columns:repeat(3,18px);gap:3px}
.sbe .sbp-center button{width:18px;height:18px;padding:0;border:1px solid var(--field);border-radius:4px;background:#fff}
.sbe .sbp-center button.on{background:var(--violet);border-color:var(--violet)}
.sbp-code{display:flex;flex-direction:column;gap:4px;font-size:11px;color:var(--mute)}
.sbe .sbp-code input{height:28px;padding:0 6px;font-family:ui-monospace,monospace;font-size:10.5px}
.sbp-angle{display:flex;align-items:center;gap:8px;font-size:12px}
.sbp-angle input{flex:1;accent-color:var(--violet)}
.sbp-angle b{width:34px;text-align:right;font-variant-numeric:tabular-nums}
.sbp-pop{position:fixed;z-index:80;padding:12px;background:#fff;border:1px solid var(--field);border-radius:14px;box-shadow:0 16px 40px rgba(30,28,24,.24)}
.sbp-add{flex:none;display:flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:50%;color:#fff;background:conic-gradient(#f43f5e,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#a855f7,#f43f5e);box-shadow:0 0 0 2px #fff inset}
.sbp-add svg{color:#111;background:#fff;border-radius:50%;padding:1px}
.sbp-square{flex:none;width:28px;height:28px;padding:0;border:0;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.sbq-bar{position:fixed;z-index:50;left:-9999px;top:0;display:flex;align-items:center;flex-wrap:wrap;gap:6px;max-width:calc(100vw - 24px);padding:6px 8px;background:#fff;border:1px solid var(--field);border-radius:12px;box-shadow:0 8px 24px rgba(30,28,24,.16);font-size:12px}
.sbq-menu{position:relative}
.sbq-bar>*{flex-shrink:0}
.sbq-bar:not([data-open]){flex-wrap:nowrap}
.sbq-bar>[data-over]{display:none!important}
.sbq-bar[data-measure]{width:max-content!important;max-width:none!important;flex-wrap:nowrap!important}
.sbq-bar .sbq-more{display:none}
.sbq-bar[data-overflow] .sbq-more{display:flex}
.sbq-bar .sbq-more[aria-expanded=true]{background:var(--chip)}
.sbq-btn{display:flex;align-items:center;gap:6px;height:30px;padding:0 9px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px;white-space:nowrap}
.sbq-btn.on{background:var(--chip)}
.sbq-paste-style{border-color:var(--violet);background:var(--violet-bg);color:var(--violet)}
.sbe-iconswap{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 16px;border-bottom:1px solid var(--line2)}
.sbe-iconswap .main{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;height:32px;padding:0 9px;border:1px solid var(--violet);border-radius:8px;background:var(--violet-bg);color:var(--violet);font-size:12px;cursor:pointer}
.sbe-iconswap .sbe-hint{flex:1 0 100%;margin:0}
.sbe-styleclip{display:flex;flex-wrap:wrap;gap:4px;padding:10px 16px;border-bottom:1px solid var(--line2)}
.sbe-styleclip button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 9px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px;cursor:pointer}
.sbe-styleclip button.on{border-color:var(--violet);background:var(--violet-bg);color:var(--violet)}
.sbe-styleclip button span{max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.75;font-size:11px}
.sbq-paste-from{max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.75;font-size:11px}
.sbq-close{display:flex;align-items:center;justify-content:center;width:30px;height:30px;margin-left:2px;border:0;border-radius:8px;background:transparent;color:var(--mute);cursor:pointer}
.sbq-close:hover{background:var(--chip);color:var(--ink)}
.sbq-dot{flex:none;width:14px;height:14px;border-radius:4px;border:1px solid rgba(0,0,0,.2);background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/8px 8px}
.sbq-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:31;width:240px;display:flex;flex-direction:column;gap:8px;padding:10px;background:#fff;border:1px solid var(--field);border-radius:12px;box-shadow:0 12px 32px rgba(30,28,24,.2)}
.sbq-bar[data-pop=up] .sbq-pop{top:auto;bottom:calc(100% + 6px)}
.sbq-fx{width:280px;max-height:70vh;overflow:auto;gap:12px}
.sbq-media{width:270px}
.sbq-colors b{font-size:11px;font-weight:500;color:var(--mute)}
.sbq-sw{display:flex;flex-wrap:wrap;gap:6px}
.sbq-sw>button{width:22px;height:22px;padding:0;border:1px solid rgba(0,0,0,.18);border-radius:6px}
.sbq-sw>.none{background:linear-gradient(135deg,#fff 45%,#f43f5e 45% 55%,#fff 55%)}
.sbq-custom{display:flex;align-items:center;gap:6px}
.sbq-custom input[type=color]{flex:none;width:34px;height:30px;padding:0;border:1px solid var(--field);border-radius:8px;background:#fff}
.sbe .sbq-custom input[type=text]{flex:1;min-width:0;height:30px}
.sbq-use{flex:none;height:30px;padding:0 10px;border:0;border-radius:8px;background:var(--ink);color:#fff}
.sbq-use:disabled{opacity:.4}
.sbe .sbq-font{justify-content:space-between;width:136px}
.sbq-font>span,.sbf-open>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe .sbf-open{display:flex;align-items:center;justify-content:space-between;gap:6px;flex:1;min-width:0;max-width:170px;height:32px;padding:0 10px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:13px;cursor:pointer}
.sbe .sbf-open:hover{border-color:var(--violet)}
/* Painel "Fonte" (à esquerda, no lugar da aba): busca e estilos parados em cima, só a lista rola. */
.sbf{display:flex;flex-direction:column;flex:1;min-height:0}
.sbf-head{display:flex;align-items:center;justify-content:space-between;padding:12px 12px 8px 16px}
.sbf-head h3{margin:0;font-size:15px;font-weight:500;line-height:1.3}
.sbf-head button,.sbf-clear{display:inline-flex;padding:5px;border:0;border-radius:7px;background:transparent;color:var(--mute);cursor:pointer}
.sbf-head button:hover,.sbf-clear:hover{background:var(--chip);color:var(--ink)}
.sbf-tabs{display:flex;flex:none;margin:0 16px;border-bottom:1px solid var(--line2)}
.sbf-tabs button{flex:1;padding:8px 4px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--mute);font-size:12.5px;cursor:pointer}
.sbf-tabs button.on{border-bottom-color:var(--violet);color:var(--ink);font-weight:600}
.sbf-hint{margin:10px 16px 0;padding:8px 10px;border-radius:8px;background:var(--violet-bg);color:var(--ink);font-size:12px}
.sbf-top{display:flex;flex:none;flex-direction:column;gap:10px;padding:12px 16px 10px;border-bottom:1px solid var(--line2)}
.sbf-chips{display:flex;gap:6px;margin:0 -16px;padding:0 16px 2px;overflow-x:auto;scrollbar-width:none}
.sbf-chips::-webkit-scrollbar{display:none}
.sbf-chips button{flex:none;height:32px;padding:0 12px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:14px;white-space:nowrap;cursor:pointer}
.sbf-chips button:hover{border-color:var(--violet)}
.sbf-chips button.on{border-color:var(--violet);background:var(--violet-bg);color:var(--violet)}
.sbf-list{flex:1;min-height:0;padding:6px 8px 18px;overflow-y:auto;overscroll-behavior:contain}
.sbf-sec{padding-bottom:8px}
.sbf-sec h4{display:flex;align-items:center;gap:7px;margin:0;padding:10px 8px 6px;color:var(--mute);font-size:12px;font-weight:500}
.sbf-row{display:flex;align-items:center;border-radius:8px}
.sbf-row:hover,.sbf-weight:hover{background:var(--chip)}
.sbf-row.on,.sbf-weight.on{background:var(--violet-bg);color:var(--violet)}
.sbf-more{display:flex;flex:none;align-items:center;justify-content:center;width:24px;height:36px;padding:0;border:0;background:transparent;color:var(--mute)}
button.sbf-more{cursor:pointer}
.sbf-more svg{transition:transform .15s}
.sbf-more[aria-expanded=true] svg{transform:rotate(90deg)}
.sbf-pick{display:flex;flex:1;align-items:center;gap:8px;min-width:0;height:36px;padding:0 10px 0 2px;border:0;border-radius:8px;background:transparent;color:inherit;font-size:16px;text-align:left;cursor:pointer}
.sbf-pick>span{min-width:0;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbf-pick>i{flex:none;margin-left:auto;color:var(--soft);font-size:14px;font-style:normal}
.sbf-pick>svg{flex:none}
.sbf-weight{width:calc(100% - 24px);height:32px;margin-left:24px;padding-left:10px;font-size:14px}
.sbf-reset{display:flex;align-items:center;gap:6px;margin:4px 8px 0;padding:4px 0;border:0;background:transparent;color:var(--violet);font-size:12px;cursor:pointer}
.sbf-foot{flex:none;padding:10px 16px;border-top:1px solid var(--line2)}
.sbf-foot .sbe-btn{width:100%;justify-content:center;cursor:pointer}
.sbf-style{display:flex;flex-direction:column;gap:2px;width:calc(100% - 16px);margin:0 8px 8px;padding:11px 14px;border:1px solid var(--field);border-radius:10px;background:#fff;color:var(--ink);line-height:1.35;text-align:left;overflow:hidden;cursor:pointer}
.sbf-style:hover{border-color:var(--violet)}
.sbf-style small{color:var(--mute);font-size:12.5px}
.sbf-style.fx-neon,.sbf-style.fx-glow,.sbf-style.fx-3d{background:#14131a}
.sbf-style.fx-marker>span{align-self:flex-start;padding:1px 7px}
.sbe-postsonly-head{display:flex;gap:10px;align-items:flex-start;margin:0 0 4px;padding:10px 12px;border-radius:12px;background:var(--violet-bg);color:var(--ink);font-size:12px;line-height:1.4}
.sbe-postsonly-head b{display:block;font-size:14px;margin-bottom:2px}
.sbe-postsonly-note{padding:20px 16px;color:var(--mute);font-size:13px;line-height:1.5}
.sbe-postsonly-note b{display:block;color:var(--ink);font-size:14px;margin-bottom:6px}
.sbq-align{display:flex;gap:2px;margin:0;padding:2px;border:0;border-radius:8px;background:#fff;min-width:0}
.sbq-align .sbq-tog{display:grid;place-items:center;width:30px;height:28px;border:0;border-radius:6px;background:none;color:#444746}
.sbq-align .sbq-tog:hover{background:#f1f3f4}
.sbq-align .sbq-tog.on{background:#d3e3fd;color:#041e49}
.sbq-size{display:flex;align-items:center;border:1px solid var(--field);border-radius:8px;overflow:hidden}
.sbq-size button{width:24px;height:28px;border:0;background:#fff;color:var(--ink);font-size:14px}
.sbe .sbq-size input[type=number]{width:46px;height:28px;padding:0;border:0;border-radius:0;text-align:center}
.sbq-tog{width:30px;height:30px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink)}
.sbq-tog.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.sbq-layers{width:250px}
.sbq-layers b{font-size:11px;font-weight:500;color:var(--mute)}
.sbq-ops{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.sbq-ops button{padding:7px 6px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px}
.sbq-ops button:hover{background:var(--chip)}
.sbq-ops button:disabled,.sbq-ops button:disabled:hover{background:#fafafa;color:var(--mute);opacity:.6;cursor:not-allowed}
.sbq-layers .sbe-tip ol{margin:6px 0 0;padding-left:18px;white-space:normal}
.sbq-stack-list{display:flex;flex-direction:column;gap:2px;max-height:200px;overflow:auto}
.sbq-stack-list button{padding:6px 8px;border:0;border-radius:6px;background:transparent;color:var(--ink);font-size:12px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbq-stack-list button:hover{background:var(--chip)}
.sbq-stack-list button.on{background:var(--violet-bg);color:var(--violet)}
.sbe-layer .lay{margin-left:auto;display:flex;gap:2px;flex:none}
.sbe-layer .lay button{display:flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--mute)}
.sbe-layer .lay button:hover{background:#fff;color:var(--ink)}
.sbq-note{padding:0 6px;color:var(--mute)}
.sbe-media{display:flex;flex-direction:column;gap:10px;padding:12px;overflow:auto;flex:1;min-height:0;border:2px dashed transparent;border-radius:12px}
.sbe-media.over{border-color:var(--violet);background:var(--violet-bg)}
.sbe .sbe-media-up{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px 10px;border:1.5px dashed #1d1c1a40;border-radius:10px;background:#fff;color:var(--ink);font-size:13px;font-weight:500;cursor:pointer;transition:background .15s,border-color .15s}
.sbe .sbe-media-up:hover{background:var(--chip);border-color:#1d1c1a80}
.sbe-media-note{margin:0;color:var(--mute);font-size:12px;line-height:1.45}
.sbe-media-filter button{padding:5px 4px;font-size:12px}
.sbe-media-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.sbe-media-item{position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:var(--chip);cursor:grab}
.sbe-media-item:active{cursor:grabbing}
.sbe-media-pick{display:block;width:100%;height:100%;padding:0;border:0;background:none;cursor:inherit}
.sbe-media-pick img,.sbe-media-pick video{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
.sbe-media-pick:focus-visible{outline:2px solid var(--violet);outline-offset:-2px}
.sbe-media-badge{position:absolute;left:6px;bottom:6px;padding:2px 6px;border-radius:999px;background:#000a;color:#fff;font:500 10px/1.4 inherit;font-style:normal}
.sbe .sbe-media-del{position:absolute;top:5px;right:5px;display:none;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:50%;background:#fff;color:var(--ink);box-shadow:0 1px 3px #0003}
.sbe-media-item:hover .sbe-media-del,.sbe-media-del:focus-visible{display:flex}
.sbe-stock-by{position:absolute;inset:auto 0 0;padding:14px 8px 6px;background:linear-gradient(transparent,#000a);color:#fff;font-size:10.5px;line-height:1.3;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe-stock-by:hover{text-decoration:underline}
.sbe .sbe-stock-go{display:flex;padding:0;border:0;background:none;color:inherit}
.sbe .sbe-stock-more{padding:8px 10px;border:1px solid var(--field);border-radius:8px;background:#fff;font-size:12.5px;font-weight:500}
.sbe .sbe-stock-more:hover{background:var(--chip)}
.sbe-stock-src{display:inline-flex;align-items:center;gap:4px;align-self:center;color:var(--mute);font-size:11.5px}
.sbe-media-item.sending{display:flex;flex-direction:column;justify-content:center;gap:4px;padding:8px;cursor:default;font-size:11px;color:var(--mute)}
.sbe-media-item.sending b{font-weight:500;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbq-arrange{width:270px}
.sbe-other-items{display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin:14px 0 8px;padding-top:12px;border-top:1px dashed var(--line)}
.sbe-other-items>span{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--mute)}
.sbe-other-items .sbe-tip{align-self:stretch}
.sbq-link{width:300px}
.sbq-link b{font-size:11px;font-weight:500;color:var(--mute)}
.sbq-link input{width:100%}
.sbq-link .sbq-ops{grid-template-columns:1fr}
.sbe-itemlink{display:flex;flex-direction:column;gap:8px}
.sbe-itemlink>b{font-size:11px;font-weight:500;color:var(--mute)}
.sbe-itemlink input{width:100%}
.sbe-itemlink .sbq-ops{grid-template-columns:1fr}
.sbq-arrange b{font-size:11px;font-weight:500;color:var(--mute)}
.sbq-arrange .sbq-ops{grid-template-columns:1fr}
.sbq-arrange .sbq-ops:empty{display:none}
.sbq-arrange .sbq-ops button{display:flex;align-items:center;gap:6px;text-align:left}
.sbq-arrange kbd,.sbq-hint kbd{margin-left:auto;padding:1px 5px;border:1px solid var(--field);border-radius:4px;background:var(--chip);color:var(--mute);font:500 10px/1.4 inherit}
.sbq-hint kbd{margin:0}
.sbq-scope{display:flex;padding:2px;border-radius:8px;background:var(--chip)}
.sbq-scope button{flex:1;padding:5px 4px;border:0;border-radius:6px;background:transparent;color:var(--mute);font-size:11px}
.sbq-scope button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px #0000001a}
.sbq-aligns{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.sbq-aligns button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 2px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:11px}
.sbq-aligns button:hover{background:var(--chip)}
.sbq-hint{margin:0;color:var(--mute);font-size:11px;line-height:1.45}
.sbq-stack{display:flex;flex-direction:column;gap:8px}
.sbq-file{display:flex;align-items:center;gap:6px;min-width:0}
.sbq-file span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbq-staged{padding:8px;background:var(--violet-bg);border-radius:10px}
.sbq-staged p{margin:0 0 6px;line-height:1.4}
/* Guia de alinhamento ao arrastar: linha fininha azul (a classe sbe-guide é só dela). */
.sbe-guide{display:none;position:fixed;z-index:6;pointer-events:none;background:#2f7bff}
.sbe-guide.v{width:1px}
.sbe-guide.h{height:1px}
/* Divisa entre seções ao arrastar a seção: linha enquanto espera; parado, o espaço abre e vira a caixa tracejada. */
.sbe-slot{display:none;position:fixed;z-index:6;pointer-events:none;border-radius:3px;background:#2f7bff;transition:top .24s cubic-bezier(.2,.8,.2,1),height .24s cubic-bezier(.2,.8,.2,1)}
.sbe-slot.on{border:2px dashed #2f7bff;border-radius:12px;background:rgba(47,123,255,.08)}
.sbe-bounds{display:none;pointer-events:none}
.sbe-bounds i{position:fixed;z-index:6;width:0;border-left:1px dashed #ff3d8b99;pointer-events:none}
.sbe,.sbe :not(.sbe-frame *){scrollbar-width:thin;scrollbar-color:#1d1c1a26 transparent}
.sbe :not(.sbe-frame *)::-webkit-scrollbar{width:8px;height:8px}
.sbe :not(.sbe-frame *)::-webkit-scrollbar-track{background:transparent}
.sbe :not(.sbe-frame *)::-webkit-scrollbar-thumb{background:#1d1c1a26;border:2px solid transparent;border-radius:8px;background-clip:padding-box}
.sbe :not(.sbe-frame *)::-webkit-scrollbar-thumb:hover{background-color:#1d1c1a4d}
.sbe :not(.sbe-frame *)::-webkit-scrollbar-button{display:none;width:0;height:0}
.sbe :not(.sbe-frame *)::-webkit-scrollbar-corner{background:transparent}
.sbe .sbe-edge{position:absolute;top:50%;z-index:5;display:flex;align-items:center;justify-content:center;width:16px;height:48px;margin-top:-24px;padding:0;border:1px solid var(--line);background:var(--panel);color:var(--mute);opacity:.8;box-shadow:0 1px 4px #0000000f;transition:opacity .15s,color .15s,width .15s}
.sbe .sbe-edge:hover{opacity:1;color:var(--ink);width:20px}
.sbe .sbe-edge.left{left:0;border-left:0;border-radius:0 10px 10px 0}
.sbe .sbe-edge.right{right:0;border-right:0;border-radius:10px 0 0 10px}
.sbe-hoverbox{display:none;position:fixed;z-index:5;pointer-events:none;box-sizing:border-box;border:2px solid #8b7ff0;background:rgba(139,127,240,.08)}
.sbe-hoverbox span{position:absolute;left:-2px;top:-20px;background:#8b7ff0;color:#fff;font-size:11px;line-height:18px;padding:0 6px;border-radius:4px 4px 0 0;white-space:nowrap}
.sbe-plus{display:none}
.sbe-plus .row{position:fixed;z-index:6;display:none;height:0;align-items:center;justify-content:center;pointer-events:none}
.sbe-plus .row::before{content:"";position:absolute;left:0;right:0;top:-1px;height:2px;background:var(--violet);opacity:0;transition:opacity .15s}
.sbe-plus .row:has(button:hover)::before,.sbe-plus .row:has(button:focus-visible)::before{opacity:1}
.sbe .sbe-plus button{position:relative;display:flex;align-items:center;justify-content:center;gap:5px;flex:none;min-width:28px;height:28px;padding:0 6px;border:0;border-radius:999px;background:var(--violet);color:#fff;font-size:12px;font-weight:600;line-height:1;cursor:pointer;pointer-events:auto;box-shadow:0 0 0 2px #fff,0 4px 14px rgba(30,28,24,.28);transition:transform .15s}
.sbe .sbe-plus button:hover{transform:scale(1.1)}
.sbe .sbe-plus .end button{padding:0 12px 0 8px}
.sbe-plus .aside button{margin-left:var(--plus-x,120px)}
.sbe-plus .aside.end button{margin-left:calc(var(--plus-x,120px) + 80px)}
.sbe-canvas [data-sec-empty]{position:relative;outline:1.5px dashed #8b7ff0;outline-offset:-6px;border-radius:12px}
.sbe-canvas [data-sec-empty]::after{content:"+";position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:#fff;color:#6a5ad8;box-shadow:0 0 0 1.5px #8b7ff0,0 4px 14px rgba(30,28,24,.18);font:400 28px/42px system-ui,-apple-system,sans-serif;text-align:center;cursor:pointer}
.sbe-canvas .sb-has-free>[data-sec-empty]::after{display:none}
.sbe-seat{position:absolute;z-index:52;display:flex;flex-direction:column;gap:10px;box-sizing:border-box;width:448px;max-width:calc(100% - 28px);padding:12px;background:#fff;border:1px solid var(--field);border-radius:14px;box-shadow:0 14px 40px rgba(30,28,24,.22);color:var(--ink);animation:sbe-seat-in .2s ease-out}
@keyframes sbe-seat-in{from{opacity:0;transform:translateY(8px)}}
@media (prefers-reduced-motion:reduce){.sbe-seat{animation:none}}
.sbe-seat header{display:flex;flex-wrap:wrap;align-items:center;gap:6px;color:var(--violet)}
.sbe-seat h4{margin:0;font-size:13px;font-weight:600;color:var(--ink)}
.sbe-seat .sbe-tip[open]{order:3;flex-basis:100%}
.sbe-seat .x{display:inline-flex;padding:5px;border:0;border-radius:7px;background:transparent;color:var(--mute);cursor:pointer}
.sbe-seat .sbe-tip{margin-right:auto}
.sbe-seat.folded{width:auto;padding:8px 10px 8px 12px}
.sbe-seat.folded .sbe-tip{display:none}
.sbe-seat.folded h4{margin-right:6px}
.sbe-seat .x:hover{background:var(--chip);color:var(--ink)}
.sbe-seat .devices{display:flex;justify-content:space-between;gap:14px}
.sbe-seat .device{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:58%}
.sbe-seat .view{position:relative;overflow:hidden;border:1px solid var(--line);border-radius:10px;background:#f3f1ec;box-sizing:content-box}
.sbe-seat .frame{position:absolute;top:0;left:0;transform-origin:0 0;container:sbf/inline-size;pointer-events:none}
.sbe-seat .picks{display:flex;align-items:center;gap:2px}
.sbe-seat .picks span{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;line-height:1.3}
.sbe-seat .picks b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:500}
.sbe-seat .picks small{font-size:11px;color:var(--mute)}
.sbe-seat .picks button{flex:none;display:inline-flex;padding:6px;border:0;border-radius:7px;background:transparent;color:var(--soft);cursor:pointer}
.sbe-seat .picks button:hover:not(:disabled){background:var(--chip);color:var(--ink)}
.sbe-seat button:disabled{opacity:.45;cursor:default}
.sbe-seat .adjust,.sbe-seat .use{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:9px;font:inherit;font-size:12.5px;cursor:pointer}
.sbe-seat .adjust{padding:6px 8px;border:1px solid var(--line);background:transparent;color:var(--ink)}
.sbe-seat .adjust:hover:not(:disabled){background:var(--chip)}
.sbe-seat .use{padding:9px 12px;border:0;background:var(--violet);color:#fff;font-weight:500}
.sbe-seat .use:hover:not(:disabled){filter:brightness(1.06)}
.sbe-phone .sbe-seat{display:none}
.sbe-secmenu{position:fixed;z-index:70;width:276px;padding:12px;background:#fff;border:1px solid var(--field);border-radius:14px;box-shadow:0 14px 40px rgba(30,28,24,.22);color:var(--ink)}
.sbe-secmenu .sbe-h{margin:0 0 8px}
.sbe-secmenu .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.sbe .sbe-secmenu .grid button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 6px 6px;border:1px solid var(--field);border-radius:10px;background:#fff;color:var(--mute);font-size:11px;cursor:pointer}
.sbe .sbe-secmenu .grid button:hover,.sbe .sbe-secmenu .grid button:focus-visible{border-color:var(--violet);background:var(--violet-bg);color:var(--ink)}
.sbe-secmenu .cols{display:flex;gap:3px;width:100%;height:30px}
.sbe-secmenu .cols i{border-radius:4px;background:#d9d4fb}
.sbe .sbe-secmenu .browse{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin-top:8px;padding:9px 10px;border:0;border-radius:10px;background:var(--chip);color:var(--ink);font-size:12.5px;font-weight:600;cursor:pointer}
.sbe .sbe-secmenu .browse:hover{background:var(--violet-bg);color:var(--violet)}
.sbe-dropline{display:none;position:fixed;z-index:6;height:0;border-top:3px solid var(--violet);margin-top:-1.5px;pointer-events:none;box-shadow:0 0 0 1px #fff}
.sbe-dropline span{position:absolute;left:0;top:-23px;background:var(--violet);color:#fff;font-size:11px;line-height:18px;padding:0 6px;border-radius:4px;white-space:nowrap}
.sbe-canvas .sb-block[data-selected]{outline:2px solid var(--violet);outline-offset:-2px}
/* Botão flutuante: o bloco é uma faixa sem altura presa embaixo; o contorno vai no botão. */
.sbe-canvas .sb-block[data-block-type=kitWhatsapp][data-selected]{outline:0}
.sbe-canvas .sb-block[data-block-type=kitWhatsapp][data-selected] .sb-wa{outline:2px solid var(--violet);outline-offset:3px}

.sbe-tabs2{display:flex;gap:4px;flex-wrap:wrap}
.sbe-tabs2 button{border:1px solid var(--field);background:#fff;border-radius:999px;padding:4px 10px;font-size:12px;color:var(--mute)}
.sbe-layerops{display:grid;grid-template-columns:1fr 1fr;gap:4px}
.sbe .sbe-layerops button{height:30px;padding:0 6px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe .sbe-layerops button:hover{border-color:#b9b4a8;background:var(--chip)}
.sbe-tabs2 button.on{background:var(--ink);border-color:var(--ink);color:#fff}

.sbe-pad{padding:12px;display:flex;flex-direction:column;gap:10px}
.sbe-menu-place{display:flex;flex-direction:column;gap:10px}
.sbe-subitems{display:flex;flex-direction:column;gap:8px;margin-left:6px;padding-left:12px;border-left:2px solid var(--line)}
.sbe-subitems-h{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;opacity:.6}
.sbe-subbox{padding:8px;background:#fafafa}
.sbe-frame [data-sb-lottie]{position:relative}
.sbe-frame [data-sb-lottie]>svg{pointer-events:none}
.sbe-frame .sb-lottie[data-sb-lottie]:not([data-lot-still])::before{content:"Animação Lottie";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;min-height:80px;border:2px dashed currentColor;border-radius:12px;opacity:.45;font:600 13px/1.2 system-ui,-apple-system,sans-serif}
.sbe-menu-box{position:relative}
.sbe-menu-grip{position:absolute;top:7px;left:4px;z-index:2;display:grid;place-items:center;width:24px;height:24px;border-radius:6px;color:var(--soft);cursor:grab;touch-action:none;user-select:none}
.sbe-menu-grip:hover{background:var(--chip);color:var(--ink)}
.sbe-menu-box[data-drag-self]{opacity:.45}
.sbe-menu-box[data-drop=before]::before,.sbe-menu-box[data-drop=after]::after{content:"";position:absolute;left:-2px;right:-2px;z-index:3;height:3px;border-radius:2px;background:var(--violet);pointer-events:none}
.sbe-menu-box[data-drop=before]::before{top:-6px}
.sbe-menu-box[data-drop=after]::after{bottom:-6px}
.sbe-menu-box[data-drop=inside]{outline:2px dashed var(--violet);outline-offset:2px;background:var(--violet-bg)}
.sbe-menu-ghost{position:fixed;z-index:100;display:flex;flex-direction:column;gap:2px;max-width:240px;padding:6px 10px;border-radius:8px;background:var(--ink);color:#fff;font:500 12px/16px system-ui,-apple-system,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none}
.sbe-menu-ghost b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe-menu-ghost span{opacity:.8}
.sbe-subitems .sbe-list-row{flex-wrap:wrap}
/* Item do menu recolhido: o cabeçalho (texto e "N subitens") abre e fecha; o puxador fica no canto de cima à direita. */
.sbe-menu-item .sbe-menu-body{display:flex;flex-direction:column;gap:8px}
.sbe-sec-head.sbe-menu-head{min-height:18px;padding-left:22px;cursor:pointer}
.sbe-menu-label{display:flex;align-items:baseline;gap:6px;min-width:0;font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-menu-label small{font-size:11px;font-weight:400;color:var(--mute)}
.sbe-menu-place+.sbe-menu-place{margin-top:6px;padding-top:12px;border-top:1px solid var(--line)}
.sbe-h{font-size:11px;font-weight:500;color:var(--mute);letter-spacing:.06em;text-transform:uppercase;margin:0}
.sbe-hint{color:var(--mute);font-size:12px;margin:0;line-height:1.5}
.sbe-sec{padding:14px 16px;border-bottom:1px solid var(--line2);display:flex;flex-direction:column;gap:12px}
.sbe-sec:last-child{border-bottom:0}
.sbe-sec.closed{padding-block:12px;gap:0}
.sbe-sec.open>.sbe-sec-head>svg{transform:rotate(180deg)}
.sbe .sbe-sectitle{margin:0;font-size:13.5px;font-weight:500;line-height:1.4}
.sbe .sbe-aligns{display:flex;gap:5px}
.sbe .sbe-aligns button{flex:1;display:flex;align-items:center;justify-content:center;height:36px;padding:0;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink)}
.sbe .sbe-aligns button:hover{border-color:#b9b4a8}
.sbe-props{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 8px;align-items:start}
.sbe-props>*{min-width:0}
.sbe-prop{display:flex;flex-direction:column;gap:6px}
.sbe-propbox{display:flex;align-items:center;gap:6px;height:36px;padding:0 4px 0 9px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--mute);font-size:12px;cursor:text}
.sbe-propbox:focus-within{border-color:#b9b4a8}
.sbe-propbox>svg,.sbe-propbox>span{flex:none}
.sbe .sbe-propbox>input{flex:1;width:0;min-width:0;height:34px;padding:0;border:0;border-radius:0;background:transparent;color:var(--ink);font-size:13px}
.sbe-propbox>span:last-child{padding-right:5px}
.sbe .sbe-propbox>button{flex:none;display:flex;align-items:center;justify-content:center;width:22px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--mute)}
.sbe .sbe-propbox>button:hover{background:var(--chip);color:var(--ink)}
.sbe .sbe-prop>input[type=range]{width:100%;height:14px;margin:0}
.sbe .sbe-props select{height:36px}
.sbe-props .sbe-seg.mini{height:36px}
.sbe-props .sbe-seg.mini button{height:32px;min-width:0;padding:0}
.sbe-sec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:0;border:0;background:transparent;color:var(--ink);text-align:left}
.sbe-sec-head .sbe-h{margin:0}
.sbe-sec-head svg{color:var(--soft);flex:none}
.sbe-sec-head:hover svg{color:var(--ink)}
.sbe-sec-body{display:flex;flex-direction:column;gap:12px}
.sbe-line{display:flex;align-items:center;gap:8px}
.sbe-line>span:first-child{font-size:12px;color:#55524c;flex:1}
.sbe-num{width:44px!important;height:28px;padding:0 6px!important;font-size:12px;text-align:center}
.sbe-sm{height:28px;padding:0 8px!important;font-size:12px}
.sbe-mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;height:30px;padding:0 10px!important}
.sbe-more{margin-top:4px}
.sbe-more>summary{cursor:pointer;font-size:12px;color:#55524c;padding:6px 0}
.sbe-tip{font-size:11.5px;color:var(--mute)}
.sbe-tip>ol,.sbe-tip>div{white-space:normal;overflow-wrap:anywhere}
/* Painel do item no jeito do Elementor (inspector-controls.tsx): linha nome + ícones, janelinha do lápis, 4 lados. */
.sbe-cf{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;font-size:12.5px;color:var(--ink)}
.sbe-cf-l{display:flex;align-items:center;gap:6px;min-width:0}
.sbe-cf-l small{color:var(--soft);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe-cf-reset{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--soft);cursor:pointer}
.sbe-cf-reset:hover{background:var(--chip);color:var(--ink)}
.sbe-cf-tools{display:flex;align-items:center;gap:4px;flex:none}
.sbe-cf-tools .sbp-wrap{display:flex;align-items:center;gap:8px}
.sbe-cf-tools .sbp-square{width:26px;height:26px}
.sbe-cf .sbe-seg.mini button{width:auto;padding:0 8px;font-size:11.5px}
.sbe-cf-select{max-width:150px;font-size:12px}
.sbe-stylerange .sbe-line{min-height:28px}
.sbe-stylerange .sbe-line>span:first-child{color:var(--ink);font-size:12.5px}
/* Posição (Estilo): grupo de ícones colados, como no Elementor — não os botões altos da barra. */
.sbe .sbe-cf .sbe-aligns{flex:none;gap:0;border:1px solid var(--field);border-radius:8px;overflow:hidden;background:#fff}
.sbe .sbe-cf .sbe-aligns button{flex:none;width:27px;height:26px;border:0;border-left:1px solid var(--line2);border-radius:0;background:transparent;color:var(--mute)}
.sbe .sbe-cf .sbe-aligns button:first-child{border-left:0}
.sbe .sbe-cf .sbe-aligns button:hover{background:var(--chip);color:var(--ink);border-color:var(--line2)}
.sbe-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:1px solid var(--field);border-radius:6px;background:#fff;color:var(--mute);cursor:pointer}
.sbe-iconbtn:hover{border-color:#b9b4a8;color:var(--ink)}
.sbe-iconbtn.on{border-color:var(--violet);color:var(--violet);background:#f3f1fd}
.sbe-popwrap{display:flex}
.sbe-pop{position:fixed;z-index:80;display:flex;flex-direction:column;gap:10px;padding:10px 12px 12px;overflow:auto;background:#fff;border:1px solid var(--field);border-radius:12px;box-shadow:0 16px 40px rgba(30,28,24,.22);font-size:12.5px;color:var(--ink);white-space:normal}
.sbe-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sbe-pop-head b{font-size:12.5px;font-weight:600}
.sbe-pop-head button{display:inline-flex;padding:4px;border:0;border-radius:6px;background:transparent;color:var(--mute);cursor:pointer}
.sbe-pop-head button:hover{background:var(--chip)}
.sbe-pop .sbfx{border:0;padding:0;margin:0}
.sbe-gc{display:flex;flex-direction:column;gap:6px;margin-top:10px;padding-top:9px;border-top:1px solid var(--line2)}
.sbe-gc small{color:var(--soft);font-size:11px}
.sbe-gc-sw{display:flex;flex-wrap:wrap;gap:8px}
.sbe-gc-sw button.none{background:linear-gradient(135deg,#fff 45%,#e0605a 45% 55%,#fff 55%)}
.sbe-gc-sw button{width:20px;height:20px;padding:0;border:0;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.16);cursor:pointer}
.sbe-gc-sw button.on{box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--violet)}
.sbe-state{margin-top:2px}
.sbe-state button{font-size:12px}
.sbe-sides{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--ink)}
.sbe-sides-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sbe-sides-head select{width:auto;padding:2px 4px;border:0;background:transparent;color:var(--mute);font-size:11.5px}
.sbe-sides-row{display:flex;align-items:flex-start;gap:4px}
.sbe-sides-row label{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px}
.sbe-sides-row input{width:100%;min-width:0;height:28px;padding:0 4px;text-align:center;font-size:12px}
.sbe-sides-row small{font-size:10px;color:var(--soft);white-space:nowrap}
.sbe-sides-row input.live{color:var(--mute)}
.sbe-sides-row .sbe-iconbtn{height:28px;flex:none}
.sbe-libicon{display:inline-flex;flex:none}
.sbe-libicon svg{width:100%;height:100%}
.sbe-iconset{display:flex;flex-direction:column;gap:8px;padding-top:4px}
.sbe-dialog.sbe-iconlib{width:min(980px,100%);height:min(720px,90vh)}
.sbe-dialog.sbe-iconlib header{align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}
.sbe-dialog.sbe-iconlib header h3{display:flex;align-items:center;gap:9px;margin:0;font-size:16px}
.sbe-iconlib header button{display:inline-flex;padding:6px;border:0;border-radius:8px;background:transparent;color:var(--mute);cursor:pointer}
.sbe-iconlib header button:hover{background:var(--chip);color:var(--ink)}
.sbe-iconlib-main{flex:1;min-height:0;display:flex}
.sbe-iconlib-side{flex:0 0 232px;display:flex;flex-direction:column;gap:2px;padding:14px 10px;border-right:1px solid var(--line);overflow:auto}
.sbe-iconlib-side button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:9px;background:transparent;color:var(--ink);font-size:13px;text-align:left;cursor:pointer}
.sbe-iconlib-side button:hover{background:var(--chip)}
.sbe-iconlib-side button.on{background:#f3f1fd;color:var(--violet)}
.sbe-iconlib-side .own{display:flex;align-items:center;gap:6px;margin-top:10px;padding-top:12px;border-top:1px solid var(--line)}
.sbe-iconlib-side .own button{flex:1;min-width:0;white-space:nowrap}
.sbe-iconlib-side .send{flex:none;padding:7px 12px;border-radius:8px;background:var(--violet);color:#fff;font-size:12px;cursor:pointer}
.sbe-iconlib-side .send.busy{opacity:.6;cursor:default}
.sbe-iconlib-find{flex:1;min-width:0;display:flex;flex-direction:column;gap:12px;padding:16px 18px 0}
.sbe-iconlib-search{display:flex;align-items:center;gap:8px;padding:0 12px;border:1px solid var(--field);border-radius:9px;background:#fff;color:var(--mute)}
.sbe .sbe-iconlib-search input[type=text]{flex:1;min-width:0;height:38px;padding:0;border:0;outline:0;background:transparent}
.sbe-iconlib-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:86px;gap:8px;padding:2px 6px 16px 2px}
.sbe-iconlib-grid>p{grid-column:1/-1}
.sbe-iconlib-grid>button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;min-width:0;padding:8px 6px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);cursor:pointer}
.sbe-iconlib-grid>button:hover{border-color:var(--violet);background:#f3f1fd}
.sbe-iconlib-grid>button.on{border-color:var(--violet);background:var(--violet);color:#fff}
.sbe-iconlib-grid small{max-width:100%;font-size:11px;color:var(--mute);text-align:center;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-iconlib-grid>button.on small{color:inherit}
.sbe-dialog.sbe-iconlib footer{display:flex;justify-content:flex-end;padding:12px 18px;border-top:1px solid var(--line)}
.sbe-iconlib footer .sbe-btn{padding:9px 20px;cursor:pointer}
@media (max-width:760px){.sbe-iconlib-main{flex-direction:column}.sbe-iconlib-side{flex:none;flex-direction:row;align-items:center;padding:8px 10px;border-right:0;border-bottom:1px solid var(--line)}.sbe-iconlib-side button{width:auto;white-space:nowrap}.sbe-iconlib-side .own{margin:0;padding:0;border:0}.sbe-iconlib-grid{grid-template-columns:repeat(auto-fill,minmax(84px,1fr))}}
.sbe-tip summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;gap:5px;padding:2px 6px 2px 2px;border-radius:6px;color:var(--soft);user-select:none;transition:color .15s,background .15s}
.sbe-tip summary::-webkit-details-marker{display:none}
.sbe-tip summary:hover{color:var(--ink);background:var(--chip)}
.sbe-tip summary .chev{transition:transform .15s}
.sbe-tip[open] summary{color:var(--ink)}
.sbe-tip[open] summary .chev{transform:rotate(180deg)}
.sbe-tip>ol{margin:6px 0 2px;padding:8px 10px 8px 26px;border-radius:8px;background:var(--chip);display:flex;flex-direction:column;gap:4px;line-height:1.45;color:var(--ink)}
.sbe-tip>ol li::marker{color:var(--soft);font-weight:600}
.sbe-tip li kbd{margin:0 2px}
.sbe-tip>div{margin-top:6px;padding:8px 10px;border-radius:8px;background:var(--chip);line-height:1.45;color:var(--ink)}
.sbe-tip b{color:var(--ink);font-weight:600}
.sbe-fold{border-top:1px solid var(--line2)}
.sbe-fold:first-of-type{border-top:0}
.sbe-fold>button{width:100%;display:flex;align-items:center;gap:8px;padding:7px 0;background:transparent!important;border:0!important;border-radius:0!important;font-size:12px;color:var(--ink);text-align:left}
.sbe-fold>button b{flex:none;font-weight:500}
.sbe-fold>button span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mute);text-align:right}
.sbe-fold>button svg{margin-left:auto;color:var(--soft)}
.sbe-fold>button span+svg{margin-left:0}
.sbe-fold-body{display:flex;flex-direction:column;gap:6px;padding:0 0 8px}
/* Linhas recolhidas soltas na seção: encostadas umas nas outras, como uma lista. */
.sbe-sec-body>.sbe-fold+.sbe-fold{margin-top:-12px}
/* O nome já está na linha: dentro dela o título do campo fica só para leitores de tela. */
.sbe-fold-body>.sbe-field>span:first-child,.sbe-fold-body>.sbe-checklist>legend,.sbe-fold-body>.sbe-itemlink>b,.sbe-fold-body>.sbfx>b:first-child{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.sbe-fold-body>.sbe-field{position:relative}
.sbe-field>span:empty{display:none}
.sbe-spec{display:block;margin-top:2px;font-size:11px;line-height:1.45;color:var(--mute)}
.sbe-spec b{color:var(--ink);font-weight:500}
/* Campo "Ícone" (galeria de ícones da página de links): o escolhido e, aberta, a grade com busca. */
.sbe-iconpick{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border:1px solid var(--line2);border-radius:8px;background:#fff;color:var(--ink);font-size:12.5px;text-align:left;cursor:pointer}
.sbe-iconpick>i{display:flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;border-radius:7px;background:var(--chip)}
.sbe-iconpick>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-icongal{display:flex;flex-direction:column;gap:8px;margin-top:6px;padding:8px;border:1px solid var(--line2);border-radius:10px;background:#fff}
.sbe-icongal>div>small{display:block;margin:2px 0 5px;color:var(--mute);font-size:11px}
.sbe-icongal-opts{display:flex;gap:6px}
.sbe-icongal-opts button{flex:1;padding:5px 6px;border:1px solid var(--line2);border-radius:7px;background:#fff;color:var(--ink);font-size:11.5px;cursor:pointer}
.sbe-icongal-opts button.on{border-color:var(--violet);background:rgba(106,90,216,.08)}
.sbe-icongrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:5px}
.sbe-icongrid button{display:flex;align-items:center;justify-content:center;height:34px;padding:0;border:1px solid var(--line2);border-radius:8px;background:#fff;cursor:pointer}
.sbe-icongrid button:hover{border-color:var(--violet);background:var(--chip)}
.sbe-icongrid button.on{border-color:var(--violet);box-shadow:0 0 0 2px rgba(106,90,216,.25)}
.sbe-link{margin-left:8px;padding:0;border:0;background:none;color:#6a5ad8;font-size:12px;cursor:pointer;text-decoration:underline}
/* Switch: cinza desligado, azul ligado (com prioridade, para nenhuma outra regra pintar por cima). */
.sbe .sbe-toggle{flex:none;width:34px;height:20px;border-radius:999px;border:0;padding:2px;background:#cfd3da!important;display:flex;justify-content:flex-start;transition:background-color .15s}
.sbe .sbe-toggle.on{background:#2f7bff!important;justify-content:flex-end}
.sbe-vd-hubs{display:flex;flex-direction:column;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}
.sbe-vd-hubs>small{color:var(--mute);font-size:12px;line-height:1.45}
.sbe-vd-hubs ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.sbe-vd-hubs li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:#fff}
.sbe-vd-hubs li span{display:flex;flex-direction:column;gap:2px;min-width:0}
.sbe-vd-hubs li small{color:var(--mute);font-size:11.5px}
.sbe-pinned{display:flex;flex-direction:column;gap:10px;margin:0 12px 4px;padding:12px;border:1px solid var(--violet-bg);border-radius:12px;background:#faf9ff}
.sbe-postsrc{display:flex;flex-direction:column;gap:8px}
.sbe-linkfield{display:flex;flex-direction:column;gap:6px}
.sbe-linkfield-ext{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--mute)}
.sbe-postsrc .sbe-link{align-self:flex-start}
.sbq-nets{width:380px;max-width:calc(100vw - 24px)}
.sbq-net-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;max-height:280px;overflow:auto}
.sbq-net-grid button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 2px;border:1px solid transparent;border-radius:10px;background:none;color:var(--ink);cursor:pointer}
.sbq-net-grid button:hover{background:var(--chip)}
.sbq-net-grid button[aria-pressed=true]{border-color:var(--violet);background:var(--violet-bg)}
.sbq-net-grid span{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--soc-brand);color:var(--soc-on)}
.sbq-net-grid small{font-size:10.5px;line-height:1.2;text-align:center;overflow-wrap:normal;word-break:normal;hyphens:none}
.sbq-posts{width:270px;display:flex;flex-direction:column;gap:8px}
.sbe-pinned.sbe-sec{border-bottom:1px solid var(--violet-bg)}
.sbe-pinned.closed{gap:0;padding-block:10px}
.sbe .sbe-pinned>.sbe-sec-head>.sbe-sectitle{color:var(--violet);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.sbe-switch .sbe-line{display:flex;align-items:center;justify-content:space-between;gap:10px}
.sbe-switch .sbe-line span{font-weight:600}
.sbe-switch small{color:var(--mute);font-size:11.5px;line-height:1.4}
.sbe-modal-open{justify-content:center}
.sbe-fieldsmodal{width:480px}
.sbe-fieldsmodal .body{display:flex;flex-direction:column;gap:12px}
.sbe-fieldguide{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.sbe-fieldguide h4{margin:0 0 6px;font-size:12.5px}
.sbe-fieldguide ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;font-size:12.5px;line-height:1.45;color:var(--ink)}
.sbe-toggle span{width:16px;height:16px;border-radius:50%;background:#fff;display:block}

.sbe-selbox{display:none;position:fixed;z-index:5;pointer-events:none;box-sizing:border-box;border:2px solid var(--violet)}
.sbe-selbox.multi{border-style:dashed}
.sbe-areabox{display:none;position:fixed;z-index:4;pointer-events:none;box-sizing:border-box;border:2px dashed #8b7ff0;border-radius:4px}
.sbe .sbe-areatag{display:none;position:fixed;z-index:6;align-items:center;gap:5px;height:24px;padding:0 9px;border:0;border-radius:6px;background:#8b7ff0;color:#fff;font-size:11.5px;font-weight:600;line-height:24px;cursor:pointer;box-shadow:0 2px 8px rgba(30,28,24,.22)}
.sbe .sbe-areatag:hover{background:var(--violet)}
.sbe-areatag svg{width:13px;height:13px}
.sbe-selgap{display:none;position:fixed;z-index:51;pointer-events:none;width:0;border-left:1px dashed var(--violet)}
.sbe-selgap span{position:absolute;top:50%;left:6px;translate:0 -50%;background:var(--violet);color:#fff;font-size:10px;font-weight:600;line-height:16px;padding:0 6px;border-radius:4px;white-space:nowrap;font-variant-numeric:tabular-nums}
.sbe-selsize{display:none;position:fixed;z-index:6;pointer-events:none;background:var(--violet);color:#fff;font-size:11px;font-weight:600;line-height:18px;padding:0 7px;border-radius:5px;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 1px 3px rgba(0,0,0,.18)}
.sbe-carnav{display:none;position:fixed;z-index:9;align-items:center;gap:2px;padding:3px;background:#fff;border:1px solid var(--field);border-radius:999px;box-shadow:0 6px 18px rgba(30,28,24,.18);font-size:12px;font-weight:600;color:var(--ink)}
.sbe .sbe-carnav button{display:grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--ink);cursor:pointer}
.sbe .sbe-carnav button:hover{background:var(--violet-bg);color:var(--violet)}
.sbe-carnav span{min-width:30px;text-align:center;font-variant-numeric:tabular-nums}
.sbe-movebar{display:none;position:fixed;z-index:6;flex-direction:column;gap:2px;padding:3px;background:#fff;border:1px solid var(--field);border-radius:10px;box-shadow:0 6px 18px rgba(30,28,24,.18)}
.sbe .sbe-movebar button{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--ink);cursor:pointer}
.sbe .sbe-movebar button:hover{background:var(--violet-bg);color:var(--violet)}
.sbe-slotprev{display:none;position:fixed;z-index:8;overflow:hidden;pointer-events:none;box-shadow:0 0 0 2px var(--violet),0 10px 30px #0000004d}
.sbe-slotprev.masked{box-shadow:none}
.sbe-slotprev.on{display:block;animation:sbe-slot-in .5s cubic-bezier(.2,.8,.2,1)}
.sbe-slotprev img,.sbe-slotprev video{display:block;width:100%;height:100%;object-fit:cover;animation:sbe-slot-zoom .5s cubic-bezier(.2,.8,.2,1)}
.sbe-slotprev.empty{background:#6a5ad840}
@keyframes sbe-slot-in{from{opacity:0}}
@keyframes sbe-slot-zoom{from{transform:scale(1.18)}}
.sbe-hoverbox.dwell::after{content:"";position:absolute;left:0;bottom:-3px;height:3px;width:100%;background:var(--violet);transform-origin:left;animation:sbe-dwell .5s linear forwards}
@keyframes sbe-dwell{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.sbe-ghost{opacity:.35;transition:opacity .2s}
.sbe-marquee{display:none;position:fixed;z-index:9;pointer-events:none;border:1px solid var(--violet);background:#6a5ad81a;border-radius:2px}
.sbe-members>div{position:fixed;z-index:5;pointer-events:none;box-sizing:border-box;border:1px solid var(--violet);background:#6a5ad80f}
.sbe-selhead{padding:14px 16px 12px;border-bottom:1px solid var(--line2);display:flex;flex-direction:column;gap:6px}
.sbe-selhead .row{display:flex;align-items:center;gap:8px}
.sbe-tabs{flex:none;margin:12px 16px 2px}
.sbe .sbe-tabs button{height:34px;padding:0 4px;font-size:12.5px}
.sbe .sbe-tabs button:hover{color:var(--ink)}
.sbe .sbe-tabs button:focus-visible{outline:2px solid var(--violet);outline-offset:1px}
.sbe-selhead .name{font-size:14px;font-weight:500;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-chip{font-size:11px;color:var(--mute);background:var(--chip);padding:3px 8px;border-radius:999px;white-space:nowrap}
.sbe-crumbs{display:flex;flex-wrap:wrap;gap:2px;align-items:center;font-size:11px;color:var(--soft)}
.sbe-crumbs button{border:0;background:transparent;padding:0;color:inherit;display:flex;align-items:center;gap:2px;font-size:11px}
.sbe-crumbs button:hover{color:var(--ink)}
.sbe-actions{display:flex;gap:4px;padding:10px 16px;border-bottom:1px solid var(--line2)}
.sbe-actions button{flex:1;height:32px;border:1px solid var(--field);border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center}
.sbe-actions button.danger{color:var(--danger)}

.sbe-layers{padding:8px 6px 16px}
.sbe-layer.gone .name,.sbe-layer.gone .ico{opacity:.5}
.sbe-layer .tag{flex:none;margin-left:auto;padding:1px 6px;border-radius:999px;background:var(--chip);color:var(--mute);font-size:10px;line-height:15px;white-space:nowrap}
.sbe-layer{display:flex;align-items:center;gap:6px;height:28px;padding-right:6px;border-radius:7px;font-size:12.5px;cursor:pointer;color:var(--ink)}
.sbe-layer:hover{background:#f3f1ec}
.sbe-layer.on{background:var(--violet-bg);color:#3f33a3}
.sbe-layer.off{color:#b5b1a8}
.sbe-layer.el{height:25px;font-size:12px;color:var(--mute)}
.sbe-layer.el.on{color:#3f33a3}
.sbe-layer.dragging{opacity:.4}
.sbe-layer.drop-before{box-shadow:0 -2px 0 #6a5ad8}
.sbe-layer.drop-after{box-shadow:0 2px 0 #6a5ad8}
.sbe-layer.drop-inside{outline:2px solid #6a5ad8;outline-offset:-2px;background:var(--violet-bg)}
.sbe-dropend{height:14px;margin:2px 6px;border-radius:6px}
.sbe-dropend.over{box-shadow:0 2px 0 #6a5ad8;background:var(--violet-bg)}
.sbe-layer.group{cursor:default;color:var(--mute);font-size:11px;letter-spacing:.06em;text-transform:uppercase;margin-top:6px}
.sbe-layer.group:hover{background:transparent}
.sbe-layer .name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-layer .ico{color:var(--soft);display:flex}
.sbe-layer .eye{display:flex;padding:2px;color:#c3bfb6;border:0;background:transparent}
.sbe-layer .eye.off{color:var(--soft)}
.sbe-layer .gap{width:14px;flex-shrink:0}
.sbe-layer .eye.plus{opacity:0;color:var(--violet);border-radius:5px}
.sbe-layer:hover .eye.plus,.sbe-layer.on .eye.plus,.sbe-layer .eye.plus.on,.sbe-layer .eye.plus:focus-visible{opacity:1}
.sbe-layer .eye.plus:hover{background:#fff}
@media (hover:none){.sbe-layer .eye.plus{opacity:1}}
.sbe .sbe-newsec{display:flex;align-items:center;justify-content:center;gap:6px;width:calc(100% - 12px);margin:6px;padding:7px 10px;border:1.5px dashed #8b7ff099;border-radius:8px;background:transparent;color:var(--violet);font-size:12.5px;font-weight:600;cursor:pointer}
.sbe .sbe-newsec:hover{background:var(--violet-bg);border-color:var(--violet)}
.sbe-addgrid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.sbe-addgrid button,.sbe-btn{display:flex;align-items:center;gap:6px;background:#fff;border:1px solid var(--field);border-radius:8px;padding:8px 10px;font-size:12px;text-align:left}
.sbe-addgrid button:hover,.sbe-btn:hover:not(:disabled){border-color:#c9c5bc}
.sbe-btn.danger{color:var(--danger)}
.sbe-btn.dark{background:var(--ink);color:#fff;border-color:var(--ink)}
.sbe-btn.round{border-radius:999px;padding:9px 16px;font-size:13px;justify-content:center}

.sbe-list-row{display:flex;gap:6px;align-items:center}
.sbe-items{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.sbe-items button{width:100%;text-align:left;border:0;background:transparent;border-radius:8px;padding:7px 10px}
.sbe-items li.on button{background:var(--violet-bg);color:#3f33a3}
.sbe-items em{color:var(--soft);font-size:11px}
.sbe-items li.sbe-item{position:relative}
.sbe-drag-grip{position:absolute;top:50%;left:-1px;z-index:1;display:grid;place-items:center;width:12px;height:24px;color:var(--soft);opacity:0;cursor:grab;touch-action:none;transform:translateY(-50%);transition:opacity .15s}
.sbe-drag-grip svg{width:12px;height:12px}
[data-drag-row]:hover>.sbe-drag-grip,[data-dragging]>.sbe-drag-grip{opacity:1}
@media (hover:none){.sbe-drag-grip{opacity:.55}}
[data-dragging]{background:#fff;border-radius:8px}
.sbe-list-row[data-drag-row]{position:relative;padding-left:12px}
.sbe-list-row[data-drag-row]>.sbe-drag-grip{opacity:.55}
.sbe-items li.sbe-item>button:first-child{padding-right:36px}
.sbe .sbe-items .sbe-item-more{position:absolute;top:50%;right:5px;transform:translateY(-50%);display:grid;place-items:center;width:28px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--soft)}
.sbe .sbe-items .sbe-item-more:hover,.sbe .sbe-items .sbe-item-more:focus-visible,.sbe .sbe-items .sbe-item-more.on{background:var(--chip);color:var(--ink)}
.sbe-item-menu{position:absolute;top:calc(100% + 2px);right:4px;z-index:20;display:flex;flex-direction:column;min-width:170px;padding:4px;background:#fff;border:1px solid var(--field);border-radius:10px;box-shadow:0 10px 28px rgba(30,28,24,.16)}
.sbe .sbe-items .sbe-item-menu button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:7px;background:transparent;font-size:13px;text-align:left;color:var(--ink)}
.sbe .sbe-items .sbe-item-menu button:hover:not(:disabled){background:var(--chip)}
.sbe .sbe-items .sbe-item-menu button.danger{color:var(--danger)}
.sbe-items em.ok{color:#2f7d32}
.sbe .sbe-items .sbe-item-name{width:100%;height:34px;border:1px solid var(--violet);border-radius:8px;padding:0 10px;font:inherit}
.sbe-box{border:1px solid var(--line);border-radius:12px;background:#fff;padding:10px;display:flex;flex-direction:column;gap:8px}
.sbe-drop-body{display:flex;flex-direction:column;gap:8px;padding-top:4px}
.sbe-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#55524c}
.sbe-field small{color:var(--mute)}
.sbe-shared-note{display:flex;gap:6px;align-items:flex-start;margin:8px 0 0;padding:7px 9px;border-radius:8px;background:#6a5ad814;color:#4a3db0;font-size:11.5px;line-height:1.4}
.sbe-shared-note svg{flex:none;margin-top:2px}
.sbe-models-intro{margin:10px 2px;font-size:12px;line-height:1.45;color:var(--mute)}
.sbe-models{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.sbe-models li{display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:#fff}
.sbe-models li>span{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.sbe-models b{font-size:12.5px;font-weight:600}
.sbe-models small{font-size:11.5px;line-height:1.35;color:var(--mute)}
.sbe-postlist{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.sbe-postlist-tools{display:flex;flex-direction:column;gap:6px}
.sbe-postlist-tools input,.sbe-postlist-tools select{width:100%}
.sbe-search{display:flex;align-items:center;gap:8px;padding:0 10px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--mute);cursor:text}
.sbe-search:focus-within{border-color:#b9b4a8}
.sbe .sbe-search input{flex:1;min-width:0;width:auto;padding:7px 0;border:0;border-radius:0;background:transparent;color:var(--ink)}
.sbe li>button.sbe-loadmore{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:4px 0 2px;padding:7px 10px;border:1px dashed var(--line);border-radius:8px;background:#fff;color:var(--ink);font-size:12.5px;cursor:pointer}
.sbe li>button.sbe-loadmore:hover{background:var(--chip)}
.sbe-loadmore small{color:var(--mute);font-size:11px}
.sbe-postlist-empty{margin:8px 2px;font-size:12px;color:var(--mute)}
.sbe-postgroup{border:1px solid var(--line);border-radius:10px;background:#fff;overflow:hidden}
.sbe .sbe-postgroup-head{display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:0;background:#faf9f6;color:var(--ink);font-size:12.5px;text-align:left;cursor:pointer}
.sbe-postgroup-head b{flex:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-postgroup-head small{padding:1px 7px;border-radius:999px;background:var(--chip);color:var(--mute);font-size:11px}
.sbe-postgroup ul{margin:0;padding:4px;list-style:none;display:flex;flex-direction:column;gap:2px;max-height:420px;overflow:auto}
.sbe .sbe-postrow{display:flex;align-items:center;gap:8px;width:100%;padding:6px;border:0;border-radius:8px;background:transparent;color:var(--ink);text-align:left;cursor:pointer}
.sbe .sbe-postrow:hover{background:var(--chip)}
.sbe .sbe-postrow.on{background:#1d1c1a;color:#fff}
.sbe-postrow img,.sbe-postrow>i{flex:none;width:44px;height:32px;border-radius:5px;object-fit:cover;background:var(--chip)}
.sbe-postrow>span{display:flex;flex-direction:column;gap:2px;min-width:0}
.sbe-postrow strong{font-size:12.5px;font-weight:500;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sbe-postrow small{display:flex;flex-wrap:wrap;gap:6px;font-size:11px;color:var(--mute)}
.sbe-postrow.on small{color:#ffffffb3}
.sbe-postrow em{font-style:normal;padding:0 5px;border-radius:4px;background:#6a5ad81f;color:var(--violet)}
.sbe-postrow em.draft{background:#f5a6231f;color:#a36100}
.sbe-postitem{position:relative}
.sbe .sbe-postitem .sbe-postrow{padding-right:34px}
.sbe .sbe-postmore{position:absolute;top:8px;right:6px;display:grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--soft);cursor:pointer}
.sbe .sbe-postmore:hover,.sbe .sbe-postmore:focus-visible,.sbe .sbe-postmore.on{background:var(--chip);color:var(--ink)}
.sbe-postmenu{position:fixed;z-index:1000;display:flex;flex-direction:column;padding:4px;overflow:auto;overscroll-behavior:contain;background:#fff;border:1px solid var(--field);border-radius:10px;box-shadow:0 12px 32px rgba(30,28,24,.18)}
.sbe .sbe-postmenu button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:7px;background:transparent;font-size:13px;text-align:left;color:var(--ink);cursor:pointer}
.sbe .sbe-postmenu button span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe .sbe-postmenu button:hover{background:var(--chip)}
.sbe .sbe-postmenu button.danger{color:var(--danger)}
.sbe .sbe-postmenu button.on{font-weight:600;color:var(--violet)}
.sbe-newcat{display:flex;gap:6px;align-items:center;margin:-4px 0 12px}
.sbe-newcat input{flex:1;min-width:0}
.sbe-postmenu-h{padding:4px 10px 6px;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--mute)}
.sbe .sbe-postrow.on+.sbe-postmore{color:#ffffffb3}
.sbe .sbe-postrow.on+.sbe-postmore:hover,.sbe .sbe-postrow.on+.sbe-postmore:focus-visible,.sbe .sbe-postrow.on+.sbe-postmore.on{color:var(--ink)}
.sbe-checklist{margin:0;padding:0;border:0;min-width:0;flex-direction:row;flex-wrap:wrap;gap:6px}
.sbe-checklist legend{width:100%;padding:0;margin-bottom:4px}
.sbe-checklist label{display:flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid var(--field);border-radius:999px;background:#fff;color:var(--ink);cursor:pointer}
.sbe-checklist label:has(input:checked){background:var(--chip);border-color:#1d1c1a40}
.sbe-checklist input{margin:0;accent-color:#1d1c1a}
.sbe-checklist small{width:100%}
.sbe-error{color:var(--danger)!important}
.sbe-chan-ok{color:#1f7a3d!important;font-weight:600}
.sbe-list{display:flex;flex-direction:column;gap:8px}
.sbe-replicate{margin:10px 16px 0;padding:10px;border:1px solid var(--violet);border-radius:10px;background:rgba(106,90,216,.06);display:flex;flex-direction:column;gap:8px}
.sbe-replicate button{display:flex;align-items:center;justify-content:center;gap:6px;padding:7px 10px;border:0;border-radius:8px;background:var(--violet);color:#fff;font-size:12.5px;font-weight:600;cursor:pointer}
.sbe-list-item{border:1px dashed #cfcbc2;border-radius:10px;padding:6px 8px;display:flex;flex-direction:column;gap:6px}
.sbe .sbe-list-head{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:4px 2px;border:0;background:transparent;color:var(--ink);font-size:12.5px;font-weight:600;text-align:left;cursor:pointer}
.sbe-list-head span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-list-head svg{flex:none;color:var(--soft)}
.sbe-list-item.open{border-style:solid;border-color:var(--field)}
.sbe-drop{border:1.5px dashed #cfcbc2;background:#fff;border-radius:12px;padding:16px 12px;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;cursor:pointer;color:var(--violet)}
.sbe-drop.over{border-color:var(--violet);background:#f3f0fe}
.sbe-drop b{font-size:13px;font-weight:500;color:var(--ink)}
.sbe-drop small{color:var(--mute);font-size:12px}
.sbe-thumb{width:100%;height:110px;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block}
.sbe-imgdrop{position:relative;display:block;width:100%;padding:0;border:1px solid var(--field);border-radius:12px;overflow:hidden;background:#f5f4f0;cursor:pointer}
.sbe-imgdrop .sbe-thumb{display:block;width:100%;max-height:120px;object-fit:cover;border:0;border-radius:0}
.sbe-imgdrop .cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:rgba(29,28,26,.55);color:#fff;font-size:12.5px;opacity:0;transition:opacity .12s}
.sbe-imgdrop:hover .cover,.sbe-imgdrop:focus-visible .cover,.sbe-imgdrop.over .cover{opacity:1}

.sbe-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:32px 24px;text-align:center}
.sbe-empty .ico{width:44px;height:44px;border-radius:12px;background:var(--violet-bg);color:var(--violet);display:flex;align-items:center;justify-content:center}
.sbe-empty .tag{font-size:11px;font-weight:500;letter-spacing:.06em;background:var(--ink);color:var(--lime);padding:4px 10px;border-radius:999px}
.sbe-empty h4{font-size:16px;font-weight:500;margin:0}
.sbe-empty p{font-size:13px;color:var(--mute);line-height:1.5;max-width:220px;margin:0}
.sbe-fake-input{margin:10px;background:#f5f4f0;border:1px dashed #dcd9d1;border-radius:14px;padding:12px;font-size:13px;color:#b5b1a8;display:flex;align-items:center;justify-content:space-between}
.sbe-fake-input span{width:28px;height:28px;border-radius:50%;background:#dcd9d1;color:#fff;display:flex;align-items:center;justify-content:center}

/* Gaveta aberta: as barras flutuantes do canvas (fixas na tela) não ficam por cima dela. */
.sbe-drawer-open .sbq-bar,.sbe-drawer-open .sbe-carnav,.sbe-drawer-open .sbe-areabox,.sbe-drawer-open .sbe-areatag,.sbe-drawer-open .sbe-movebar,.sbe-drawer-open .sbe-selgap,.sbe-drawer-open .sbe-plus .row,.sbe-drawer-open .sbe-mediabox,.sbe-drawer-open .sbe-framebar{visibility:hidden!important}
.sbe-overlay .sbe .sbe-edge,.sbe.sbe-overlay .sbe-edge{z-index:35;width:24px;height:72px;margin-top:-36px;opacity:1}
.sbe-scrim{position:absolute;inset:0;background:rgba(29,28,26,.28);display:flex;align-items:flex-start;justify-content:flex-end;padding:52px 12px 12px;z-index:50}
.sbe-banner{flex-shrink:0;padding:8px 14px;background:#fdf1e0;border-bottom:1px solid #f1d3a6;color:#92550c;font-size:12px;line-height:1.45}
.sbe-banner b{font-weight:600}
.sbe-fieldhelp{display:block;margin-top:4px;color:var(--mute,#8a867e);font-size:11.5px;line-height:1.4}
.sbe-howto{display:flex;flex-direction:column;gap:6px;margin-top:8px;padding:10px 12px;border-radius:10px;background:#f4f1ea;border:1px solid #e6e0d4;color:#3d3a34;font-size:12px;line-height:1.45;font-weight:400}
.sbe-howto b{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6b665c}
.sbe-fielderr{display:block;margin-top:4px;color:#b42318;font-size:11.5px;line-height:1.35}
.sbe-field input[aria-invalid=true]{border-color:#e0a4a0}
.sbe-recover{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.sbe-recover span{flex:1 1 260px}.sbe-recover button{flex:none;padding:5px 12px;border-radius:999px;font-size:12px}
.sbe-banner code{font-family:'JetBrains Mono',ui-monospace,monospace;background:#1d1c1a;color:#d6f34a;border-radius:4px;padding:1px 5px;font-size:11px;margin-right:4px}
.sbe-devbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.sbe-devtext{display:flex;align-items:center;gap:6px;flex:1 1 0;width:0;min-width:180px;white-space:nowrap}
.sbe-devtext code{margin-right:0}
.sbe-devname{min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.sbe-devname::before,.sbe-devstatus::before{content:"·";margin-right:6px;font-weight:400}
.sbe-devstatus{flex-shrink:0;font-weight:600}
.sbe-devstatus[data-state=saving]{color:#92400e}
.sbe-devstatus[data-state=error]{color:#fff;background:#dc2626;border-radius:4px;padding:1px 6px}
.sbe-devstatus[data-state=error]::before{content:none}
.sbe-devstatus[data-state=draft]{color:#92400e}
.sbe-devstatus[data-state=clean]{color:#166534}
.sbe-devside{flex-shrink:0;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:600;background:#1d1c1a;color:#d6f34a}
.sbe-devside[data-side=wp]{background:#2563eb;color:#fff}
.sbe-savelock{font-size:12px;font-weight:600;color:#166534}
.sbe-devactions{display:flex;align-items:center;gap:6px;flex-shrink:0;max-width:100%;overflow-x:auto}
.sbe-devactions .sbe-btn,.sbe-devactions .sbe-lime{padding:3px 10px;font-size:12px;line-height:1.4}
.sbe-banner:has(.sbe-devbar){padding:5px 14px}
.sbe-devactions button:disabled{opacity:.45;cursor:not-allowed}
.sbe-leftfoot{flex:none;padding:10px;border-top:1px solid var(--line2);background:var(--panel)}
.sbe-leftfoot{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.sbe-leftfoot .sbe-btn{width:100%;justify-content:center;padding-inline:8px}
/* Coluna de ícones do painel esquerdo e o título da aba aberta. */
.sbe-rail{flex:none;width:72px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 0;border-right:1px solid var(--line2);overflow-y:auto;scrollbar-width:none}
.sbe-rail[hidden]{display:none}
.sbe-rail hr{flex:none;width:32px;height:1px;margin:4px 0;border:0;background:var(--line)}
.sbe .sbe-rail button{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:60px;min-height:54px;padding:4px 0;border:0;border-radius:12px;background:transparent;color:var(--mute);font-size:11.5px;font-weight:500;transition:background .15s,color .15s}
.sbe .sbe-rail button:hover{background:var(--chip);color:var(--ink)}
.sbe .sbe-rail button.on{background:var(--ink);color:#fff}
.sbe .sbe-rail button[hidden]{display:none}
.sbe .sbe-rail button.on .sbe-soon{background:var(--lime);color:var(--ink)}
.sbe-rail button>span{display:flex;flex-direction:column;align-items:center;gap:2px}
.sbe-paneltitle{flex:none;margin:0;padding:14px 16px 10px;font-size:15px;font-weight:500;line-height:1.3}
.sbe-postdialog{width:480px}
.sbe-postdialog .sbe-post-preview{display:none}
.sbe-modal-area .sbe-postdialog{position:fixed;container-type:inline-size;max-width:none;max-height:none}
.sbe-modal-area .sbe-postdialog header{padding:22px 28px 8px}
.sbe-modal-area .sbe-postdialog header h3{font-size:22px}
.sbe-modal-area .sbe-postdialog .body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:28px;padding:16px 28px;align-items:start}
.sbe-modal-area .sbe-postdialog footer{padding:16px 28px 22px;border-top:1px solid var(--line2)}
.sbe-post-form{display:flex;flex-direction:column;gap:14px;min-width:0}
.sbe-modal-area .sbe-postdialog textarea{min-height:280px;resize:vertical}
.sbe-modal-area .sbe-postdialog .sbe-post-subfield textarea{min-height:0;resize:vertical;line-height:1.45}
.sbe-modal-area .sbe-post-preview{position:sticky;top:0;display:flex;flex-direction:column;gap:8px;min-width:0}
.sbe-post-preview b{font-size:12px;font-weight:500;color:var(--mute)}
.sbe-post-preview article{display:flex;flex-direction:column;gap:10px;padding:18px;border:1px solid var(--line);border-radius:14px;background:#fff;color:#1d1c1a;overflow-wrap:anywhere}
.sbe-post-preview h4{margin:0;font-size:22px;font-weight:600;line-height:1.25}
.sbe-post-preview p{margin:0;font-size:15px;line-height:1.6;white-space:pre-line}
.sbe-post-preview .sbe-post-preview-hint{color:var(--soft)}
.sbe-post-preview-media{display:block;width:100%;max-height:420px;object-fit:contain;border-radius:10px;background:#000}
.sbe-post-preview-empty{display:flex;align-items:center;justify-content:center;aspect-ratio:16/9;border:2px dashed var(--line);border-radius:10px;color:var(--soft);font-size:13px}
@container (max-width:760px){.sbe-modal-area .sbe-postdialog .body{grid-template-columns:1fr}.sbe-modal-area .sbe-post-preview{position:static}}
.sbe-newpost .sbe-post-live-col{display:none}
.sbe-modal-area .sbe-newpost .body{grid-template-rows:minmax(0,1fr);overflow:hidden;align-items:stretch}
.sbe-modal-area .sbe-newpost .sbe-post-form{min-height:0;overflow:auto;padding-right:6px}
.sbe-modal-area .sbe-newpost .sbe-post-live-col{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0}
.sbe-post-cover{display:flex;flex-direction:column;gap:2px}
.sbe-title-count{font-size:11.5px;line-height:1.4;color:var(--mute)}
.sbe-title-count.warn{color:#92550c}
.sbe-post-cover-note{font-size:11.5px;line-height:1.45;color:var(--mute)}
.sbe-post-live-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.sbe-post-live-head b{font-size:12px;font-weight:500;color:var(--mute)}
.sbe-post-live{flex:1;min-height:0;overflow:auto;border:1px solid var(--line);border-radius:12px;background:#e9e6df}
.sbe-post-frame{position:relative;isolation:isolate;contain:layout;container:sbf/inline-size;margin:0 auto;user-select:none;cursor:default}
.sbe-post-frame a[href]{cursor:pointer}
.sbe-post-frame a[href]:hover,.sbe-post-frame [data-block-type=postItem]:hover{outline:2px solid #6a5ad8;outline-offset:2px;border-radius:4px}
.sbe-post-live-tools{display:flex;flex-wrap:wrap;gap:8px}
.sbe-post-editing,.sbe-post-locked{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;border-radius:10px;background:#6a5ad814;color:#4a3db0;font-size:12px;line-height:1.4}
.sbe-post-locked{background:#f5a6231a;color:#8a5200}
.sbe .sbe-post-back{align-self:flex-start;padding:6px 10px;border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);font-size:12px;cursor:pointer}
.sbe .sbe-post-back:hover{background:var(--chip)}
.sbe-post-hint{margin:0;padding:9px 11px;border-radius:10px;background:#faf9f6;border:1px dashed var(--line);color:var(--mute);font-size:12px;line-height:1.4}
.sbe-post-editing-actions{display:flex;gap:6px}
.sbe-post-saved{margin-right:auto;align-self:center;color:#1f7a3d;font-size:12.5px;font-weight:500}
.sbe-post-saved .sbe-link{margin-left:8px;color:var(--violet);font-weight:600}
.sbe-post-saved.sbe-post-pub{display:flex;align-items:center;gap:6px;color:var(--violet);font-weight:600;font-variant-numeric:tabular-nums}
.sbe-post-form input[aria-invalid=true]{border-color:var(--danger);box-shadow:0 0 0 3px #d92d2026}
.sbe-layout-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sbe .sbe-layout-pick>button{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:10px;border:1.5px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);text-align:left;cursor:pointer}
.sbe .sbe-layout-pick>button:hover{border-color:#1d1c1a55}
.sbe .sbe-layout-pick>button.on{border-color:#6a5ad8;box-shadow:0 0 0 3px #6a5ad826}
.sbe-layout-pick strong{font-size:13px;font-weight:600}
.sbe-layout-pick small{font-size:11.5px;line-height:1.35;color:var(--mute)}
.sbe-lp-full{position:relative;display:flex;align-items:flex-end;height:92px;padding:8px;border-radius:8px;background:#3a3833 center/cover no-repeat;overflow:hidden}
.sbe-lp-full::before{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.75),rgba(0,0,0,.1))}
.sbe-lp-full b{position:relative;color:#fff;font-size:12px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sbe-lp-row{display:flex;gap:8px;height:92px;align-items:center;padding:8px;border-radius:8px;background:#f3f1ec}
.sbe-lp-row>i{flex:none;width:64px;height:48px;border-radius:6px;background:#c9c5bc center/cover no-repeat}
.sbe-lp-row>span{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}
.sbe-lp-row b{font-size:12px;line-height:1.2;color:#b3261e;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sbe-lp-row em{display:block;height:5px;border-radius:3px;background:#d9d5cc}
.sbe-lp-row em+em{width:70%}
.sbe .sbe-addlink{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:var(--mute);font-size:13px;font-weight:500;cursor:pointer}
.sbe .sbe-addlink:hover,.sbe .sbe-addlink[aria-expanded=true]{background:var(--chip);color:var(--ink)}
.sbe-postads-media{padding:10px;border:1px solid var(--line);border-radius:12px;background:#fff;gap:8px}
.sbe-postads-media>div:last-child{display:flex;flex-direction:column;gap:10px}
.sbe-postads .sbe-check{font-size:12.5px;color:var(--ink)}
.sbe-postads-list{margin:6px 0 0;padding:4px;list-style:none;max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff}
.sbe-postads-list li{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:6px}
.sbe-postads-list li:hover{background:var(--chip)}
.sbe-postads-list label{display:flex;align-items:center;gap:8px;flex:1;min-width:0;font-size:12.5px;color:var(--ink);cursor:pointer}
.sbe-postads-list label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe .sbe-postads-list button{padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--mute);font-size:11px;cursor:pointer}
.sbe .sbe-postads-list button.on{background:var(--ink);border-color:var(--ink);color:#fff}
.sbe-post-live-head select{max-width:60%}
.sbe-post-frame .sb-block:is([data-block-type=whatsappFloat],[data-block-type=kitWhatsapp]){position:sticky;bottom:0;height:0;z-index:4}
.sbe-post-frame .sb .sb-wa{position:absolute}
.sbe-rte{display:flex;flex-direction:column;border:1px solid var(--field);border-radius:10px;background:#fff;overflow:hidden}
.sbe-rte:focus-within{border-color:#1d1c1a66}
.sbe-rte-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px;border-bottom:1px solid var(--line2);background:#faf9f6}
.sbe-rte-bar>i{width:1px;align-self:stretch;margin:2px 4px;background:var(--line)}
.sbe .sbe-rte-bar button{min-width:30px;height:28px;padding:0 9px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--ink);font-size:12.5px;cursor:pointer}
.sbe .sbe-rte-bar button:hover{background:var(--chip)}
.sbe .sbe-rte-bar button.on{background:var(--ink);color:#fff}
.sbe-rte-link{display:flex;gap:6px;padding:6px;border-bottom:1px solid var(--line2);background:#faf9f6}
.sbe-rte-link input{flex:1;min-width:0}
.sbe-rte-area{position:relative;min-height:220px;padding:12px 14px;outline:none;color:#1d1c1a;font-size:15px;line-height:1.6;overflow-wrap:anywhere;cursor:text}
.sbe-rte-area[data-empty]::before{content:attr(data-placeholder);color:var(--soft);pointer-events:none;position:absolute}
.sbe-rte-area p,.sbe-rte-area ul{margin:0 0 .7em}
.sbe-rte-area h3{margin:.6em 0 .3em;font-size:24px;font-weight:600;line-height:1.2}
.sbe-rte-area h4{margin:.6em 0 .3em;font-size:19px;font-weight:600;line-height:1.25}
.sbe-rte-area>:first-child{margin-top:0}
.sbe-rte-area ul{padding-left:1.3em}
.sbe-rte-area a{color:#2f5bd3;text-decoration:underline}
.sbe-rte-media{margin:.6em 0 .9em;padding:6px;border:1px solid var(--line);border-radius:10px;background:#faf9f6;cursor:default;user-select:none}
.sbe-rte-media img,.sbe-rte-media video{display:block;max-width:100%;max-height:260px;margin:0 auto;border-radius:6px}
.sbe-rte-media figcaption{margin-top:4px;font-size:12px;color:var(--mute);text-align:center}
.sbe-rte-embed{display:flex;align-items:center;justify-content:center;height:120px;border-radius:6px;background:#1d1c1a;color:#fff;font-size:13px}
.sbe-rte-insert{flex-wrap:wrap}
.sbe-rte-insert input[type=text]{flex:1 1 160px}
.sbe-rte-panel{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line2);background:#faf9f6}
.sbe-rte-row{display:flex;align-items:center;gap:10px}
.sbe-rte-row>span{flex:none;width:58px;font-size:12px;font-weight:600;color:var(--ink)}
.sbe-rte-row>input{flex:1;min-width:0}
.sbe-rte-linkrow{align-items:flex-start}
.sbe-rte-linkrow>span{padding-top:4px}
.sbe-linkinput{display:flex;flex:1;min-width:0;flex-direction:column;gap:6px}
.sbe-linkinput>select,.sbe-linkinput>input{width:100%}
.sbe .sbe-linkinput-switch{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--mute)}
.sbe-rte-actions{display:flex;justify-content:flex-end;gap:6px}
.sbe-rte-media{cursor:pointer;box-sizing:border-box}
.sbe-rte-media:hover{border-color:#6a5ad866}
.sbe-rte-media.is-selected{border-color:#6a5ad8;box-shadow:0 0 0 3px #6a5ad826}
.sbe-rte-row input[type=range]{flex:1;min-width:80px;accent-color:#6a5ad8}
.sbe-rte-size{flex:none;width:40px;font-size:12px;text-align:right}
.sbe-rte-row .sbe-tabs2{flex-wrap:wrap}
@container (max-width:760px){.sbe-modal-area .sbe-newpost .body{grid-template-rows:none;grid-auto-rows:max-content;align-content:start;overflow:auto}.sbe-modal-area .sbe-newpost .sbe-post-form{overflow:visible}.sbe-modal-area .sbe-newpost .sbe-post-live{flex:none;height:520px}}
.sbe-check{display:flex;align-items:center;gap:8px;font-size:12px;color:#55524c;cursor:pointer}
.sbe-check input{width:auto;flex:none}
.sbe-modal{position:fixed;inset:0;background:rgba(29,28,26,.4);display:flex;align-items:center;justify-content:center;padding:16px;z-index:60}
.sbe.sbe-layer{position:fixed;inset:0;z-index:2147483000;display:block;width:auto;height:auto;min-height:0;padding:0;background:transparent;overflow:visible;pointer-events:none}
.sbe-layer .sbe-modal{pointer-events:auto;z-index:auto}
@keyframes sbe-fade-in{from{opacity:0}}
@keyframes sbe-fade-out{to{opacity:0}}
@keyframes sbe-pop-in{from{opacity:0;transform:translateY(14px) scale(.98)}}
@keyframes sbe-pop-out{to{opacity:0;transform:translateY(10px) scale(.985)}}
.sbe-modal{animation:sbe-fade-in .2s ease-out}
.sbe-modal .sbe-dialog{animation:sbe-pop-in .24s cubic-bezier(.2,.8,.2,1)}
.sbe-modal.closing{animation:sbe-fade-out .17s ease-in forwards}
.sbe-modal.closing .sbe-dialog{animation:sbe-pop-out .17s ease-in forwards}
@media (prefers-reduced-motion:reduce){.sbe-modal,.sbe-modal .sbe-dialog{animation:none!important}}
.sbe-confirm{width:420px;max-height:none}
.sbe-adshape footer{flex-direction:column;align-items:stretch}
.sbe-adshape footer .sbe-btn{justify-content:center}
.sbe-adshape-draw{display:flex;align-items:center;justify-content:center;gap:18px;padding:12px 20px 4px;color:var(--soft);font-size:18px}
.sbe-adshape-draw .col{display:flex;flex-direction:column;gap:4px;width:32px}
.sbe-adshape-draw i{display:block;height:32px;border-radius:4px;background:var(--line)}
.sbe-adshape-draw i.on{background:var(--violet)}
.sbe-adshape-draw i.tall{height:68px}
.sbe-adshape-tip{padding:8px 20px 0}
.sbe-adrow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:#fff}
.sbe-adrow span{display:flex;flex-direction:column;gap:2px;min-width:0}
.sbe-adrow b{font-size:12px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-adrow small{font-size:11px;color:var(--mute)}
.sbe-adm-off{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:#fff6e5;color:#7a4b00;font-size:12.5px}
.sbe-review{width:min(520px,100%);max-height:calc(100vh - 48px)}
.sbe-idle{width:min(440px,100%)}
.sbe-idle-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;font-size:13px;color:var(--ink)}
.sbe-idle-row>span{flex:1;min-width:0}
.sbe-idle-row.saved svg,.sbe-idle-row.ok svg{color:#22a06b}
.sbe-idle-row.saving svg,.sbe-idle-row.checking svg{color:var(--mute);animation:sbe-spin 1s linear infinite}
.sbe-idle-row.unsaved svg{color:#e8590c}
.sbe-idle-row.error svg,.sbe-idle-row.fail svg{color:var(--danger)}
@keyframes sbe-spin{to{transform:rotate(360deg)}}
.sbe-cursors,.sbe-claps{position:fixed;inset:0;z-index:10;pointer-events:none;overflow:hidden}
.sbe-peer-sels{position:fixed;left:0;top:0;z-index:9;pointer-events:none;overflow:hidden}
.sbe-peer-sel{position:absolute;left:0;top:0;display:none;box-sizing:border-box;border:2px solid var(--c);border-radius:3px;will-change:transform}
.sbe-peer-flashes{position:absolute;inset:0}
.sbe-peer-flash{position:absolute;left:0;top:0;display:none;box-sizing:border-box;border:2px solid var(--c);border-radius:4px;background:color-mix(in srgb,var(--c) 12%,transparent);animation:sbe-peer-flash 2.6s ease-out forwards;will-change:transform}
.sbe-peer-flash span{position:absolute;left:-2px;bottom:100%;margin-bottom:2px;padding:2px 8px;border-radius:4px;background:var(--c);color:#fff;font:600 11px/16px system-ui,-apple-system,sans-serif;white-space:nowrap}
@keyframes sbe-peer-flash{0%,55%{opacity:1}100%{opacity:0}}
.sbe-peer-act{position:absolute;left:0;top:0;display:none;box-sizing:border-box;border:2px dashed var(--c);border-radius:3px;background:color-mix(in srgb,var(--c) 7%,transparent);will-change:transform}
.sbe-peer-act-tag{position:absolute;left:-2px;bottom:100%;margin-bottom:3px;max-width:340px;padding:4px 9px;border-radius:6px 6px 6px 2px;background:var(--c);color:#fff;font:500 12px/16px system-ui,-apple-system,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.sbe-peer-act[data-below="1"] .sbe-peer-act-tag{bottom:auto;top:100%;margin:3px 0 0;border-radius:2px 6px 6px 6px}
.sbe-peer-act-tag b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe-peer-act-tag span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin-top:2px;font-style:italic;opacity:.95;word-break:break-word}
.sbe-peer-act-tag span::after{content:"|";margin-left:1px;font-style:normal;animation:sbe-caret 1s steps(1) infinite}
.sbe-peer-act[data-live="1"]{border-style:solid;border-width:1px;background:none}
.sbe-peer-act[data-live="1"] .sbe-peer-act-tag{display:none}
.sbe-peer-caret{position:absolute;left:0;top:0;display:none;width:2px;background:var(--c);will-change:transform;animation:sbe-peer-caret 1.1s steps(1) infinite}
.sbe-peer-caret span{position:absolute;left:0;bottom:100%;margin-bottom:1px;padding:1px 6px;border-radius:3px 3px 3px 0;background:var(--c);color:#fff;font:600 11px/15px system-ui,-apple-system,sans-serif;white-space:nowrap}
.sbe-peer-caret[data-below="1"] span{bottom:auto;top:100%;margin:1px 0 0;border-radius:0 3px 3px 3px}
@keyframes sbe-peer-caret{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes sbe-caret{50%{opacity:0}}
.sbe-people{position:relative;flex-shrink:0}
.sbe-people-btn{display:flex;align-items:center;gap:4px;height:32px;padding:0 2px 0 6px;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--c,var(--ink))}
.sbe-people-btn:hover,.sbe-people-btn.on{background:var(--chip)}
.sbe-people-btn[style]{border-color:var(--c)}
.sbe-avatars{display:flex}
.sbe-avatar-btn{position:relative;display:grid;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;transition:transform .12s}
.sbe-avatar-btn+.sbe-avatar-btn{margin-left:-7px}
.sbe-avatar-btn:hover,.sbe-avatar-btn:focus-visible{z-index:1;transform:translateY(-1px)}
.sbe-avatar-btn.on{z-index:2}
.sbe-avatar-btn.on .sbe-avatar{box-shadow:0 0 0 2px var(--c)}
.sbe-people-more{display:grid;place-items:center;width:20px;height:24px;padding:0;border:0;border-radius:6px;background:none;color:var(--mute);cursor:pointer}
.sbe-people-more:hover,.sbe-people-more[aria-expanded="true"]{color:var(--ink)}
.sbe-avatar{display:inline-grid;place-items:center;flex-shrink:0;width:24px;height:24px;border:2px solid #fff;border-radius:50%;background:var(--c,#8a8a8a);color:#fff;font:600 10px/1 system-ui,-apple-system,sans-serif;letter-spacing:.02em}
.sbe-avatar.more{background:#e7e5df;color:var(--ink)}
.sbe-people-pop{position:absolute;right:0;top:calc(100% + 6px);z-index:60;display:flex;flex-direction:column;gap:4px;width:300px;max-height:60vh;overflow:auto;padding:10px;border:1px solid var(--line);border-radius:12px;background:#fff;box-shadow:0 12px 32px rgba(0,0,0,.14)}
.sbe-people-pop>b{padding:0 4px 4px;font-size:11px;font-weight:500;color:var(--mute)}
.sbe-person{display:flex;align-items:center;gap:8px;padding:6px 4px;border-radius:8px}
.sbe-person.on{background:var(--violet-bg)}
.sbe-person-txt{display:flex;flex-direction:column;flex:1;min-width:0;font-size:12px;line-height:1.35}
.sbe-person-txt strong{overflow:hidden;font-weight:600;color:var(--ink);text-overflow:ellipsis;white-space:nowrap}
.sbe-person-txt span{display:flex;align-items:center;gap:4px;overflow:hidden;color:var(--mute);text-overflow:ellipsis;white-space:nowrap}
.sbe-follow{flex-shrink:0;height:28px;padding:0 10px;border:1px solid var(--field);border-radius:8px;background:#fff;color:var(--ink);font-size:12px;cursor:pointer}
.sbe-follow:hover{background:var(--chip)}
.sbe-follow.on{border-color:var(--violet);background:var(--violet);color:#fff}
.sbe-follow:disabled,.sbe-person .sbe-ibtn:disabled{opacity:.45;cursor:not-allowed}
.sbe-following-at{position:sticky;top:0;left:0;z-index:30;display:flex;justify-content:center;height:0;pointer-events:none}
.sbe-following{display:flex;align-items:center;gap:6px;height:26px;padding:0 4px 0 10px;border-radius:0 0 10px 10px;background:var(--c);color:#fff;font:600 12px/1 system-ui,-apple-system,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2);pointer-events:auto}
.sbe-following span{display:flex;align-items:center;gap:6px}
.sbe-following-x{display:grid;place-items:center;width:20px;height:20px;border:0;border-radius:6px;background:rgba(255,255,255,.2);color:#fff;cursor:pointer}
.sbe-cursor{position:absolute;left:0;top:0;opacity:0;transition:opacity .2s;will-change:transform}
.sbe-cursor svg{display:block;margin:-2px 0 0 -3px;fill:var(--c);stroke:#fff;stroke-width:1.5;stroke-linejoin:round;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
.sbe-cursor span{position:absolute;left:12px;top:17px;max-width:160px;overflow:hidden;text-overflow:ellipsis;padding:2px 8px;border-radius:4px 10px 10px 10px;background:var(--c);color:#fff;font:600 11px/16px system-ui,-apple-system,sans-serif;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.sbe-clap{position:absolute;font-size:28px;line-height:1;transform:translate(-50%,-50%);animation:sbe-clap .95s ease-out forwards}
@keyframes sbe-clap{0%{transform:translate(-50%,-50%) scale(.3) rotate(-20deg);opacity:0}25%{transform:translate(-50%,-70%) scale(1.3) rotate(10deg);opacity:1}55%{transform:translate(-50%,-85%) scale(1) rotate(-6deg);opacity:1}100%{transform:translate(-50%,-140%) scale(.85);opacity:0}}
.sbe-dialog.sbe-vpop-stage{width:min(900px,100%);max-height:none;border:0;border-radius:0;background:#000;overflow:visible}
.sbe-dialog.sbe-adprev{width:min(1120px,100%);max-height:calc(100vh - 32px)}
/* Galeria dos modelos da página de links (LinktreeGallery): o do meio grande, os vizinhos menores e apagados. */
.sbe-dialog.sbe-ltg{width:min(1180px,100%);height:min(900px,calc(100vh - 32px));max-height:calc(100vh - 32px)}
.sbe-ltg-wrap{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
.sbe .sbe-ltg-x{width:34px;height:34px;flex-shrink:0;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:transparent;color:var(--mute);font:26px/1 Arial,sans-serif;cursor:pointer}
.sbe .sbe-ltg-x:hover{background:#efede8;color:var(--ink)}
.sbe-ltg-stage{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;gap:14px;padding:8px 20px 4px}
.sbe .sbe-ltg-arrow{position:relative;z-index:2;flex-shrink:0;width:48px;height:48px;display:grid;place-items:center;padding:0;border:1px solid var(--line);border-radius:50%;background:#fff;color:var(--ink);box-shadow:0 4px 14px rgba(30,28,24,.1);cursor:pointer;transition:transform .15s,box-shadow .15s}
.sbe .sbe-ltg-arrow:hover{transform:scale(1.06);box-shadow:0 6px 18px rgba(30,28,24,.16)}
.sbe-ltg-track{position:relative;flex:1 1 auto;height:100%;min-width:0;display:flex;align-items:center;justify-content:center;gap:28px}
.sbe-ltg-phone{--ltg-h:min(720px,100%);position:relative;flex-shrink:0;height:var(--ltg-h);min-width:0;aspect-ratio:9/18.5;padding:10px;border-radius:44px;background:#111;box-shadow:0 0 0 1px rgba(0,0,0,.25),0 24px 60px -18px rgba(20,18,14,.45);transition:transform .3s cubic-bezier(.2,.8,.2,1),opacity .3s}
.sbe-ltg-phone::before{content:"";position:absolute;top:18px;left:50%;z-index:3;width:84px;height:22px;transform:translateX(-50%);border-radius:999px;background:#111;pointer-events:none}
.sbe-ltg-screen{width:100%;min-width:0;height:100%;overflow:auto;border-radius:34px;background:#fff;scrollbar-width:none}
.sbe-ltg-screen::-webkit-scrollbar{display:none}
.sbe-ltg-prev,.sbe-ltg-next{transform:scale(.8);opacity:.45;cursor:pointer}
.sbe-ltg-prev:hover,.sbe-ltg-next:hover{opacity:.7}
.sbe-ltg-prev .sbe-ltg-screen,.sbe-ltg-next .sbe-ltg-screen{overflow:hidden;pointer-events:none}
.sbe-ltg-cur{animation:sbe-ltg-in .32s cubic-bezier(.2,.8,.2,1)}
@keyframes sbe-ltg-in{from{opacity:.4;transform:scale(.94)}}
.sbe-ltg-site{width:375px;min-height:calc(100% / var(--ltg-zoom,1));zoom:var(--ltg-zoom,1);container:sbf/inline-size;display:flex;flex-direction:column;font-family:Inter,system-ui,sans-serif}
.sbe-ltg .sbe-ltg-site .lt{min-height:0;flex:1 0 auto}
.sbe-ltg .sbe-ltg-site .lt:not(.lt-has-cover){padding-top:56px}
.sbe-ltg-names{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;padding:10px 20px 0}
.sbe .sbe-ltg-names button{padding:7px 14px;border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);font-size:13px;cursor:pointer}
.sbe .sbe-ltg-names button:hover{border-color:#cfcbc2}
.sbe .sbe-ltg-names button.on{background:var(--ink);border-color:var(--ink);color:#fff}
.sbe-ltg footer{align-items:center}
.sbe-ltg-count{margin-right:auto;font-size:13px;color:var(--mute)}
.sbe-ltg-count b{color:var(--ink);font-weight:500}
@media (max-width:980px){.sbe-ltg-prev,.sbe-ltg-next{display:none}}
@media (max-width:640px){.sbe-ltg-stage{padding:4px 8px;gap:6px}.sbe .sbe-ltg-arrow{width:38px;height:38px}.sbe-ltg-phone{--ltg-h:100%;padding:6px;border-radius:34px}.sbe-ltg-screen{border-radius:28px}}
@media (prefers-reduced-motion:reduce){.sbe-ltg-phone,.sbe-ltg-cur{transition:none;animation:none}}
.sbe-adprev-body{flex:1 1 auto;min-height:0;padding:10px 20px 4px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px 28px;align-items:start;overflow:auto}
.sbe-adprev-body.wide .sbe-adprev-site{grid-column:1/-1}
.sbe-adprev-body.wide .sbe-adprev-side{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 28px;align-items:start}
.sbe-adprev-body.wide .sbe-adprev-side>h4{grid-column:1/-1}
.sbe-adprev-body.wide .sbe-adprev-side>.sbe-adprev-cap{grid-column:1;grid-row:3}
.sbe-adprev-body.wide .sbe-adprev-side>.sbe-adprev-facts{grid-column:2;grid-row:2/4;margin:0}
.sbe-adprev-body h4{font-size:13px;font-weight:500;color:var(--mute);margin:0 0 8px;text-transform:none}
.sbe-adprev-slot{position:relative;max-width:100%;margin-inline:auto;overflow:hidden;border-radius:8px;background:#e9e7e1;box-shadow:0 0 0 1px rgba(0,0,0,.12);touch-action:none;user-select:none}
.sbe-adprev-slot.drag{cursor:grab}
.sbe-adprev-slot.dragging{cursor:grabbing}
.sbe-adprev-slot .sbe-adprev-media{pointer-events:none}
.sbe-adprev-whole{position:relative;max-width:100%;overflow:hidden;border-radius:6px;background:#e9e7e1;box-shadow:0 0 0 1px rgba(0,0,0,.12)}
.sbe-adprev-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sbe-adprev-media.full{object-fit:fill}
.sbe-adprev-keep{position:absolute;box-shadow:0 0 0 999px rgba(20,20,20,.58);outline:2px solid var(--lime);outline-offset:-2px}
.sbe-adprev-cap{display:block;margin-top:6px;font-size:12px;color:var(--mute)}
.sbe-adprev-tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 18px;margin-top:12px}
.sbe-adprev-zoom{display:flex;align-items:center;gap:8px;flex:1 1 280px;max-width:420px}
.sbe-adprev-zoom input[type=range]{flex:1;min-width:100px;padding:0;accent-color:#6a5ad8}
.sbe-adprev-zoom .sbe-btn{width:32px;height:32px;padding:0;justify-content:center;font-size:18px;line-height:1}
.sbe-adprev-zoom b{flex:none;width:44px;font-size:13px;font-weight:500;text-align:right}
.sbe-adprev-presets{display:flex;flex-wrap:wrap;gap:6px}
.sbe-adprev-presets .sbe-btn.on{border-color:#6a5ad8;color:#6a5ad8}
.sbe-adprev-facts{margin:12px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.4;color:#55524c}
.sbe-adprev-facts .warn{color:#92550c}
@media (max-width:760px){.sbe-adprev-body,.sbe-adprev-body.wide .sbe-adprev-side{grid-template-columns:minmax(0,1fr)}.sbe-adprev-body.wide .sbe-adprev-side>*{grid-column:1!important;grid-row:auto!important}.sbe-adprev-body.wide .sbe-adprev-side>.sbe-adprev-facts{margin-top:12px}}
.sbe-vpop{background:rgba(11,11,11,.8);padding:56px 12px 16px}
.sbe-vpop-stage{position:relative;width:min(900px,100%);aspect-ratio:16/9;background:#000;box-shadow:0 0 8px rgba(0,0,0,.6)}
.sbe-vpop-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.sbe-vpop-stage.v{width:min(400px,100%,calc((100vh - 96px)*9/16));aspect-ratio:9/16}
.sbe-vpop-stage.ig{width:min(400px,100%,calc((100vh - 96px)*9/19));aspect-ratio:9/19;background:#fff}
.sbe-vpop-stage.igp{width:min(480px,100%,calc((100vh - 96px)*2/3));aspect-ratio:2/3;background:#fff}
.sbe-vpop-close{position:absolute;top:-44px;right:-6px;width:44px;height:44px;padding:0;border:0;background:none;color:#fff;font:28px/44px Arial,sans-serif;cursor:pointer;opacity:.7}
.sbe-vpop-close:hover,.sbe-vpop-close:focus-visible{opacity:1}
.sbe-reels{background:rgba(0,0,0,.86);padding:16px 76px}
.sbe-dialog.sbe-reels-stage{position:relative;width:auto;height:min(86vh,calc((100vw - 152px)*16/9));aspect-ratio:9/16;max-width:calc(100vw - 152px);max-height:none;border:0;border-radius:16px;background:#000;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:visible}
.sbe-reels-media{position:absolute;inset:0;overflow:hidden;border-radius:16px}
.sbe-reels-media iframe,.sbe-reels-media video,.sbe-reels-media>img{position:absolute;inset:0;width:100%;height:100%;border:0;object-fit:cover}
.sbe-reels-media video{object-fit:contain;background:#000}
.sbe-reels-cap{position:absolute;left:0;right:0;bottom:0;padding:48px 18px 20px;background:linear-gradient(transparent,rgba(0,0,0,.8));color:#fff;font-size:16px;font-weight:700;line-height:1.25;pointer-events:none}
.sbe .sbe-reels-btn{position:absolute;z-index:2;display:grid;place-items:center;width:46px;height:46px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font:30px/1 Arial,sans-serif;cursor:pointer}
.sbe .sbe-reels-btn:hover,.sbe .sbe-reels-btn:focus-visible{background:rgba(255,255,255,.3)}
.sbe-reels-close{top:0;right:-62px}
.sbe-reels-prev{top:50%;left:-62px;transform:translateY(-50%)}
.sbe-reels-next{top:50%;right:-62px;transform:translateY(-50%)}
.sbe-relink{padding:4px 20px 0;display:flex;flex-direction:column;gap:12px}
.sbe-relink ul{margin:0;padding:10px 12px 10px 28px;background:#f3f1ec;border-radius:10px;font-size:12px;color:#55524c;display:flex;flex-direction:column;gap:3px}
.sbe-dialog{width:400px;max-width:100%;max-height:100%;background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:0 20px 50px rgba(30,28,24,.18);display:flex;flex-direction:column;overflow:hidden}
.sbe-dialog header{padding:18px 20px 6px;display:flex;justify-content:space-between;align-items:flex-start}
.sbe-dialog header h3{font-size:18px;font-weight:500;margin:0 0 4px}
.sbe-dialog header p{font-size:13px;color:var(--mute);margin:0}
.sbe-dialog .body{padding:12px 20px;display:flex;flex-direction:column;gap:8px;overflow:auto}
.sbe-log{border:1px solid var(--line);border-radius:12px;background:#fff}
.sbe-log button{width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;font-size:13px;border:0;background:transparent;text-align:left;border-top:1px solid #f0eee9}
.sbe-log button:first-child{border-top:0}
.sbe-log .lbl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-kind{font-size:11px;padding:2px 7px;border-radius:6px;flex-shrink:0;color:#6a4fd0;background:#efeafd}
.sbe-kind.Novo{color:#1f7a4d;background:#e6f5ec}
.sbe-kind.Removido{color:var(--danger);background:#fbe7e8}
.sbe-kind.Oculto{color:#8a5a00;background:#fbf0d9}
.sbe-kind.Tema{color:var(--ink);background:#eef7c9}
.sbe-target{margin:4px 20px 0;padding:12px;background:#f3f1ec;border-radius:10px;display:flex;align-items:center;gap:8px;font-size:13px}
.sbe-dialog footer{padding:16px 20px 18px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.sbe-toast{position:absolute;top:18px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;font-size:13px;padding:10px 16px;border-radius:999px;display:flex;align-items:center;gap:8px;z-index:30}
.sbe-toast svg{color:var(--lime)}

.sbe-ailock .sbe-canvas,.sbe-ailock .sbe-right{pointer-events:none}
.sbe-ailock .sbe-canvas{opacity:.88}
.sbe-ai-note{margin:0 12px;padding:6px 10px;font-size:12px;color:var(--mute);display:flex;align-items:center;gap:6px}
.sbe-ai-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line2);font-size:12px;color:var(--mute)}
.sbe-ai-head span{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sbe-ai-head svg{color:#2f9e5f;flex:none}
.sbe-ai-list{display:flex;flex-direction:column;gap:10px;padding:12px}
.sbe-ai-hello{display:flex;flex-direction:column;gap:8px}
.sbe-ai-hello p{margin:0 0 4px;font-size:13px;color:var(--mute)}
.sbe-ai-msg{max-width:92%;font-size:13px;line-height:1.5;padding:8px 11px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}
.sbe-ai-msg p{margin:0}
.sbe-ai-msg code{background:var(--chip);border-radius:4px;padding:0 4px;font-size:12px}
.sbe-ai-msg.user{align-self:flex-end;background:var(--ink);color:#fff;border-bottom-right-radius:4px}
.sbe-ai-msg.assistant{align-self:flex-start;background:#fff;border:1px solid var(--line);border-bottom-left-radius:4px}
.sbe-ai-msg.failed{border-color:#e7b7ba;color:var(--danger)}
.sbe-ai-msg ul{margin:6px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--mute)}
.sbe-ai-msg li:before{content:"✓ ";color:#2f9e5f}
.sbe-ai-input{position:relative;flex:none;margin:6px 10px 10px;display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid var(--field);border-radius:16px;padding:12px 10px 8px 14px;box-shadow:0 1px 2px #0000000a,0 4px 16px #00000008;transition:border-color .15s,box-shadow .15s}
.sbe-ai-input:focus-within{border-color:#c9c4b9;box-shadow:0 1px 2px #0000000f,0 6px 22px #00000012}
.sbe .sbe-ai-input textarea{display:block;width:100%;min-height:22px;margin:0;padding:0 4px 0 0!important;border:0!important;border-radius:0;background:transparent!important;box-shadow:none!important;outline:none;resize:none;font-size:13.5px;line-height:1.55;color:var(--ink);overflow-y:auto;scrollbar-width:thin;scrollbar-color:#1d1c1a2e transparent}
.sbe .sbe-ai-input textarea::placeholder{color:var(--soft)}
.sbe-ai-actions{display:flex;align-items:center;gap:8px}
.sbe-ai-tip{flex:1;min-width:0;font-size:11px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe .sbe-ai-actions button{flex:none;display:flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:10px;background:transparent;color:var(--mute);transition:background .15s,color .15s}
.sbe .sbe-ai-actions button.attach{border:1px solid var(--line)}
.sbe .sbe-ai-actions button.attach:hover:not(:disabled){background:var(--chip);color:var(--ink)}
.sbe .sbe-ai-actions button.send{border-radius:10px;background:var(--ink);color:#fff}
.sbe .sbe-ai-actions button.send:disabled{background:#d9d5cc;color:#fff;opacity:1}
.sbe .sbe-ai-actions button.stop{width:auto;padding:0 12px;background:var(--danger);color:#fff;font-size:12px;font-weight:500}
.sbe-ai-grip{position:absolute;top:-6px;left:50%;width:56px;height:12px;margin-left:-28px;cursor:ns-resize;touch-action:none}
.sbe-ai-grip:after{content:"";position:absolute;left:14px;right:14px;top:4px;height:4px;border-radius:4px;background:var(--line);transition:background .15s}
.sbe-ai-input:hover .sbe-ai-grip:after{background:#c9c4b9}
.sbe-ai-grip:hover:after{background:var(--mute)}
.sbe-ai-login{display:flex;flex-direction:column;gap:8px;width:100%;align-items:stretch;text-align:left}
.sbe-ai-err{color:var(--danger);padding:0 12px}
.sbe-ai-drop{display:flex;flex-direction:column;flex:1;min-height:0;position:relative}
.sbe-ai-drop.on:after{content:"Solte a imagem aqui";position:absolute;inset:6px;border:2px dashed var(--violet);border-radius:14px;background:rgba(235,232,248,.9);color:var(--violet);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:500;z-index:5}
.sbe-ai-imgs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
.sbe-ai-imgs img{width:72px;height:72px;object-fit:cover;border-radius:8px}
.sbe-ai-thumbs{display:flex;flex-wrap:wrap;gap:8px;padding:0 12px}
.sbe-ai-thumbs div{position:relative}
.sbe-ai-thumbs img{width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid var(--line);display:block}
.sbe-ai-thumbs button{position:absolute;top:-6px;right:-6px;width:18px;height:18px;border-radius:50%!important;border:0!important;background:var(--ink)!important;color:#fff;font-size:12px;line-height:1;padding:0!important;display:flex;align-items:center;justify-content:center}
.sbe-videodialog .sbe-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.sbe-modal-area .sbe-videodialog .body{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);overflow:hidden;align-items:stretch;padding-top:8px}
.sbe-modal-area .sbe-videodialog .sbe-vid-pick{min-height:0;overflow:auto;padding-right:6px;gap:12px}
.sbe-modal-area .sbe-videodialog .sbe-vid-side{position:static;min-height:0;overflow:auto;gap:14px;padding:16px;border-radius:16px;background:#f6f4ef}
.sbe-vd-step{display:flex;align-items:center;gap:10px}
.sbe-vd-step>span{flex:none;width:28px;height:28px;border-radius:50%;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600}
.sbe-vd-step>div{display:flex;flex-direction:column;gap:1px;min-width:0}
.sbe-post-preview .sbe-vd-step b,.sbe-vd-step b{font-size:15px;font-weight:600;color:var(--ink)}
.sbe-vd-step small{font-size:12px;color:var(--mute)}
.sbe-vd-step small b{font-size:12px!important;font-weight:600}
.sbe-vid-channel .sbe-field{max-width:520px}
.sbe-vd-tabs{display:flex;gap:2px;padding:3px;border-radius:999px;background:#eeebe4;align-self:flex-start;flex-wrap:wrap}
.sbe .sbe-vd-tabs button{padding:6px 14px;border:0;border-radius:999px;background:transparent;color:var(--mute);font-size:12.5px;font-weight:500;cursor:pointer}
.sbe .sbe-vd-tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.sbe-vid-listhead{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--mute)}
.sbe-vid-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}
.sbe .sbe-vid-card{display:flex;flex-direction:column;gap:5px;padding:0;border:0;background:none;text-align:left;cursor:pointer;color:var(--ink);min-width:0}
.sbe-vid-card b{font-size:12.5px;font-weight:500;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sbe-vid-card small{font-size:11px;color:var(--mute)}
.sbe-vid-thumb{position:relative;display:block;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#e9e6df;outline:2px solid transparent;outline-offset:2px;transition:outline-color .15s,transform .15s}
.sbe-vid-thumb.tall{aspect-ratio:9/16;max-height:240px}
.sbe-vid-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:filter .15s}
.sbe-vid-card:hover .sbe-vid-thumb{outline-color:#c9c4b9}
.sbe-vid-card.on .sbe-vid-thumb{outline-color:var(--violet)}
.sbe-vid-card.on .sbe-vid-thumb img{filter:brightness(.8)}
.sbe-vid-check{position:absolute;top:6px;right:6px;width:26px;height:26px;border-radius:50%;background:var(--violet);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,.3)}
.sbe-vid-live,.sbe-vid-onsite{position:absolute;left:6px;padding:2px 7px;border-radius:999px;font-size:10px;font-style:normal;font-weight:700;letter-spacing:.03em}
.sbe-vid-live{top:6px;background:#e0245e;color:#fff}
.sbe-vid-onsite{bottom:6px;background:#fffffff0;color:#1f6b3a}
.sbe-vid-skel{display:block;aspect-ratio:16/9;border-radius:10px;background:linear-gradient(90deg,#eeebe4 0%,#f6f4ef 50%,#eeebe4 100%);background-size:200% 100%;animation:sbe-vid-shimmer 1.2s linear infinite}
@keyframes sbe-vid-shimmer{to{background-position:-200% 0}}
.sbe-vid-empty{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:24px 0;color:var(--mute);font-size:13px}
.sbe-vid-note{margin:0;font-size:11.5px;color:var(--mute);line-height:1.4}
.sbe-vid-warn{display:block;padding:8px 10px;border-radius:8px;background:#fff6db;font-size:11.5px;color:#7a5d00;line-height:1.4}
.sbe-vid-link{display:flex;flex-direction:column;gap:12px}
.sbe-vid-linkcard{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid var(--line);border-radius:12px;background:#fff}
.sbe-vid-linkcard>small{font-size:11.5px;color:var(--mute)}
.sbe-vd-picked{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid var(--line)}
.sbe-vd-strip{display:flex;flex:none}
.sbe-vd-strip>span{position:relative;width:46px;height:30px;margin-left:-10px;border-radius:6px;overflow:hidden;border:2px solid #fff;background:#e9e6df;box-shadow:0 1px 3px rgba(0,0,0,.15)}
.sbe-vd-strip>span:first-child{margin-left:0}
.sbe-vd-strip img{width:100%;height:100%;object-fit:cover;display:block}
.sbe-vd-strip i{position:absolute;right:2px;bottom:1px;font-size:9px;font-style:normal;font-weight:700;color:#fff;text-shadow:0 1px 2px #000}
.sbe-vd-strip em{align-self:center;margin-left:6px;font-size:11.5px;font-style:normal;color:var(--mute)}
.sbe-vd-pickedtxt{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;min-width:0}
.sbe-post-preview .sbe-vd-pickedtxt b{font-size:13px;font-weight:600;color:var(--ink)}
.sbe-vd-pickedtxt .sbe-link{margin:0}
.sbe-vd-nopick{display:flex;align-items:center;gap:8px;padding:12px;border:1.5px dashed #d5d0c5;border-radius:12px;color:var(--mute);font-size:12.5px}
.sbe-vid-picked{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.sbe-vid-picked li{display:flex;align-items:center;gap:8px}
.sbe-vid-picked img,.sbe-vid-noimg{width:56px;height:32px;flex:none;border-radius:6px;object-fit:cover;background:#e9e6df}
.sbe-vid-picked input{flex:1;min-width:0}
.sbe-vd-dests{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,140px),1fr));gap:10px}
.sbe .sbe-vd-dest{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:10px;border:1.5px solid var(--line);border-radius:14px;background:#fff;color:var(--ink);text-align:left;cursor:pointer;transition:border-color .15s,box-shadow .15s}
.sbe .sbe-vd-dest:hover{border-color:#1d1c1a55}
.sbe .sbe-vd-dest.on{border-color:var(--violet);box-shadow:0 0 0 3px #6a5ad826}
.sbe-vd-dest strong{font-size:13px;font-weight:600}
.sbe-vd-dest small{font-size:11.5px;line-height:1.35;color:var(--mute)}
.sbe-vd-art{display:block}
.sbe-vd-art>span{height:78px}
.sbe-vd-tick{position:absolute;top:8px;right:8px;width:20px;height:20px;border-radius:50%;border:1.5px solid #cfcac0;background:#fff;color:transparent;display:flex;align-items:center;justify-content:center}
.sbe-vd-dest.on .sbe-vd-tick{border-color:var(--violet);background:var(--violet);color:#fff}
.sbe-vd-art-shorts{display:flex;gap:6px;align-items:center;justify-content:center;padding:6px;border-radius:8px;background:#26241f}
.sbe-vd-art-shorts i{width:28px;height:100%;border-radius:5px;background:#4a4740 center/cover no-repeat}
.sbe-vd-art-shorts i:first-child{background-color:#6a5ad8}
.sbe-vd-art-ad{display:flex;flex-direction:column;gap:5px;padding:7px;border-radius:8px;background:#f3f1ec}
.sbe-vd-art-ad .top{height:14px;border-radius:4px;background:#6a5ad8}
.sbe-vd-art-ad>span{flex:1;display:grid;grid-template-columns:1fr 30%;gap:5px}
.sbe-vd-art-ad .txt{border-radius:4px;background:repeating-linear-gradient(#d9d5cc 0 5px,transparent 5px 10px)}
.sbe-vd-art-ad .side{border-radius:4px;background:#6a5ad8}
.sbe-vd-opts{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;background:#fff;border:1px solid var(--line)}
.sbe-post-preview .sbe-vd-opts>b{font-size:12.5px;font-weight:600;color:var(--ink)}
.sbe-vd-chips,.sbe-vd-seg{display:flex;flex-wrap:wrap;gap:6px}
.sbe-vd-seg{align-items:center}
.sbe .sbe-vd-chip{padding:6px 12px;border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);font-size:12px;cursor:pointer;transition:background .15s,border-color .15s}
.sbe .sbe-vd-chip:hover{border-color:#1d1c1a55}
.sbe .sbe-vd-chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.sbe-vd-chip em{font-style:normal;opacity:.7}
.sbe-vd-admap{display:flex;flex-direction:column;gap:6px;padding:10px;border:1px solid var(--line);border-radius:10px;background:#faf9f6}
.sbe-vd-admap .head{height:12px;border-radius:4px;background:#dedad2}
.sbe-vd-admap .body{display:grid;grid-template-columns:1fr 34%;gap:8px;align-items:start}
.sbe-vd-admap .txt{display:flex;flex-direction:column;gap:6px;padding-top:4px}
.sbe-vd-admap .txt i{display:block;height:6px;border-radius:3px;background:#e2ded5}
.sbe-vd-admap .side{display:flex;flex-direction:column;gap:6px}
.sbe .sbe-vd-admap .sbe-vd-chip{border-radius:6px;border-style:dashed;background:#f1eee8;color:var(--mute);font-size:11px;padding:0}
.sbe .sbe-vd-admap>.sbe-vd-chip{height:30px}
.sbe .sbe-vd-admap .side .sbe-vd-chip{height:40px}
.sbe .sbe-vd-admap .sbe-vd-chip.on{border-style:solid;border-color:var(--violet);background:#6a5ad8;color:#fff}
.sbe-vd-done{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:8px 4px}
.sbe-vd-doneico{width:44px;height:44px;border-radius:50%;background:#1f6b3a;color:#fff;display:flex;align-items:center;justify-content:center}
.sbe-post-preview .sbe-vd-done>b{font-size:16px;font-weight:600;color:var(--ink)}
.sbe-vd-done ul{margin:0;padding:0 0 0 18px;display:flex;flex-direction:column;gap:4px;font-size:13px}
.sbe-vd-modes{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap}
.sbe .sbe-vd-modes button{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border:1.5px solid var(--line);border-radius:10px;background:#fff;color:var(--mute);font-size:13px;font-weight:500;cursor:pointer}
.sbe .sbe-vd-modes button.on{border-color:var(--ink);background:var(--ink);color:#fff}
.sbe-vid-where{font-size:11px;line-height:1.35;color:#1f6b3a;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sbe-vd-more{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0 4px;color:var(--mute)}
.sbe-vd-bot{display:contents}
.sbe-vd-howto{margin:0;padding:12px 14px 12px 30px;border-radius:12px;background:#f6f4ef;display:flex;flex-direction:column;gap:5px;font-size:12.5px;line-height:1.45;color:#4a4740}
.sbe-vd-h{font-size:13px;font-weight:600}
.sbe-vd-rules{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.sbe-vd-rules li{position:relative;display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:1px solid var(--line);border-left:4px solid var(--violet);border-radius:12px;background:#fff}
.sbe-vd-rules li.off{border-left-color:#cfcac0;opacity:.75}
.sbe-vd-rules p{margin:0;font-size:13px;line-height:1.5}
.sbe-vd-rules small{font-size:11px;color:var(--mute)}
.sbe-vd-paused{position:absolute;top:10px;right:12px;padding:2px 8px;border-radius:999px;background:#eeebe4;color:var(--mute);font-size:10.5px;font-style:normal;font-weight:600}
.sbe-vd-last{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;background:#eef7f1;font-size:12.5px}
.sbe-vd-last ul{margin:0;padding-left:18px}
.sbe-vd-choice{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.sbe .sbe-vd-choice button{display:flex;flex-direction:column;gap:3px;padding:10px;border:1.5px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);text-align:left;cursor:pointer}
.sbe .sbe-vd-choice button.on{border-color:var(--violet);box-shadow:0 0 0 3px #6a5ad826}
.sbe-vd-choice strong{font-size:12.5px;font-weight:600}
.sbe-vd-choice small{font-size:11px;line-height:1.35;color:var(--mute)}
.sbe-vd-preview{padding:12px 14px;border-radius:12px;background:#ebe8f8;font-size:13px;line-height:1.5;color:#2d2670}
.sbe-post-preview .sbe-vd-preview b{font-size:inherit;font-weight:600;color:inherit}
.sbe-vid-side>.sbe-btn{justify-content:center}
.sbe-videodialog footer{align-items:center}
.sbe-vd-summary{margin-right:auto;min-width:0;font-size:12.5px;color:var(--ink);line-height:1.4}
.sbe-vd-summary b{font-weight:600}
.sbe-vd-missing{color:var(--mute)}
@container (max-width:760px){.sbe-modal-area .sbe-videodialog .body{grid-template-columns:1fr;grid-template-rows:none;grid-auto-rows:max-content;align-content:start;overflow:auto}.sbe-modal-area .sbe-videodialog .sbe-vid-pick,.sbe-modal-area .sbe-videodialog .sbe-vid-side{overflow:visible}.sbe-vd-dests{grid-template-columns:repeat(auto-fill,minmax(min(100%,140px),1fr))}}

/* ---------- Modo manutenção: switch no topo (cinza desligado, azul ligado), modal com prévia e aviso azul ---------- */
.sbe-maint{display:flex;flex-shrink:0;align-items:center;gap:2px}
.sbe .sbe-sync{display:flex;flex-shrink:0;align-items:center;gap:7px;padding:6px 13px 6px 11px;border:1px solid var(--field);border-radius:999px;background:#fff;color:var(--ink);font-size:13px;font-weight:500;white-space:nowrap}
.sbe .sbe-sync:hover:not(:disabled){background:var(--chip)}
.sbe .sbe-sync:disabled{color:var(--mute);cursor:progress}
.sbe-spin{animation:sbe-spin 1s linear infinite}
.sbe .sbe-mswitch{display:flex;align-items:center;gap:8px;padding:5px 12px 5px 6px;border:1px solid var(--field);border-radius:999px;background:#fff;color:var(--ink);font-size:13px;font-weight:500;white-space:nowrap}
.sbe-mswitch .track{flex:none;display:flex;width:36px;height:20px;padding:2px;border-radius:999px;background:#c5c9d0;transition:background-color .18s}
.sbe-mswitch .track span{width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .18s}
.sbe .sbe-mswitch.on{border-color:#bfd3fb;background:#eff5ff;color:#1d4ed8}
.sbe-mswitch.on .track{background:#2563eb}
.sbe-mswitch.on .track span{transform:translateX(16px)}
.sbe .sbe-mswitch:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
.sbe-phone .sbe-mswitch,.sbe .sbe-top .sbe-mswitch:not(:has(span+span)){padding:5px 6px}
@media (prefers-reduced-motion:reduce){.sbe-mswitch .track,.sbe-mswitch .track span{transition:none}}
.sbe-maint-banner{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#eff5ff;border-bottom-color:#bfd3fb;color:#1e3a8a}
.sbe .sbe-maint-banner .sbe-link{flex:none;color:#1d4ed8;font-weight:500}
.sbe-phone .sbe-tools,.sbe-phone .sbe-maint .sbe-ibtn{display:none}
.sbe-phone .sbe-tools.sbe-tools-bar{display:flex}
.sbe-phone .sbe-lime{padding:7px 10px}
.sbe-dialog.sbe-maintdlg{width:min(620px,100%);max-height:calc(100vh - 32px)}
.sbe-maint-body{flex:1 1 auto;min-height:0;overflow:auto;padding:8px 20px 4px;display:flex;flex-direction:column;gap:14px}
.sbe-maint-body textarea{resize:vertical;min-height:58px;font-size:14px}
.sbe-maint-count{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--mute)}
.sbe-maint-preview{display:flex;flex-direction:column;gap:6px}
.sbe-maint-preview b{font-size:12px;font-weight:500;color:var(--mute)}
.sbe-maint-frame{position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;border:1px solid var(--line);border-radius:12px;background:#fff}
.sbe-maint-frame iframe{position:absolute;top:0;left:0;width:960px;height:600px;border:0;transform-origin:0 0;pointer-events:none}
.sbe .sbe-maint-go{display:flex;align-items:center;gap:6px;padding:8px 16px;border:0;border-radius:999px;background:#2563eb;color:#fff;font-size:13px;font-weight:600}
.sbe .sbe-maint-go:hover:not(:disabled){background:#1d4ed8}

/* ---------- "Ajustar imagem" (Novo post): proporção, zoom e o que fica, antes de enviar ---------- */
.sbe-adnum{display:inline-flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap;color:var(--mute)}
.sbe-adnum input{width:48px;height:28px;border:1px solid var(--line2);border-radius:8px;padding:0 6px;font:inherit;color:var(--ink);background:#fff}
.sbl-ad{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:52px}
.sbl-ad i{display:block;width:28px;height:23px;border:1.4px dashed #6a5ad8;border-radius:4px;background:rgba(106,90,216,.14)}
.sbl-ad b{display:block;width:100%;height:4px;border-radius:2px;background:#cfccd8}
.sbl-ad-banner i,.sbl-ad-text i{width:100%;height:14px}
.sbl-soc{display:flex;align-items:center;justify-content:center;gap:5px}
.sbl-soc i{display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;color:#2b2a33;border:1.4px solid #2b2a33}
.sbl-soc-filled i,.sbl-soc-square i{border:0;background:var(--soc-brand);color:var(--soc-on)}
.sbl-soc-square i{border-radius:24%}
.sbl-soc-solid i{border:0;background:#6a5ad8;color:#fff}
.sbl-soc-plain i{border:0}
.sbl-soc-one i{width:40px;height:40px;border:0;background:var(--soc-brand);color:var(--soc-on)}
.sbl-wa{display:flex;align-items:center;justify-content:center;gap:5px;height:28px;padding:0 9px 0 7px;border-radius:999px;background:#25d366;color:#fff;box-shadow:0 3px 8px rgba(0,0,0,.18)}
.sbl-wa i{display:block;width:22px;height:4px;border-radius:2px;background:#fff}
.sbl-wa-round{width:38px;height:38px;padding:0}
/* Miniaturas dos modelos da página de links: um celular com o fundo, a foto e três botões do modelo. */
.sbl-lt{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;width:34px;height:56px;padding:6px 4px 0;overflow:hidden;border:1.5px solid #1d1b2e;border-radius:7px;background:var(--lt-bg)}
.sbl-lt>b{flex:none;width:11px;height:11px;margin-bottom:2px;border-radius:50%;background:var(--lt-av,#c9bdb2);border:1px solid var(--lt-ring,transparent)}
.sbl-lt>i{display:block;width:100%;height:6px;border-radius:var(--lt-r,3px);background:var(--lt-btn);border:1px solid var(--lt-bd,transparent);box-shadow:var(--lt-sh,none)}
.sbl-lt>i.hl{background:var(--lt-hl)}
.sbl-lt.card{padding:9px 3px 0;background:var(--lt-bg)}
.sbl-lt.card>span{display:flex;flex-direction:column;align-items:center;gap:3px;width:100%;height:100%;padding:4px 3px;border-radius:5px 5px 0 0;background:var(--lt-card)}
.sbl-lt.card>span>b{width:9px;height:9px;border-radius:50%;background:var(--lt-av,#c9bdb2)}
.sbl-lt.card>span>i{display:block;width:100%;height:5px;border-radius:3px;background:var(--lt-btn)}
.sbl-lt.card>span>i.hl{background:var(--lt-hl)}
.sbl-lt.banner{gap:3px;padding-top:5px;background:radial-gradient(ellipse 90% 30% at 50% 0%,var(--lt-glow),transparent 80%),var(--lt-bg)}
.sbl-lt.banner.grid{background:radial-gradient(ellipse 90% 30% at 50% 0%,var(--lt-glow),transparent 80%),linear-gradient(rgba(255,255,255,.08) 1px,transparent 1px) 0 0/6px 6px,linear-gradient(90deg,rgba(255,255,255,.08) 1px,transparent 1px) 0 0/6px 6px,var(--lt-bg)}
.sbl-lt.banner>em{display:block;width:80%;height:7px;margin-bottom:2px;border-radius:1px;background:linear-gradient(90deg,#fff 55%,#ff2d78 55%)}
.sbl-lt.banner>i{height:11px;border-radius:3px;background:linear-gradient(90deg,#2b1030,#6b1c4c 60%,#24242c);border:1px solid #2a2a35}
.sbl-lt.banner>i.hl{border-color:#fff}
.sbl-lt.cover>b{width:100%;height:16px;margin:-6px -4px 2px;border:0;border-radius:0;background:linear-gradient(#b89b84,var(--lt-bg-solid,#f5eee7))}
.sbe-dialog.sbe-postdone{width:min(460px,100%)}
.sbe-postdone-body{padding:4px 20px 8px;display:flex;flex-direction:column;gap:10px}
.sbe .sbe-postdone-body input{width:100%;font-size:13px}
.sbe-postdone-actions{display:flex;flex-wrap:wrap;gap:8px}
.sbe .sbe-postdone-actions .sbe-btn{flex:1 1 180px;justify-content:center;gap:6px;height:40px}
.sbe-postdone-progress{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}
.sbe-postdone-progresshead{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:13px}
.sbe-postdone-progresshead b{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.sbe-postdone-bar{position:relative;display:block;height:8px;overflow:hidden;border-radius:999px;background:var(--chip)}
.sbe-postdone-bar i{position:absolute;inset:0 auto 0 0;border-radius:999px;background:var(--violet);transition:width .2s linear}
.sbe .sbe-postdone-progress .sbe-btn{justify-content:center;gap:6px;height:40px}
.sbe-postdone-error{font-size:12.5px;color:var(--danger)}
.sbe-share{flex-shrink:0;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 12px;border-bottom:1px solid var(--line2);background:#f4f2fd}
.sbe-share-title{font-size:12px;font-weight:600;color:var(--violet);margin-right:2px}
.sbe .sbe-share .sbe-btn{padding:5px 10px;height:30px;text-decoration:none;color:var(--ink)}
.sbe .sbe-share .sbe-btn:disabled{opacity:.45;cursor:not-allowed}
.sbe .sbe-share .sbe-share-wa{background:#25d366;border-color:#25d366;color:#fff;font-weight:500}
.sbe .sbe-share .sbe-share-wa:hover{background:#1ebe5a;border-color:#1ebe5a}
.sbe-share-msg{flex:1 1 240px;min-width:0;font-size:12px;color:var(--mute)}
.sbe-share-msg>span{display:block;line-height:1.45}
.sbe-share-msg>.sbe-share-pub{display:flex;align-items:center;gap:6px;color:var(--violet);font-weight:600;font-variant-numeric:tabular-nums}
.sbe-share-msg>span>svg{display:inline-block;vertical-align:-3px;margin-right:4px}
.sbe-share-msg .ok{color:#2f7a3c}
.sbe-share-msg .warn{color:#8a5a00}
.sbe-share-msg .sbe-link{margin-left:4px;color:var(--violet);font-weight:500}
.sbe-share-msg a{color:var(--violet)}
.sbe .sbe-share-manual textarea{width:min(320px,100%);height:28px;padding:4px 8px;font-size:12px;resize:none}
.sbe-dialog.sbe-cropdlg{width:min(720px,100%);max-height:calc(100vh - 32px)}
.sbe-crop-body{flex:1 1 auto;min-height:0;overflow:auto;padding:8px 20px 4px;display:flex;flex-direction:column;align-items:center;gap:12px}
.sbe-crop-aspects{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
.sbe .sbe-crop-aspects button{padding:6px 12px;border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);font-size:12.5px}
.sbe .sbe-crop-aspects button.on{background:var(--ink);border-color:var(--ink);color:#fff}
.sbe-crop-stage{flex:none;box-sizing:border-box;width:100%;display:flex;justify-content:center;padding:26px;overflow:hidden;border-radius:12px;background:#ecebe6;cursor:grab;touch-action:none;user-select:none}
.sbe-crop-stage.dragging{cursor:grabbing}
.sbe-crop-box{flex:none;position:relative;max-width:100%;background:#e9e7e1}
.sbe-crop-box img{position:absolute;display:block;max-width:none;max-height:none;margin:0;pointer-events:none}
.sbe-crop-box .sbe-crop-ghost{opacity:.32}
.sbe-crop-win{position:absolute;inset:0;overflow:hidden;border-radius:4px;box-shadow:0 0 0 2px #fff,0 0 0 3px rgba(0,0,0,.35),0 8px 24px rgba(0,0,0,.18)}
.sbe-crop-handle{position:absolute;z-index:2;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:4px;background:#fff;border:2px solid #6a5ad8;box-shadow:0 1px 4px rgba(0,0,0,.3);touch-action:none}
.sbe-crop-handle::after{content:"";position:absolute;inset:-10px}
.sbe-crop-handle.nw,.sbe-crop-handle.se{cursor:nwse-resize}
.sbe-crop-handle.ne,.sbe-crop-handle.sw{cursor:nesw-resize}
.sbe-crop-zoom.center{justify-content:center}
.sbe-crop-mocks{flex:none;width:100%;display:flex;flex-direction:column;gap:6px}
.sbe-crop-mocks>b{font-size:12.5px;font-weight:600;color:var(--ink);text-align:center}
.sbe-crop-mocks>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));align-items:start;gap:12px}
.sbe .sbe-crop-mocks button{display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:8px;border:1px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);text-align:left;cursor:pointer}
.sbe .sbe-crop-mocks button.on{border-color:#6a5ad8;box-shadow:0 0 0 2px rgba(106,90,216,.25)}
.sbe-crop-mocks strong{font-size:12.5px;font-weight:600}
.sbe-crop-mocks small{font-size:11.5px;color:var(--mute)}
.sbe-crop-mocks img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
.sbe-cm-full{position:relative;display:block;width:100%;overflow:hidden;border-radius:8px;background:#3a3833}
.sbe-cm-full::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,0) 60%)}
.sbe-cm-full b{position:absolute;z-index:1;left:10px;right:10px;bottom:8px;color:#fff;font-size:13px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sbe-cm-row{display:flex;gap:10px;align-items:center;padding:8px;border-radius:8px;background:#f3f1ec}
.sbe-cm-row>i{flex:none;display:block;width:42%;overflow:hidden;border-radius:6px;background:#c9c5bc}
.sbe-cm-row>span{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}
.sbe-cm-row b{font-size:12.5px;line-height:1.25;color:#b3261e;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.sbe-cm-row em{display:block;height:5px;border-radius:3px;background:#d9d5cc}
.sbe-cm-row em+em{width:70%}
.sbe-crop-zoom{flex:none;display:flex;align-items:center;gap:8px;width:min(100%,440px)}
.sbe .sbe-crop-zoom input[type=range]{flex:1;width:auto;min-width:80px;accent-color:#6a5ad8}
.sbe-crop-zoom .sbe-btn{flex:none;justify-content:center;min-width:32px;height:32px;padding:0 10px}
.sbe-crop-info{font-size:12.5px;color:var(--mute);text-align:center}
.sbe .sbe-crop-aspects button.used{border-color:#6a5ad8;color:#4c3fb3}
.sbe-crop-title{font-size:12.5px;font-weight:600;color:var(--ink)}
.sbe .sbe-crop-aspects button.card{display:flex;flex-direction:column;align-items:center;gap:1px;padding:7px 14px;border-radius:12px;line-height:1.2}
.sbe .sbe-crop-aspects button.card small{font-size:11px;opacity:.75}
.sbe .sbe-crop-aspects button.card.on{background:#6a5ad8;border-color:#6a5ad8;color:#fff}
.sbe .sbe-crop-aspects button.used.on{background:#6a5ad8;border-color:#6a5ad8;color:#fff}
.sbe-crop-slots{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12.5px;color:var(--mute);text-align:center}
.sbe-crop-slots b{color:#4c3fb3;font-weight:600}
.sbe-crop-slots li.head{font-size:12px;color:var(--mute)}
.sbe-crop-cards{flex:none;width:100%;display:flex;flex-direction:column;gap:6px}
.sbe-crop-cards>b{font-size:12px;font-weight:500;color:var(--mute);text-align:center}
.sbe-crop-cards>div{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
.sbe-crop-cards figure{margin:0;display:flex;flex-direction:column;gap:4px;width:150px}
.sbe-crop-cards figure span{display:block;width:100%;overflow:hidden;border-radius:6px;background:#e9e7e1;box-shadow:0 0 0 1px rgba(0,0,0,.1)}
.sbe-crop-cards figure img{display:block;width:100%;height:100%;object-fit:cover}
.sbe-crop-cards figcaption{font-size:11px;line-height:1.3;color:var(--mute);text-align:center}

/* ---------- Responsivo: gavetas (tablet) e celular. A classe vem do SiteEditor pela largura do editor. ---------- */
.sbe{height:calc(100dvh - 4rem)}
.sbe-overlay .sbe-panel-card,.sbe-phone .sbe-panel-card{position:absolute;top:0;bottom:0;z-index:40;width:min(340px,calc(100% - 48px))!important;opacity:1;box-shadow:0 12px 40px rgba(30,28,24,.22);transition:transform .26s cubic-bezier(.2,.8,.2,1),visibility .26s}
.sbe-overlay .sbe-left,.sbe-phone .sbe-left{left:0;border-right:1px solid var(--line)}
.sbe-overlay .sbe-right,.sbe-phone .sbe-right{right:0;border-left:1px solid var(--line)}
.sbe-overlay .sbe-leftmain,.sbe-overlay .sbe-right>*,.sbe-phone .sbe-leftmain,.sbe-phone .sbe-right>*{min-width:0}
.sbe-overlay .sbe-panel-card.collapsed,.sbe-phone .sbe-panel-card.collapsed{width:min(340px,calc(100% - 48px))!important;opacity:1;visibility:hidden}
.sbe-overlay .sbe-left.collapsed,.sbe-phone .sbe-left.collapsed{transform:translateX(-102%)}
.sbe-overlay .sbe-right.collapsed,.sbe-phone .sbe-right.collapsed{transform:translateX(102%)}
.sbe-scrim{position:absolute;inset:0;z-index:39;background:rgba(29,28,26,.3);animation:sbe-fade-in .2s ease-out}
@media (prefers-reduced-motion:reduce){.sbe-overlay .sbe-panel-card,.sbe-phone .sbe-panel-card{transition:none}}

.sbe-phone{flex-direction:column}
.sbe-phone .sbe-center{flex:1;min-height:0}
.sbe-phone .sbe-panel-card,.sbe-phone .sbe-panel-card.collapsed{width:100%!important;bottom:calc(58px + env(safe-area-inset-bottom,0px));box-shadow:none;border:0}
.sbe-phone .sbe-rail{display:none}
.sbe-phone .sbe-edge{display:none}
.sbe-phonenav{flex:none;display:flex;height:calc(58px + env(safe-area-inset-bottom,0px));padding:0 4px env(safe-area-inset-bottom,0px);background:var(--panel);border-top:1px solid var(--line);z-index:41;position:relative}
.sbe .sbe-phonenav button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:4px 0;border:0;background:transparent;color:var(--mute);font-size:10.5px;font-weight:500;position:relative}
.sbe .sbe-phonenav button.on{color:var(--ink)}
@media (max-width:380px){.sbe .sbe-phonenav button{font-size:9.5px;gap:2px}.sbe .sbe-phonenav{padding-inline:2px}}
.sbe .sbe-phonenav button.on svg{color:var(--violet)}
.sbe .sbe-phonenav button.on::before{content:"";position:absolute;top:0;left:22%;right:22%;height:2px;border-radius:0 0 2px 2px;background:var(--violet)}
.sbe .sbe-phonenav button.dot::after{content:"";position:absolute;top:8px;left:calc(50% + 8px);width:7px;height:7px;border-radius:50%;background:var(--violet)}
.sbe-phone .sbe-top{gap:4px;padding:0 6px}
.sbe-phone .sbe-crumb{flex:0 1 auto;min-width:0}
.sbe-phone .sbe-crumb strong{max-width:30vw}
.sbe-phone .sbe-ads{padding:6px 10px;font-size:12px;gap:6px}
.sbe-phone .sbe-lime{padding:7px 12px}
.sbe-phone .sbe-bar2{padding:4px 8px}
.sbe-phone .sbe-canvas{padding:0 8px 8px}.sbe-phone .sbe-canvas::before{height:8px}
.sbe-phone .sbe-leftfoot{gap:6px;padding:8px}
.sbe-phone .sbe-leftfoot .sbe-btn{padding:8px 4px;font-size:12px;gap:4px}
.sbe .sbe-newpost-fab{position:absolute;right:16px;bottom:calc(58px + env(safe-area-inset-bottom,0px) + 16px);z-index:38;display:flex;align-items:center;gap:6px;padding:12px 18px;border:0;border-radius:999px;background:var(--lime);color:var(--ink);font-size:14px;font-weight:600;box-shadow:0 6px 20px rgba(0,0,0,.22)}
.sbe .sbe-newpost-fab:active{transform:scale(.97)}
.sbe-drawer-open .sbe-newpost-fab{display:none}
.sbe-phone .sbe-toast{top:auto;bottom:72px;max-width:calc(100% - 24px);white-space:normal}
@media (hover:none){.sbl-mine .sbl-del{display:flex}}

/* Tela baixa (celular deitado): o modal ocupa a tela inteira (Modal.tsx); cabeçalho e rodapé mais enxutos. */
@media (max-height:559px){
.sbe-modal-area .sbe-postdialog header{padding:10px 16px 2px}
.sbe-modal-area .sbe-postdialog header h3{font-size:17px;margin:0}
.sbe-modal-area .sbe-postdialog header p{display:none}
.sbe-modal-area .sbe-postdialog .body{padding:8px 16px}
.sbe-modal-area .sbe-postdialog footer{padding:8px 16px calc(8px + env(safe-area-inset-bottom,0px))}
}
/* Modal Anúncios (AdsModal): medidas e cores do protótipo "Anúncios"; o resto vem inline no componente. */
.sbe-modal.sbe-axm-bg{background:rgba(20,19,17,.45);padding:24px;z-index:60}
.sbe-dialog.sbe-axm{width:100%;max-width:1140px;height:min(880px,100%);max-height:100%;background:#faf9f6;border:0;border-radius:16px;box-shadow:0 30px 80px rgba(0,0,0,.25);font:16px/normal Roboto,system-ui,sans-serif;color:#1c1b19;overflow:hidden}
.sbe-axm button:disabled{opacity:1}
.sbe-axm input:focus{border-color:#b9b4a8}
.sbe-axm .sbe-axm-x:hover{background:#efede8!important}
.sbe-axm .sbe-axm-card:hover{border-color:#1c1b19!important}
.sbe-axm .sbe-axm-rm:hover{background:#f1efea!important}
.sbe-axm-posts{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;padding:24px 28px;align-items:start;font-size:13px;line-height:1.4}
.sbe-axm-posts .sbe-post-live-col{display:flex;flex-direction:column;gap:8px;min-width:0;position:sticky;top:0}
.sbe-axm-posts .sbe-post-live{flex:none;height:560px}
@media (max-width:860px){.sbe-axm-grid{grid-template-columns:minmax(0,1fr)!important}.sbe-axm-posts{grid-template-columns:minmax(0,1fr)}}
@media (max-width:639px){.sbe-modal.sbe-axm-bg{padding:0}.sbe-modal .sbe-dialog.sbe-axm{height:100dvh;border-radius:0}}
/* Modais no celular: tela inteira (os do tamanho da área já vêm assim do Modal) ou folha de baixo. */
@media (max-width:639px){
.sbe-modal{padding:0;align-items:flex-end}
.sbe-modal .sbe-dialog{width:100%!important;max-width:100%;max-height:100dvh!important;border-radius:16px 16px 0 0;border-left:0;border-right:0;border-bottom:0}
.sbe-modal-area .sbe-dialog{border-radius:0;border:0}
.sbe-dialog header{padding:16px 16px 6px}
.sbe-dialog footer{padding:12px 16px calc(14px + env(safe-area-inset-bottom,0px))}
.sbe-modal-area .sbe-postdialog header{padding:16px 16px 6px}
.sbe-modal-area .sbe-postdialog header h3{font-size:19px}
.sbe-modal-area .sbe-postdialog .body{padding:12px 16px;gap:18px}
.sbe-modal-area .sbe-postdialog footer{padding:12px 16px calc(14px + env(safe-area-inset-bottom,0px))}
.sbe-adprev-body{padding:8px 16px 4px}
}
`;
