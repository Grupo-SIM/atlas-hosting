import { HEX_RING } from "../model/style.js";
import { DD_CSS } from "./dropdown.js";
import { ebookCss } from "./ebook.js";
import { KIT_CSS } from "./kit.js";
import { LINKTREE_CSS } from "./linktree.js";

/** Tokens de tema → variáveis CSS. Valores vêm do usuário, então só passam sem `;{}<`. */
const safe = (v: string | undefined, fallback: string) =>
  v && !/[;{}<>]/.test(v) ? v : fallback;

export function themeVars(
  theme: Record<string, string>
): Record<string, string> {
  return {
    "--sb-accent": safe(theme.accent, "#5ce1f5"),
    "--sb-bg": safe(theme.bg, "#030712"),
    "--sb-card": safe(theme.card, "#0b1437"),
    "--sb-fg": safe(theme.fg, "#ffffff"),
    "--sb-font-accent": safe(
      theme.fontAccent,
      safe(theme.fontBody, "system-ui, sans-serif")
    ),
    "--sb-font-body": safe(theme.fontBody, "system-ui, sans-serif"),
    "--sb-font-heading": safe(theme.fontHeading, "system-ui, sans-serif"),
    "--sb-muted": safe(theme.muted, "#9fb0d0"),
  };
}

const mobileRules = (scope: string) => `
${scope} .sb-header{flex-wrap:wrap;gap:12px 16px}
${scope} .sb-burger{display:flex;flex-direction:column;justify-content:center;gap:5px;width:26px;height:36px;cursor:pointer;order:0}
${scope} .sb-burger i{display:block;height:3px;width:100%;background:#fff;border-radius:2px}
${scope} .sb-burger i:nth-child(2){width:70%}
${scope} .sb-header .sb-logo{order:1;margin-right:auto}
${scope} .sb-header>.sb-btn{order:2}
${scope} .sb-header .sb-nav{order:3;display:none;flex:0 0 100%;flex-direction:column;gap:14px}
${scope} .sb-burger-input:checked~.sb-nav{display:flex}
${scope} .sb-nav-sub{display:block;position:static;min-width:0;margin:6px 0 0;padding:0 0 0 12px;background:none;border:0;box-shadow:none}
${scope} .sb-nav-sub::before{display:none}
${scope} .sb-nav-item>a i{display:none}
${scope} .sb-hero{background-position:center bottom}
${scope} .sb-hero .sb-btn{display:block;width:100%;text-align:center}
${scope} .sb-stats{flex-direction:column;align-items:center;gap:32px}
/* post em destaque: a imagem em cima e o cartão embaixo; a largura puxada no computador não passa da tela */
${scope} .sb-featured-inner{flex-direction:column;gap:24px}
${scope} .sb-featured-wrap .sb-featured-inner>.sb-card.sb-featured-post{max-width:100%!important}
`;

export const siteCss = `
.sb{position:relative;overflow-x:clip;background:var(--sb-bg);color:var(--sb-fg);font-family:var(--sb-font-body);font-size:18px;line-height:1.4;min-height:100%}
.sb *{box-sizing:border-box}
.sb a{color:inherit;text-decoration:none}
/* popup de vídeo (links com data-sb-video; aberto pelo nav-runtime) */
.sb .sb-vpop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:40px 8px;background:rgba(11,11,11,.8);opacity:0;transition:opacity .15s ease-out}
.sb .sb-vpop.on{opacity:1}
.sb .sb-vpop-stage{position:relative;width:min(900px,100%);aspect-ratio:16/9;background:#000;box-shadow:0 0 8px rgba(0,0,0,.6)}
.sb .sb-vpop-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.sb .sb-vpop-stage.sb-vpop-v{width:min(400px,100%,calc((100vh - 80px)*9/16));aspect-ratio:9/16}
.sb .sb-vpop-stage.sb-vpop-ig{width:min(400px,100%,calc((100vh - 80px)*9/19));aspect-ratio:9/19;background:#fff}
.sb .sb-vpop-stage.sb-vpop-igp{width:min(480px,100%,calc((100vh - 80px)*2/3));aspect-ratio:2/3;background:#fff}
.sb .sb-vpop-close{position:absolute;top:-44px;right:-6px;width:44px;height:44px;padding:0;border:0;background:none;color:#fff;font:28px/44px Arial,sans-serif;cursor:pointer;opacity:.65}
.sb .sb-vpop-close:hover,.sb .sb-vpop-close:focus-visible{opacity:1}
.sb h1,.sb h2,.sb h3,.sb h4{font-family:var(--sb-font-heading);font-weight:600;line-height:1.05;margin:0 0 .4em}
.sb h1{font-size:clamp(2.5rem,4.5vw,4.0625rem)}
.sb h2{font-size:clamp(2.25rem,4.17vw,3.75rem)}
.sb h3{font-size:clamp(1.5rem,2.2vw,2rem);line-height:1.1}
.sb h4{font-size:1.5rem}
.sb p{margin:0 0 1em}
/* Palavra longa sem espaço (link colado, título comprido) quebra a linha em vez de empurrar o layout para o lado, em
   qualquer tela. Menus e botões ficam de fora: lá a palavra não deve ser partida no meio. */
.sb{overflow-wrap:break-word}
.sb :is(h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,dd,td){overflow-wrap:anywhere}
/* Título de post nos cartões (título que é link): até 3 linhas no computador e no tablet, 4 no celular; o resto vira
   "…" e o título inteiro fica no post. Com :where (especificidade zero), o template que já define o próprio display
   do título manda nele. */
:where(.sb) :where(h2,h3,h4,h5):has(> a[href]),:where(.sb) :where(a[href]) :where(h2,h3,h4,h5),:where(.sb) .sb-news-lead-title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}
@media (max-width:640px){:where(.sb) :where(h2,h3,h4,h5):has(> a[href]),:where(.sb) :where(a[href]) :where(h2,h3,h4,h5),:where(.sb) .sb-news-lead-title{-webkit-line-clamp:4;line-clamp:4}}
.sb img{max-width:100%;display:block}
.sb video{max-width:100%;display:block}
.sb .sb-media-embed{display:block;width:100%;max-width:100%;height:auto;border:0;background:#000}
.sb-block{position:relative}
.sb-container{width:min(1400px,100% - 32px);margin-inline:auto;padding-block:56px}
.sb-align-center{text-align:center}
.sb-sub{color:var(--sb-muted);font-size:20px;line-height:1.3}
.sb-img-empty{background:linear-gradient(135deg,#12204f,#0a1230);min-height:120px;width:100%}
.sb-ad{display:block;padding-block:12px}
.sb-ad-wrap{padding-block:0}
.sb-ad-label{display:block;margin-bottom:4px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.6}
.sb-ad>a{display:block}
.sb-ad-box{position:relative;width:100%;overflow:hidden;border-radius:8px;background:rgba(127,127,127,.15)}
.sb-ad-banner .sb-ad-box{aspect-ratio:970/150}
.sb-ad-side .sb-ad-box{aspect-ratio:300/600}
.sb-ad-square .sb-ad-box{aspect-ratio:300/250}
.sb-ad-item{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .6s ease;pointer-events:none}
.sb-ad-item.on{opacity:1}
.sb-ad-bar{position:absolute;left:8px;right:8px;bottom:6px;z-index:2;display:flex;gap:4px;pointer-events:none}
.sb-ad-bar i{flex:1;height:3px;border-radius:3px;background:rgba(255,255,255,.45);box-shadow:0 0 3px rgba(0,0,0,.35);overflow:hidden}
.sb-ad-bar i::after{content:"";display:block;width:0;height:100%;background:#fff}
.sb-ad-bar i.done::after{width:100%}
.sb-ad-bar i.run::after{animation:sb-ad-fill var(--sb-ad-d,6s) linear forwards}
@keyframes sb-ad-fill{to{width:100%}}
.sb-ad-a.on{pointer-events:auto}
.sb-ad-a>img,.sb-ad-a>video{display:block;width:100%;height:100%;object-fit:cover}
.sb-ad-embed{display:block;overflow:hidden;background:#000;container-type:size}
.sb-ad-a>.sb-ad-embed{position:absolute;inset:0}
.sb-ad-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}
.sb-ad-embed.fill iframe{inset:auto;top:50%;left:50%;width:max(100cqw,177.78cqh);height:max(100cqh,56.25cqw);transform:translate(-50%,-50%)}
.sb-ad-embed>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sb-ad-item.on.sb-ad-embed.play iframe,.sb-ad-a.on .sb-ad-embed.play iframe{pointer-events:auto}
.sb-ad-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;text-align:center;font-size:14px;opacity:.6;border:2px dashed currentColor;border-radius:8px}
.sb-news-sidecol{display:flex;flex-direction:column;gap:16px;min-width:0}
.sb-news-sidecol[data-ads="2"] .sb-ad-side .sb-ad-box{aspect-ratio:1}
.sb-news-sidecol[data-ads="3"] .sb-ad-side .sb-ad-box{aspect-ratio:300/250}
.sb-news-sidecol[data-ads] .sb-ad-tall .sb-ad-box{aspect-ratio:300/600}
.sb-news-sidecol .sb-ad{padding-block:0}
.sb-news-sideads-in{display:flex;flex-direction:column;gap:16px}
.sb-news-sidead[data-extra]{display:none}
.sb-adspace{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;padding:12px 16px}
.sb-adspace-i{flex:0 1 300px;min-width:0}
.sb-adspace .sb-ad{padding-block:0}
.sb-adspace .sb-ad-side .sb-ad-box{aspect-ratio:300/250}
.sb-adspace .sb-ad-tall .sb-ad-box{aspect-ratio:300/600}
.sb-adspace-more{display:none}
.sb-adspace .sb-ad-box:has(>.sb-ad-ph),.sb-adflow .sb-ad-box:has(>.sb-ad-ph){background:#eceaf6;color:#2b2a33}
.sb-free>.sb-block>.sb-adspace,.sb-sec-col>.sb-block>.sb-adspace{flex-direction:column;flex-wrap:nowrap;align-items:center;padding:0}
.sb-free>.sb-block>.sb-adspace .sb-adspace-i,.sb-sec-col>.sb-block>.sb-adspace .sb-adspace-i{flex:none;width:min(100%,300px)}
.sb-adflow .sb-ad{padding-block:0}
.sb-adflow-i+.sb-adflow-i{display:none}
.sb-free .sb-ad-wrap{width:100%}
@media (min-width:861px){
.sb-free>.sb-block>.sb-adspace .sb-adspace-i{width:100%}
.sb-free>.sb-block>.sb-adspace-snug>.sb-adspace-i{width:86%}
.sb-free-grow{pointer-events:none}
.sb-free-grow .sb-ad{pointer-events:auto}
.sb-block>.sb-adspace[data-grow]{max-height:274px;overflow:hidden}
.sb-block>.sb-adspace[data-grow]:has(.sb-ad-tall){max-height:624px}
.sb-adspace[data-grow] .sb-adspace-more,.sb-adspace[data-grow] .sb-adspace-in{display:contents}
.sb-free-grow:not([data-sb-seated])>.sb-block,.sb-sec-col:has(>.sb-block>.sb-adspace[data-grow]){height:100%;display:flex;flex-direction:column}
.sb-sec-col>.sb-block:has(>.sb-adspace[data-grow]){flex:1 1 auto;display:flex;flex-direction:column}
.sb-free>.sb-block>.sb-adspace[data-grow],.sb-sec-col>.sb-block>.sb-adspace[data-grow]{flex:1 1 auto;max-height:none;overflow:visible}
.sb-free>.sb-block>.sb-adspace[data-grow] .sb-adspace-more,.sb-sec-col>.sb-block>.sb-adspace[data-grow] .sb-adspace-more{display:block;flex:1 1 0;min-height:0;width:100%;position:relative}
.sb-free>.sb-block>.sb-adspace[data-grow] .sb-adspace-in,.sb-sec-col>.sb-block>.sb-adspace[data-grow] .sb-adspace-in{position:absolute;inset:0;display:flex;flex-direction:column;flex-wrap:wrap;align-content:flex-start;gap:16px 64px;overflow:hidden}
.sb-adspace[data-grow] .sb-adspace-in::before{content:"";width:100%;height:0;margin-bottom:-16px}
.sb-sec-col>.sb-block>.sb-adspace[data-grow] .sb-adspace-in{align-content:center}
.sb-free[data-sb-seated]>.sb-block>.sb-adspace[data-grow] .sb-adspace-more{display:none}
}
.sb-colpage-head{display:flex;align-items:center;gap:24px;margin-bottom:40px}
.sb-colpage-photo{width:112px;height:112px;flex:none;border-radius:50%;object-fit:cover;overflow:hidden;min-height:0}
.sb-colpage-name{margin:0 0 8px;font-size:clamp(1.6rem,3vw,2.2rem);line-height:1.1}
.sb-colpage-bio{margin:0;max-width:720px;color:var(--sb-muted);font-size:17px;line-height:1.5}
.sb-colpage-body{display:flex;align-items:flex-start;gap:32px}
.sb-colpage-ad{flex:0 0 300px;position:sticky;top:24px}
.sb-colpage-ad:empty{display:none}
.sb-colpage-ad .sb-ad{padding-block:0}
.sb-colpage-main{flex:1;min-width:0}
.sb-colpage-list{margin:0;padding:0;list-style:none}
.sb-colpage-list li{border-bottom:1px solid color-mix(in srgb,var(--sb-fg) 12%,transparent)}
.sb-colpage-list li:first-child{border-top:1px solid color-mix(in srgb,var(--sb-fg) 12%,transparent)}
.sb-colpage-list a{display:flex;flex-direction:column;gap:6px;padding:18px 4px;color:inherit;text-decoration:none}
.sb-colpage-list strong{font-size:19px;line-height:1.3}
.sb-colpage-list a:hover strong{color:var(--sb-accent)}
.sb-colpage-list small{color:var(--sb-muted);font-size:13px}
.sb-colpage-empty{margin:0;padding:24px;border:2px dashed color-mix(in srgb,var(--sb-fg) 20%,transparent);border-radius:8px;text-align:center;color:var(--sb-muted)}
.sb-colpage-more{display:inline-block;margin-top:20px;color:var(--sb-accent);font-weight:700;text-decoration:none}
@media (max-width:1100px){.sb-colpage-body{flex-wrap:wrap}.sb-colpage-main{flex:1 1 100%;order:-1}.sb-colpage-ad{position:static;flex:1 1 260px;max-width:300px;margin-inline:auto}}
@media (max-width:600px){.sb-colpage-head{flex-direction:column;text-align:center}.sb-colpage-photo{width:96px;height:96px}}
.sb-ad-more{border:2px dashed rgba(127,127,127,.5);border-radius:8px;padding:12px;text-align:center;font-size:13px;line-height:1.35;opacity:.75}
.sb-btn{display:inline-block;border:0;border-radius:6px;padding:10px 22px;font-weight:600;font-size:16px;cursor:pointer;font-family:var(--sb-font-heading)}
.sb-btn-lg{font-size:24px;padding:14px 26px}
.sb-btn-primary{background:linear-gradient(90deg,#5ce1f5,#b6f0ff);color:#04101f!important}
.sb-btn-wide{display:block;width:min(280px,100%);margin:0 auto;background:#1d4852;color:#fff!important;border-radius:16px;padding:16px 20px;font-weight:500;text-align:center}
.sb-btn-light{background:#d8f6ff;color:#04101f!important}
.sb-link{color:var(--sb-accent)!important;font-size:16px;font-weight:600;font-family:var(--sb-font-heading)}
.sb-tag{display:inline-block;background:#e8eefc;color:#04101f;border-radius:999px;padding:2px 12px;font-size:16px;font-weight:600;font-family:var(--sb-font-heading);margin-bottom:8px}
.sb-block[data-block-type=header]{position:absolute;left:0;right:0;top:0;z-index:10}
.sb:not(:has(main>.sb-block:first-child .sb-hero)) main{padding-top:96px}
.sb-header{padding-top:24px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.sb-logo{display:flex;align-items:center;gap:8px}
.sb-logo img{height:84px;width:auto}
.sb-header.sb-container{width:min(1400px,100% - 32px);padding-inline:16px}
.sb-prose main .sb-container{width:min(1140px,100% - 32px)}
.sb-inline-link{color:var(--sb-accent);text-decoration:underline;text-underline-offset:3px}
.sb-text strong{color:#fff}
.sb-burger,.sb-burger-input,.sb-burger-backdrop,.sb-header-search,.sb-header-title{display:none}
.sb-burger-input:focus-visible+.sb-burger{outline:2px solid var(--sb-accent)}
.sb-nav{position:relative;display:flex;gap:20px;background:#0a1230;border:1px solid #1c2c66;border-radius:8px;padding:8px 14px;font-size:14px;text-transform:uppercase;color:var(--sb-accent)}
.sb-nav-item{position:relative}
.sb-nav-item>a{display:flex;align-items:center;gap:8px;padding-block:2px}
.sb-nav-item>a i{width:0;height:0;border:4px solid transparent;border-top-color:currentColor;border-bottom:0;opacity:.6}
.sb-nav-sub{display:none;position:absolute;top:100%;left:-14px;z-index:20;min-width:230px;margin-top:14px;padding:6px;background:#06122b;border:1px solid #14234f;border-radius:12px;box-shadow:0 14px 30px rgba(0,0,0,.5)}
.sb-nav-sub::before{content:"";position:absolute;inset:-16px 0 auto 0;height:16px}
.sb-nav-item.has-sub:hover .sb-nav-sub,.sb-nav-item.has-sub:focus-within .sb-nav-sub{display:block}
.sb-nav-sub a{display:block;padding:12px 14px;border-radius:8px;color:#fff;font-size:14px;text-transform:uppercase;white-space:nowrap}
.sb-nav-sub a:hover{background:#14275f;color:var(--sb-accent)}
.sb-hero{position:relative;background-size:cover;background-position:center;min-height:100vh;display:flex;align-items:center}
.sb-hero::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,7,18,.78) 0%,rgba(3,7,18,.35) 55%,rgba(3,7,18,.15) 100%),linear-gradient(180deg,transparent 60%,var(--sb-bg) 100%)}
.sb-hero .sb-container{position:relative}
.sb-hero h1{max-width:766px;font-size:clamp(1.75rem,2.8vw,2.5rem);font-weight:600;line-height:1}
.sb-grid{display:grid;gap:16px;margin-block:16px}
.sb-grid-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.sb-card{background:linear-gradient(180deg,var(--sb-card),#050a1c);border-radius:14px;overflow:hidden}
.sb-card-body{padding:14px 16px 18px}
.sb-card-body h3{font-size:clamp(1.25rem,1.6vw,1.5rem)}
.sb-card-body p{color:var(--sb-muted);font-size:16px}
.sb-post-card img,.sb-post-card .sb-img-empty{aspect-ratio:3/2;object-fit:cover;width:100%}
.sb-cat-card{display:flex;flex-direction:column;gap:12px;min-height:482px;padding:16px 32px;font-size:clamp(1.5rem,2.2vw,2rem);font-family:var(--sb-font-heading)}
.sb-cat-card.plain{min-height:0}
.sb-cat-header{display:flex;align-items:center;justify-content:space-between;gap:16px}
.sb-cat-header h1{margin:0}
.sb-cat-search{margin-bottom:8px}
.sb-link-cards{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin-block:16px}
.sb-link-card{flex:0 0 calc((100% - 32px)/3);display:flex;flex-direction:column;overflow:hidden}
.sb-link-card img{width:100%;aspect-ratio:16/10;object-fit:cover}
.sb-link-card .sb-cat-head{padding:14px 18px;font-size:1.15rem;font-family:var(--sb-font-heading)}
.sb-post-thumb{position:relative;display:block}
.sb-post-card.compact .sb-tag{position:absolute;top:12px;right:12px;margin:0;background:var(--sb-accent);text-transform:uppercase;font-size:.65rem;font-weight:700}
.sb-post-card.compact .sb-card-body{padding:18px 22px 20px}
.sb-post-card.compact .sb-link{font-size:.7rem;font-weight:700}
.sb-cat-head{display:flex;justify-content:space-between;gap:12px;font-weight:600;line-height:1.1}
.sb-cat-head b{color:var(--sb-accent);font-size:1rem}
.sb-cat-head svg{flex:none;width:1rem;height:1rem;color:var(--sb-accent)}
.sb-cat-card img,.sb-cat-card .sb-img-empty{width:100%;height:200px;object-fit:contain;min-height:0;margin:auto 0}
.sb-cat-text{color:var(--sb-accent);text-align:right;font-size:18px;line-height:1.4;font-family:var(--sb-font-accent,var(--sb-font-body))}
.sb-video{width:100%;aspect-ratio:16/9;border:0;border-radius:8px}
.sb-channel-video{margin:0;min-width:0}
.sb-channel-video figcaption{margin-top:8px;font-size:15px;color:var(--sb-muted)}
.sb-channel-empty{display:flex;align-items:center;justify-content:center;aspect-ratio:16/9;border:1px dashed currentColor;border-radius:8px;opacity:.5;font-size:15px}
.sb-stats{display:flex;justify-content:space-around;gap:24px;flex-wrap:wrap;background:linear-gradient(180deg,rgba(22,40,101,.85),rgba(5,10,28,.2));border-radius:12px;padding:24px}
.sb-stats strong{display:block;font-size:clamp(2.5rem,4.2vw,3.75rem);font-family:var(--sb-font-heading);line-height:1}
.sb-stats small{font-size:clamp(1.5rem,2.2vw,2rem);margin-left:4px}
.sb-stats span{font-size:16px;font-family:var(--sb-font-heading);font-weight:600}
.sb-row-between{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.sb-feature{display:flex;align-items:flex-end;position:relative;min-height:500px;margin-block:12px}
.sb-feature-tall{min-height:500px;margin:0;align-items:flex-start}
.sb-feature-tall::after{background:linear-gradient(180deg,rgba(3,7,18,.7),transparent 55%)}
.sb-feature img,.sb-feature .sb-img-empty{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sb-feature::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 35%,rgba(3,7,18,.78))}
.sb-feature div{position:relative;z-index:1;padding:24px 32px}
.sb-feature h3{font-size:clamp(1.75rem,2.8vw,2.5rem)}
.sb-feature-tall h3{font-size:clamp(1.5rem,2.2vw,2rem)}
.sb-featured-post{max-width:min(500px,100%);width:100%;padding:24px 32px 32px}
.sb-featured-post h3{display:flex;align-items:center;gap:8px;font-size:clamp(1.25rem,1.8vw,1.75rem)}
.sb-featured-post p{font-family:var(--sb-font-heading);font-weight:600;font-size:clamp(1.15rem,1.5vw,1.375rem);line-height:1.25}
.sb-featured-post h3 i{flex:1;height:0;border-top:2px solid rgba(255,255,255,.5)}
.sb-featured-wrap{position:relative;overflow:hidden;min-height:600px;display:flex;align-items:center;margin-block:24px}
.sb-featured-wrap>img{position:absolute;left:0;width:100%;height:auto;max-width:none}
.sb-featured-wrap>img.w1{top:60px}
.sb-featured-wrap>img.w3{top:125px;z-index:1}
.sb-featured-wrap>img.w2{bottom:100px;z-index:2}
.sb-featured-inner{position:relative;z-index:3;width:100%;display:flex;flex-direction:row-reverse;align-items:center;justify-content:center;gap:clamp(40px,10vw,200px)}
.sb-featured-inner>img{width:clamp(180px,28vw,413px);height:auto}
.sb-heading{position:relative}
.sb-heading>*{position:relative}
.sb-heading.sb-align-left .sb-watermark,.sb-post-header .sb-watermark{left:0;top:0;transform:none;line-height:1}
.sb-heading:has(.sb-watermark){padding-top:clamp(70px,9vw,130px)}
.sb-heading.sb-align-center:has(.sb-watermark){padding-top:20px}
.sb-text.sb-container{padding-block:3px}
.sb-text p{margin:0 0 .6em}
.sb-text-media{margin:1.2em 0}
.sb-text-media img,.sb-text-media video,.sb-text-media iframe{display:block;width:100%;height:auto;border:0;border-radius:8px;background:#000}
.sb-text-media img{background:none}
.sb-text-media.is-tall{max-width:420px;margin-inline:auto}
.sb-text-media.is-center{margin-inline:auto}
.sb-text-media.is-left{margin-right:auto}
.sb-text-media.is-right{margin-left:auto}
@media (max-width:600px){.sb-text-media[style]{width:100%!important}}
.sb-text-media figcaption{margin-top:6px;font-size:.82em;line-height:1.4;opacity:.7}
.sb-metric-title{margin:0 0 14px}
.sb-metric-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.sb-metric-item{display:flex;align-items:center;gap:12px;min-width:0}
.sb-metric-item>div{display:flex;flex-direction:column;gap:3px;min-width:0}
.sb-metric-n{flex:none;min-width:1.3em;font-family:var(--sb-font-heading);font-size:1.7em;font-weight:700;line-height:1;color:var(--sb-accent)}
.sb-metric-img{flex:none;width:88px;aspect-ratio:4/3;border-radius:8px;overflow:hidden;background:var(--sb-card)}
.sb-metric-img img{display:block;width:100%;height:100%;object-fit:cover}
.sb-metric-cat{font-size:.72em;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sb-accent)}
.sb-metric-link{font-weight:600;line-height:1.3;color:inherit;text-decoration:none}
.sb-metric-link:hover{text-decoration:underline}
.sb-metric-note{margin:12px 0 0;font-size:12px;opacity:.65}
/* lugar vazio da antiga descrição no destaque da Manchete (só o título aparece; ver o bloco newsFront) */
.sb-news-lead-excerpt{display:none!important}
.sb-post-adside{float:right;width:300px;max-width:100%;margin:4px 0 16px 24px;position:relative;z-index:1}
.sb-post-adside .sb-ad{padding-block:0}
.sb-post-adinline{clear:both;margin:28px 0}
.sb-post-adinline>span{display:flex;align-items:center;gap:14px;margin-bottom:10px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.6}
.sb-post-adinline>span::before,.sb-post-adinline>span::after{content:"";flex:1;height:1px;background:currentColor;opacity:.4}
.sb-post-adinline .sb-ad{padding-block:0}
@media (max-width:760px){.sb-post-adside{float:none;margin:12px auto}}
.sb-sidebar-metrics>h4{margin:0 0 14px}
.sb-sidebar-metrics .sb-metric-list{gap:12px}
.sb-sidebar-metrics .sb-metric-item{gap:10px;font-size:.92em}
.sb-sidebar-metrics .sb-metric-img{width:64px}
.sb-sidebar-metrics .sb-metric-n{font-size:1.4em}
.sb-sidebar-metrics>a{display:block;margin-top:16px}
.sb-footer a.sb-footer-sub{padding-left:12px;font-size:.92em;opacity:.85}
.sb-text .sb-text-title{margin:.9em 0 .35em}
.sb-text .sb-text-sub{margin:.8em 0 .3em;font-size:clamp(1.15rem,1.5vw,1.35rem);line-height:1.2}
.sb-text>.sb-text-title:first-child,.sb-text>.sb-text-sub:first-child{margin-top:0}
.sb-watermark{position:absolute!important;left:50%;top:50%;transform:translate(-50%,-25%);font-family:var(--sb-font-heading);font-weight:700;font-size:clamp(4rem,12.5vw,11.25rem);white-space:nowrap;color:transparent;-webkit-text-stroke:1px rgba(255,255,255,.1);pointer-events:none;user-select:none}
.sb-stats-wrap{position:relative;min-height:600px;padding-bottom:0}
.sb-stats-wrap>img{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:min(1150px,92%);height:auto;z-index:0}
.sb-stats-wrap .sb-stats{position:relative;z-index:1}
.sb-testimonial{padding:18px;margin:0}
.sb-testimonial{display:flex;flex-direction:column;justify-content:space-between;padding:40px;min-height:331px}
.sb-testimonial blockquote{margin:0 0 20px;font-style:italic;font-size:18px}
.sb-testimonial figcaption strong{font-family:var(--sb-font-heading);font-weight:600;font-size:24px}
.sb-testimonial figcaption{display:flex;align-items:center;gap:10px}
.sb-testimonial figcaption span{display:block;font-size:14px;color:var(--sb-muted)}
.sb-avatar{width:56px;height:56px;min-height:0!important;border-radius:50%;object-fit:cover}
.sb-split{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,479px);gap:32px;align-items:center;min-height:556px}
.sb-split-deco{position:absolute;z-index:0;left:40%;bottom:-24px;width:min(250px,18%);height:auto;opacity:.55;pointer-events:none}
.sb-split>div{position:relative;z-index:1}
.sb-split>div>p{max-width:520px;margin-bottom:44px}
.sb-split>img:not(.sb-split-deco){width:min(479px,100%);margin-left:auto}
.sb-filter{display:flex;gap:8px;margin-block:16px;flex-wrap:wrap}
.sb-filter input,.sb-filter select{background:#0a1230;color:inherit;border:1px solid #1c2c66;border-radius:6px;padding:10px 12px;font-family:inherit}
.sb-filter input{flex:1;min-width:140px}
.sb-two-cols{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:32px}
.sb-two-cols>*,.sb-split>*,.sb-footer-grid>*{min-width:0}
.sb-post-header{text-align:center}
.sb-post-meta{margin-bottom:16px}
.sb-post-content[data-align=justify] .sb-text,.sb-post-content[data-align=justify] .sb-list{text-align:justify;hyphens:auto}
.sb-post-content[data-align=center] .sb-text,.sb-post-content[data-align=center] .sb-list{text-align:center}
.sb-post-content[data-align=right] .sb-text,.sb-post-content[data-align=right] .sb-list{text-align:right}
.sb-post-meta .sb-tag{display:block;background:transparent;color:var(--sb-fg);text-align:center;text-transform:uppercase;letter-spacing:.35em;font-size:.7rem;margin-top:14px}
.sb-post-meta time{display:block;text-align:center;color:var(--sb-muted);font-size:.8rem}
.sb-post-meta img{width:100%;border-radius:12px}
.sb-select{width:100%;background:#fff;color:#111;border:0;border-radius:4px;padding:8px;font-family:inherit}
.sb-sidebar{display:flex;flex-direction:column;gap:6px}
.sb-sidebar img{border-radius:14px;margin-top:12px;width:100%}
.sb-post-header img{width:100%;border-radius:12px;margin-block:16px}
.sb-post-header time{display:block;color:var(--sb-muted);font-size:.8rem}
.sb-post-sub{margin:12px 0 0;font-size:clamp(1.05rem,1.6vw,1.3rem);line-height:1.45;font-weight:400;color:var(--sb-muted);text-wrap:pretty}
.sb-cover-caption{margin:-8px 0 14px;font-size:.82rem;line-height:1.45;color:var(--sb-muted);text-align:left;font-style:normal;letter-spacing:0;text-transform:none}
.sb-post-meta .sb-cover-caption{margin-top:8px}
.sb-post-content .sb-container{width:100%;padding-block:6px}
.sb-post-content .sb-image img{border-radius:12px}
.sb-fig-wrap{display:flex}
.sb-fig{flex:none;max-width:100%;box-sizing:border-box;background:var(--sb-accent);border:0 solid var(--sb-fg)}
.sb-fig-line{width:100%;height:3px;border-radius:999px}
.sb-fig-rect{width:260px;height:140px;border-radius:8px}
.sb-fig-square{width:160px;height:160px;border-radius:8px}
.sb-fig-circle{width:160px;height:160px;border-radius:50%}
.sb-fig-triangle{width:160px;height:160px;clip-path:polygon(50% 0,100% 100%,0 100%)}
.sb-fig-diamond{width:160px;height:160px;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.sb-fig-pentagon{width:160px;height:160px;clip-path:polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)}
.sb-fig-hexagon{width:160px;height:160px;clip-path:polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)}
.sb-fig-star{width:160px;height:160px;clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)}
.sb-fig-arrow{width:160px;height:160px;clip-path:polygon(0 35%,60% 35%,60% 10%,100% 50%,60% 90%,60% 65%,0 65%)}
.sb-fig-cross{width:160px;height:160px;clip-path:polygon(35% 0,65% 0,65% 35%,100% 35%,100% 65%,65% 65%,65% 100%,35% 100%,35% 65%,0 65%,0 35%,35% 35%)}
.sb-gfx-row{display:flex}
.sb-badge{display:inline-block;padding:.35em .9em;font-weight:700;line-height:1.2;letter-spacing:.02em}
.sb-badge-pill{border-radius:999px}.sb-badge-round{border-radius:8px}.sb-badge-square{border-radius:0}
.sb-divider{display:block;text-align:center;line-height:0}
.sb-divider hr{margin:0;border:0;width:100%}
.sb-divider svg{display:block}
.sb-divider-stars{display:block;line-height:1;letter-spacing:.5em;font-size:1.1rem}
.sb-progress-head{display:flex;justify-content:space-between;gap:12px;margin-bottom:6px;font-size:.9rem}
.sb-progress-track{overflow:hidden;border-radius:999px}
.sb-progress-track i{display:block;height:100%;border-radius:999px;transition:width .4s}
.sb-marquee{overflow:hidden;white-space:nowrap;padding:.6em 0;font-weight:700;letter-spacing:.04em}
.sb-marquee-track{display:flex;width:max-content;animation:sbf-marquee var(--mq-dur,30s) linear infinite;animation-direction:var(--mq-dir,normal)}
.sb-marquee-track>div{display:flex;flex:none}
.sb-marquee-track span{padding-right:.5em}
.sb-chart h3{margin:0 0 14px}
.sb-bars-vertical{display:flex;align-items:stretch;gap:14px}
.sb-bars-vertical .sb-bar{flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0}
.sb-bars-vertical .sb-bar-track{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center}
.sb-bars-vertical .sb-bar-track i{display:flex;align-items:flex-start;justify-content:center;width:70%;max-width:64px;min-height:2px;border-radius:8px 8px 0 0}
.sb-bars-horizontal{display:flex;flex-direction:column;gap:12px}
.sb-bars-horizontal .sb-bar{display:grid;grid-template-columns:90px 1fr;align-items:center;gap:10px}
.sb-bars-horizontal .sb-bar span{order:-1;text-align:right}
.sb-bars-horizontal .sb-bar-track{background:rgba(127,127,127,.15);border-radius:999px;overflow:hidden}
.sb-bars-horizontal .sb-bar-track i{display:flex;align-items:center;justify-content:flex-end;height:22px;min-width:2px;border-radius:999px;padding-right:8px}
.sb-bar b{font-size:.75rem;color:#fff;font-weight:700;padding:2px 4px}
.sb-bar span{font-size:.8rem;color:var(--sb-muted)}
.sb-donut{display:flex;flex-direction:column;align-items:center}
.sb-donut svg{max-width:100%;height:auto}
.sb-legend{list-style:none;margin:16px 0 0;padding:0;display:flex;flex-direction:column;gap:6px;min-width:200px}
.sb-legend li{display:flex;align-items:center;gap:8px;font-size:.9rem}
.sb-legend i{width:12px;height:12px;border-radius:3px;flex:none}
.sb-legend span{flex:1}
.sb-line svg{display:block;width:100%;height:180px}
.sb-line-labels{display:flex;justify-content:space-between;gap:6px;margin-top:6px;font-size:.8rem;color:var(--sb-muted)}
.sb-line-labels span{display:flex;flex-direction:column;align-items:center;gap:2px}
.sb-line-labels b{color:var(--sb-fg)}
.sb-table-wrap{overflow-x:auto}
.sb-table{width:100%;border-collapse:collapse;font-size:.95rem}
.sb-table caption{caption-side:bottom;padding-top:8px;color:var(--sb-muted);font-size:.85rem}
.sb-table th,.sb-table td{padding:.65em .9em;text-align:left}
.sb-table.center th,.sb-table.center td{text-align:center}
.sb-table th{font-weight:700;background:rgba(127,127,127,.14)}
.sb-table.bordered th,.sb-table.bordered td{border-bottom:1px solid rgba(127,127,127,.3)}
.sb-table.striped tbody tr:nth-child(even){background:rgba(127,127,127,.08)}
.sb-dev{position:relative;box-sizing:border-box;background:#111}
.sb-dev-screen{position:relative;overflow:hidden;background:#000}
.sb-dev-screen>img,.sb-dev-screen>video{display:block;width:100%;height:100%;object-fit:cover}
.sb-dev-screen>iframe{display:block;width:100%;height:100%;border:0}
.sb-dev-phone{padding:10px;border-radius:38px;box-shadow:0 0 0 2px #333 inset,0 18px 40px rgba(0,0,0,.35)}
.sb-dev-phone .sb-dev-screen{aspect-ratio:9/19;border-radius:28px}
.sb-dev-phone::before{content:"";position:absolute;z-index:2;top:16px;left:50%;width:30%;height:16px;transform:translateX(-50%);border-radius:999px;background:#111}
.sb-dev-tablet{padding:14px;border-radius:26px;box-shadow:0 0 0 2px #333 inset,0 18px 40px rgba(0,0,0,.3)}
.sb-dev-tablet .sb-dev-screen{aspect-ratio:4/3;border-radius:12px}
.sb-dev-laptop{background:none}
.sb-dev-laptop .sb-dev-screen{aspect-ratio:16/10;border:10px solid #111;border-bottom-width:12px;border-radius:14px 14px 0 0;box-sizing:border-box}
.sb-dev-base{height:14px;width:calc(100% + 28px);margin-left:-14px;border-radius:0 0 14px 14px;background:linear-gradient(#d4d4d8,#9ca3af);box-shadow:0 10px 24px rgba(0,0,0,.28)}
.sb-dev-browser{background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 18px 40px rgba(0,0,0,.2)}
.sb-dev-bar{display:flex;align-items:center;gap:6px;padding:9px 12px;background:#e5e7eb}
.sb-dev-bar i{width:10px;height:10px;border-radius:50%;background:#ef4444}
.sb-dev-bar i:nth-child(2){background:#f59e0b}.sb-dev-bar i:nth-child(3){background:#22c55e}
.sb-dev-bar span{flex:1;margin-left:10px;padding:3px 12px;border-radius:999px;background:#fff;color:#6b7280;font-size:.75rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-dev-browser .sb-dev-screen{aspect-ratio:16/10;border-radius:0}
.sb-frm{margin:0;position:relative}
.sb-frm-media{overflow:hidden}
.sb-frm-media>img,.sb-frm-media>video{display:block;width:100%;height:100%;object-fit:cover}
.sb-frm-media>iframe{display:block;width:100%;height:100%;border:0}
.sb-frm-polaroid{padding:14px 14px 12px;background:#fff;box-shadow:0 10px 28px rgba(0,0,0,.25);transform:rotate(-2deg)}
.sb-frm-polaroid .sb-frm-media{aspect-ratio:1}
.sb-frm-polaroid figcaption{padding-top:12px;text-align:center;color:#222;font-family:"Caveat","Comic Sans MS",cursive;font-size:1.25rem}
.sb-frm-classic{padding:16px;background:#8b5a2b;border-radius:4px;box-shadow:0 0 0 2px #5b3a1a inset,0 0 0 6px #c79a5a inset,0 12px 28px rgba(0,0,0,.3)}
.sb-frm-classic .sb-frm-media{aspect-ratio:4/3;box-shadow:0 0 0 3px #f5e9d3,0 0 0 4px #5b3a1a}
.sb-frm-circle .sb-frm-media{aspect-ratio:1;border-radius:50%}
.sb-frm-arch .sb-frm-media{aspect-ratio:3/4;border-radius:999px 999px 12px 12px}
.sb-frm-hexagon .sb-frm-media{aspect-ratio:1/1.1;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}
.sb-frm-hexring .sb-frm-media{aspect-ratio:1.155;clip-path:${HEX_RING}}
.sb-frm-film{padding:22px 0;background:#111;border-radius:6px;background-image:repeating-linear-gradient(90deg,#111 0 10px,transparent 10px 24px),repeating-linear-gradient(90deg,#111 0 10px,transparent 10px 24px);background-size:100% 12px,100% 12px;background-position:top,bottom;background-repeat:repeat-x,repeat-x}
.sb-frm-film .sb-frm-media{aspect-ratio:16/9;margin:0 14px;border-radius:2px}
.sb-frm-offset .sb-frm-media{aspect-ratio:4/3;border:3px solid #111;border-radius:6px;box-shadow:9px 9px 0 var(--sb-accent,#6a5ad8)}
.sb-frm-shape{background-position:center;background-repeat:no-repeat;background-size:100% 100%}
.sb-frm-cell{position:absolute;overflow:hidden;-webkit-mask-position:0 0;mask-position:0 0;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%}
.sb-frm .sb-frm-cell>*{display:block;width:100%!important;height:100%!important;min-width:0!important;max-width:none!important;min-height:0!important;max-height:none!important;margin:0!important;border:0;border-radius:0;aspect-ratio:auto!important;object-fit:cover}
.sb-frm-cell>.sb-img-empty{visibility:hidden}
.sb-free .sb-gfx-row{width:100%;max-width:none;margin:0;padding:0}
.sb-free .sb-gfx-row>.sb-dev,.sb-free .sb-gfx-row>.sb-frm{width:100%!important}
@keyframes sbf-marquee{to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.sb-marquee-track{animation:none}}
@keyframes sbf-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes sbf-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
@keyframes sbf-spin{to{transform:rotate(360deg)}}
@keyframes sbf-swing{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@keyframes sbf-blink{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes sbf-bounce{0%,100%{transform:translateY(0)}40%{transform:translateY(-22px)}60%{transform:translateY(-6px)}}
@keyframes sbf-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.sb-shorts-note{margin:0 0 14px;padding:10px 14px;border-radius:10px;border:1px dashed currentColor;font-size:.85rem;opacity:.75}
.sb-post-media{margin-inline:auto;max-width:100%;overflow:hidden;border-radius:12px}
.sb-post-media>img,.sb-post-media>video,.sb-post-media>iframe{display:block;width:100%}
.sb-post-media>img,.sb-post-media>video{height:auto}
.sb-post-media.is-cropped>img,.sb-post-media.is-cropped>video,.sb-post-media.is-cropped>iframe{height:100%;border-radius:0}
.sb-post-media.is-cropped>img,.sb-post-media.is-cropped>video{object-fit:cover;object-position:var(--pm-pos,50% 50%)}
.sb-sidebar h4{margin-top:20px}
.sb-sidebar ul{list-style:none;padding:0;margin:0}
.sb-sidebar li{padding:4px 0}
.sb-footer{background:linear-gradient(180deg,var(--sb-bg),#07143a);margin-top:48px;padding-top:32px}
.sb-footer-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:24px}
.sb-footer-grid a,.sb-footer-grid span{display:block;font-size:.85rem;margin-bottom:6px}
.sb-footer-brand{background:linear-gradient(180deg,#162865,#050a1c);border-radius:18px;padding:12px 24px;display:flex;align-items:center;gap:12px;font-size:1.4rem}
.sb-footer-brand img{height:283px;max-width:100%;width:auto;margin-inline:auto}
.sb-socials{display:flex;gap:8px;flex-wrap:wrap}
.sb-socials a{background:var(--sb-accent);color:#04101f;border-radius:999px;padding:2px 10px}
.sb-footer-bottom{display:flex;justify-content:space-between;font-size:.8rem;border-top:1px solid #1c2c66;margin-top:24px}
.sb-footer-bottom a{margin-left:12px}
.sb-float{position:fixed;right:16px;bottom:16px;background:#22c55e;color:#fff!important;font-weight:700;font-size:.75rem;border-radius:999px;padding:10px 16px;z-index:50}
.sb-mag{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px 32px;align-items:start;margin-top:20px}
.sb-mag>*{min-width:0}
.sb-mag-search{display:flex;gap:6px;align-self:end}
.sb-mag-search input{flex:1;min-width:0;background:#0a1230;color:inherit;border:1px solid #1c2c66;border-radius:6px;padding:10px 12px;font-family:inherit}
.sb-mag-cats{display:flex;flex-direction:column;gap:6px;align-self:end}
.sb-mag-cats select{background:#fff;color:#111;border:0;border-radius:6px;padding:10px 8px;font-family:inherit}
.sb-mag-main{min-width:0}
.sb-mag-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.sb-mag-track::-webkit-scrollbar{display:none}
.sb-mag-slide{flex:0 0 100%;scroll-snap-align:start;min-width:0;display:block}
.sb-mag-slide img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:14px;margin-bottom:12px}
.sb-mag-slide small{text-transform:uppercase;font-size:.7rem}
.sb-mag-slide h3{font-size:clamp(1.75rem,2.8vw,2.5rem);margin:.2em 0 .3em}
.sb-mag-slide p{color:var(--sb-muted);font-size:18px}
.sb-mag-slide small{font-size:14px}
.sb-mag-dots{display:flex;justify-content:center;gap:6px;margin-top:10px}
.sb-mag-dots button{width:6px;height:6px;padding:0;border:0;border-radius:50%;background:#344460;cursor:pointer}
.sb-mag-dots button.on{background:var(--sb-accent)}
.sb-mag-side{display:flex;flex-direction:column;gap:22px}
.sb-mag-side a{display:flex;gap:14px;align-items:center}
.sb-mag-side img{width:150px;aspect-ratio:3/2;object-fit:cover;border-radius:10px;flex:none}
.sb-mag-side h3{font-size:clamp(1.5rem,2.2vw,2rem);margin:0 0 4px}
.sb-mag-side em{font-style:normal;font-size:16px;font-family:var(--sb-font-heading);font-weight:600;color:var(--sb-accent);text-decoration:underline}
.sb-social-row{display:flex;justify-content:center;gap:28px;padding-block:8px}
.sb-social-row a{display:flex;color:#fff}
.sb-social-row svg{width:26px;height:26px}
.sb-pager{display:flex;justify-content:center;gap:12px;margin-top:24px}
.sb-list{list-style:none;padding:0;margin:0}
.sb-list li{margin:0 0 .6em}
.sb-list li::before{content:"• "}
.sb-footer-mail svg,.sb-float svg{display:none}
.sb-share{display:flex;align-items:center;gap:16px}
.sb-share>div{display:flex;gap:12px}
.sb-share svg{width:20px;height:20px}
.sb-share button{display:flex;padding:0;background:none;border:0;color:inherit;cursor:pointer}
.sb-post-nav{display:flex;justify-content:space-between;gap:16px}
.sb-post-nav a{display:flex;align-items:center;gap:10px}
.sb-post-nav span{display:flex;flex-direction:column}
.sb-post-nav i{font-style:normal}
.sb-excerpt-card{display:flex;flex-direction:column;gap:8px}
.sb-excerpt-card img{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:10px}
.sb-excerpt-card h3{font-size:1.15rem;margin:0}
.sb-excerpt-card p{color:var(--sb-muted);font-size:15px;margin:0}
.sb-excerpt-btn{align-self:flex-start;background:var(--sb-accent);color:#04101f!important;border-radius:999px;padding:8px 28px;font-weight:600}
.sb-footer-grid h4{font-size:24px}
.sb-footer-grid a,.sb-footer-grid span{font-size:18px}
.sb-footer-bottom{font-size:16px}
.sb-socials a{display:flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;font-size:.7rem;font-weight:700}
@media (max-width:760px){${mobileRules(".sb")}.sb-mag{grid-template-columns:1fr}.sb-grid-3{grid-template-columns:1fr}.sb-split,.sb-two-cols,.sb-footer-grid{grid-template-columns:1fr}}
${mobileRules(".sb-narrow")}
.sb-has-free{position:relative}
.sb-block[data-block-type=section],.sb-block[data-block-type=sectionColumn]{display:grid;grid-template-columns:minmax(0,1fr)}
.sb-sec{display:grid;grid-template-columns:var(--sec-cols);gap:var(--sec-gap);align-items:var(--sec-align);align-content:var(--sec-align);box-sizing:border-box;padding:40px max(16px,(100% - 1200px)/2)}
.sb-sec-full{padding-inline:0}
.sb-sec-empty{min-height:200px}
.sb-block[style*=min-height]>.sb-sec-empty{min-height:0}
.sb-sec[data-cols]{align-items:stretch}
.sb-sec[data-cols]>.sb-block{align-content:var(--sec-align)}
.sb-sec[data-cols]>.sb-block:has(>.sb-sec-void){align-content:stretch}
.sb-sec-col{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:var(--sec-gap);min-width:0}
.sb-sec-void{min-height:120px}
@media (max-width:1024px){.sb-sec[data-cols="4"]{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:767px){.sb .sb-sec[data-cols]{grid-template-columns:minmax(0,1fr)}.sb-sec-void:not([data-sec-empty]){min-height:0}}
.sb-narrow .sb-sec[data-cols]{grid-template-columns:minmax(0,1fr)}
:where(.sb-font-all) :where(:not(svg,svg *,code,pre,kbd,samp)){font-family:var(--sb-font-body)!important}
:where(.sb-font-all) :where(h1,h2,h3,h4,h5,h6,h1 *,h2 *,h3 *,h4 *,h5 *,h6 *){font-family:var(--sb-font-heading)!important}
.sb.sb-font-all .poppins{font-family:var(--sb-font-body)!important}
.sb-block[hidden],.sb-paging[hidden],[data-sb-same]{display:none!important}
.sb-paging{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;width:min(100% - 32px,1200px);margin:18px auto 28px;font-family:var(--sb-font-body)}
.sb-paging button{min-width:38px;height:38px;padding:0 12px;border:1px solid color-mix(in srgb,var(--sb-fg) 18%,transparent);border-radius:8px;background:transparent;color:var(--sb-fg);font:inherit;font-size:15px;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
.sb-paging button:hover:not(:disabled){border-color:var(--sb-accent);color:var(--sb-accent)}
.sb-paging button.on{background:var(--sb-accent);border-color:var(--sb-accent);color:var(--sb-bg);font-weight:700}
.sb-paging button:disabled{opacity:.35;cursor:default}
.sb-paging .sb-paging-nums{display:flex;flex-wrap:wrap;gap:6px}
.sb-paging .sb-paging-gap{min-width:24px;text-align:center;color:var(--sb-muted)}
.sb-paging .sb-paging-more{padding:0 28px;height:44px;border-radius:999px;background:var(--sb-accent);border-color:var(--sb-accent);color:var(--sb-bg);font-weight:700}
.sb-paging .sb-paging-more:hover:not(:disabled){filter:brightness(1.08);color:var(--sb-bg)}
.sb-free{position:relative;z-index:4;width:min(100% - 32px,520px);margin:12px auto}
@media (min-width:861px){.sb-free{position:absolute;left:var(--sb-fx);top:var(--sb-fy);width:var(--sb-fw);margin:0}}
@media(min-width:861px){.sb-free-grow:not([data-sb-seated]){bottom:0}.sb-free-flow{position:relative;left:auto;top:auto;width:min(100% - 32px,970px);margin:12px auto}}
.sb-narrow .sb-free{position:relative;left:auto;top:auto;width:min(100% - 32px,520px);margin:12px auto}
@media (max-width:860px){.sb-free-first{display:flex;flex-direction:column}.sb-free-first>:not(.sb-free){width:100%}.sb-free-first>.sb-free-top{order:-1}}
.sb-narrow .sb-free-first{display:flex;flex-direction:column}
.sb-narrow .sb-free-first>:not(.sb-free){width:100%}
.sb-narrow .sb-free-first>.sb-free-top{order:-1}
.sb-free>.sb-block>.sb-image{width:100%!important;max-width:none!important;margin:0!important;padding:0!important}
.sb-free .sb-image img,.sb-free .sb-image video,.sb-free .sb-image iframe{display:block;width:100%!important;max-width:none!important;height:auto;margin:0!important}
.sb-free .sb-img-empty{aspect-ratio:16/9}
.sb-free>.sb-block>.sb-soc{padding-block:0;color:inherit}
.sb-free>.sb-block>.sb-soc>.kit-wrap{width:100%}
.sb-tb{width:min(1400px,100% - 32px);margin-inline:auto;padding-block:24px;overflow-wrap:break-word}
.sb-free .sb-tb{width:100%;padding:0}
.sb-tb>*{max-width:none!important;margin:0!important;padding:0!important;color:inherit!important;font:inherit!important;letter-spacing:inherit!important;text-align:inherit!important;text-shadow:inherit!important;text-transform:inherit!important;white-space:pre-line}
.sb-tb>:nth-child(2){margin-top:.35em!important;font-size:var(--tb-r,.4em)!important}
@media (max-width:860px){.sb-tb{font-size:min(1em,11vw)}.sb .sb-tb[data-narrow]>*{color:var(--tb-n)!important;-webkit-text-fill-color:currentcolor!important}}
.sb-narrow .sb-tb{font-size:min(1em,11cqw)}
.sb-narrow .sb-tb[data-narrow]>*{color:var(--tb-n)!important;-webkit-text-fill-color:currentcolor!important}
.sb-narrow .sb-link-card{flex-basis:100%}
.sb-narrow .sb-mag,.sb-narrow .sb-grid-3{grid-template-columns:1fr}
.sb-narrow .sb-split,.sb-narrow .sb-two-cols,.sb-narrow .sb-footer-grid{grid-template-columns:1fr}
.sb-narrow .sb-float{position:sticky;margin-left:auto;width:max-content}
/* botão flutuante "pílula" (whatsappFloat layout=pill): ícone + texto; até 600px vira círculo e o texto sobe para fora dele */
.sb .sb-float.sb-float-pill{position:fixed;right:20px;bottom:20px;z-index:9999;display:flex;align-items:center;margin:0;width:auto;padding:10px 16px;border-radius:40px;background:var(--fl-bg,#25d366);box-shadow:0 4px 8px rgba(0,0,0,.2);font-family:'Inter',sans-serif;font-size:14px;font-weight:700;line-height:1.2;transition:background .3s}
.sb .sb-float.sb-float-pill:hover{background:var(--fl-hover,#1ebe5d)}
.sb .sb-float.sb-float-pill svg{display:block;flex:none;width:44px;height:47px;margin-right:7px}
.sb .sb-float.sb-float-pill .sb-float-note{display:none}
@media (max-width:600px){.sb .sb-float.sb-float-pill{width:48px;height:48px;padding:12px;justify-content:center;border-radius:50%}.sb .sb-float.sb-float-pill svg{width:24px;height:24px;margin:0}.sb .sb-float.sb-float-pill .sb-float-text{display:none}.sb .sb-float.sb-float-pill .sb-float-note{display:block;position:fixed;right:20px;bottom:78px;font-size:12px;font-weight:600;line-height:1.1;text-align:right;color:var(--fl-bg,#25d366)}}
/* letreiro de texto (textMarquee): CSS puro, a lista vem duplicada para o laço não ter emenda */
.sb-tmq{container-type:inline-size;overflow:hidden;width:100%;padding-block:20px}
.sb-tmq-track{display:flex;width:max-content;color:var(--tmq-color);font-family:var(--sb-font-heading);font-weight:600;font-size:var(--tmq-d);line-height:.9;text-transform:uppercase;white-space:nowrap;animation:sb-tmq var(--tmq-dur,55s) linear infinite}
.sb-tmq.dir-right .sb-tmq-track{animation-direction:reverse}
.sb-tmq-track.is-still{animation:none}
.sb-tmq-group,.sb-tmq-group>span{display:flex;flex:none;align-items:center}
.sb-tmq-item,.sb-tmq-sep{padding-inline:20px}
@keyframes sb-tmq{to{transform:translateX(-50%)}}
@container (max-width:1024px){.sb-tmq-track{font-size:var(--tmq-t)}}
@container (max-width:767px){.sb-tmq-track{font-size:var(--tmq-m)}}
@media (prefers-reduced-motion:reduce){.sb-tmq-track{animation:none}}
/* site incorporado (siteEmbed) */
.sb-embed iframe{display:block;width:100%;border:0;background:#fff}
.sb-embed-empty{display:grid;place-items:center;min-height:200px;border:1px dashed currentColor;opacity:.6}
.sb-embed-link{margin:12px auto 0;width:min(1400px,100% - 32px);text-align:center;font-size:15px}
.sb-embed-link a{text-decoration:underline}
/* voltar ao topo (scrollTop): fixo no canto, entra subindo de -60px quando passa do limite de rolagem */
.sb-top{position:fixed;bottom:-60px;z-index:9990;display:flex;align-items:center;justify-content:center;width:var(--top-s,50px);height:var(--top-s,50px);padding:0;border:0;border-radius:var(--top-r,5px);background:var(--top-bg,#137bc0);color:var(--top-fg,#fff);cursor:pointer;opacity:0;visibility:hidden;transition:bottom .3s ease,opacity .3s ease,background-color .3s ease,visibility .3s}
.sb-top:hover,.sb-top:focus-visible{background:var(--top-hover,#e8b006)}
.sb-top svg{width:15px;height:15px;fill:currentColor}
.sb-top.on{bottom:var(--top-b,60px);opacity:1;visibility:visible}
.sb-top.is-edit{position:relative;bottom:auto;margin:12px 15px 12px auto;transition:background-color .3s ease}
@media (prefers-reduced-motion:reduce){.sb-top{transition:background-color .3s ease}}
/* divisor de forma (ShapeDivider): faixa na base da seção, atrás do conteúdo (padrão do Elementor), girada 180° para o preenchimento ficar embaixo */
.sb-shape{position:absolute;left:0;bottom:-1px;z-index:0;width:100%;height:var(--sh-d,0px);overflow:hidden;line-height:0;pointer-events:none}
.sb-shape svg{position:relative;left:50%;display:block;width:var(--sw-d,100%);height:100%;transform:translateX(-50%) rotate(180deg);fill:var(--shc,#000)}
@media (max-width:1024px){.sb-shape{height:var(--sh-t,var(--sh-d))}.sb-shape svg{width:var(--sw-t,100%)}}
@media (max-width:767px){.sb-shape{height:var(--sh-m,var(--sh-t,var(--sh-d)))}.sb-shape svg{width:var(--sw-m,var(--sw-t,100%))}}
.sb-narrow .sb-shape{height:var(--sh-t,var(--sh-d))}.sb-narrow .sb-shape svg{width:var(--sw-t,100%)}
.sb-narrow .sb-shape{height:var(--sh-m,var(--sh-t,var(--sh-d)))}.sb-narrow .sb-shape svg{width:var(--sw-m,var(--sw-t,100%))}
/* vídeo de fundo (YouTube mudo em laço) cobrindo a seção; no editor só aparece o pôster */
.sb-bgvideo{position:absolute;inset:0;overflow:hidden;container-type:size;pointer-events:none;background:var(--bgv-poster,none) center/cover no-repeat}
.sb-bgvideo iframe{position:absolute;top:50%;left:50%;width:max(100cqw,177.78cqh);height:max(100cqh,56.25cqw);border:0;transform:translate(-50%,-50%);pointer-events:none}
@keyframes sb-fx-pulse{0%{scale:1}50%{scale:1.05}100%{scale:1}}
@keyframes sb-fx-bounceIn{0%{opacity:0;scale:.3}20%{scale:1.1}40%{scale:.9}60%{opacity:1;scale:1.03}80%{scale:.97}100%{opacity:1;scale:1}}
@keyframes sb-fx-bounceInLeft{0%{opacity:0;translate:-100vw 0;scale:3 1}60%{opacity:1;translate:25px 0;scale:1 1}75%{translate:-10px 0}90%{translate:5px 0}100%{opacity:1;translate:0 0;scale:1 1}}
@keyframes sb-fx-bounceInRight{0%{opacity:0;translate:100vw 0;scale:3 1}60%{opacity:1;translate:-25px 0;scale:1 1}75%{translate:10px 0}90%{translate:-5px 0}100%{opacity:1;translate:0 0;scale:1 1}}
@keyframes sb-fx-pulse-loop{from{scale:1}to{scale:1.1}}
@keyframes sb-fx-hover-pulse{25%{scale:1.1}75%{scale:.9}}
@keyframes sb-fx-pop{50%{scale:1.2}}
@keyframes sb-fx-push{50%{scale:.8}}
@keyframes sb-fx-hang-sink{100%{translate:0 8px}}
@keyframes sb-fx-hang{0%{translate:0 8px}50%{translate:0 4px}100%{translate:0 8px}}
[data-sb-par],[data-sb-mouse]{translate:var(--sb-mx,0px) calc(var(--sb-py,0px) + var(--sb-my,0px));will-change:translate}
[data-sb-par=bg]{translate:var(--sb-mx,0px) var(--sb-my,0px);background-position-y:calc(50% + var(--sb-py,0px))}
/* palavra girando ([data-sb-rotate] no fx-runtime): sem JS ou com movimento reduzido fica a primeira palavra */
.sb-rot{display:inline-block;vertical-align:bottom;white-space:nowrap;perspective:600px;transition:width .3s ease}
.sb-rot-w{display:inline-block;transform-origin:50% 50%;transition:transform .25s ease,opacity .25s ease}
.sb-rot-w.out{opacity:0;transform:rotateX(90deg)}
.sb-rot-w.pre{opacity:0;transform:rotateX(-90deg)}
.sb-rot[data-sb-rotate=fade] .sb-rot-w.out,.sb-rot[data-sb-rotate=fade] .sb-rot-w.pre{transform:none}
@media (prefers-reduced-motion:reduce){.sb-rot,.sb-rot-w{transition:none}}
/* carrossel em fade (SiCar transition fade): slides empilhados na mesma célula, o atual (.on) fica visível */
.sb .si-car[data-fade] .si-car-view{overflow:hidden;scroll-snap-type:none}
.sb .si-car[data-fade] .si-car-track{display:grid;transform:none!important;transition:none!important}
.sb .si-car[data-fade] .si-slide{grid-area:1/1;opacity:0;visibility:hidden;transition:opacity var(--si-speed,.5s) ease,visibility 0s linear var(--si-speed,.5s)}
.sb .si-car[data-fade] .si-slide.on{opacity:1;visibility:visible;transition:opacity var(--si-speed,.5s) ease}
@media (prefers-reduced-motion:reduce){.sb .si-car[data-fade] .si-slide{transition:none}}
${DD_CSS}
${ebookCss}
${KIT_CSS}
${LINKTREE_CSS}
`;
