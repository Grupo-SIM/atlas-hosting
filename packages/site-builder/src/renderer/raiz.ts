import { ddStacked } from "./dropdown.js";
import { seguidoresCss } from "./seguidores.js";

/**
 * Variante "raiz" (`theme.variant = "raiz"`): blog de marketing claro com roxo `#6617FF`, medido no marketingraiz.com
 * (WordPress + Elementor + The Post Grid). Tudo fica sob `.sb-mr`.
 *
 * As páginas internas (banner de título, busca, cartões, post, links) são as do grupo Seguidores em Alta: o CSS dessa
 * variante é reaproveitado trocando o escopo `.sb-sg` por `.sb-mr` e as diferenças vêm depois. Breakpoints do
 * original: tablet ≤ 1024 e celular ≤ 767; o preview estreito do editor (`.sb-narrow`) não enxerga media query,
 * então cada regra de tela pequena existe duas vezes. Inventário: `plans/marketingraiz-inventario.md`.
 */
export const isRaiz = (theme: Record<string, string>) =>
  theme.variant === "raiz";

/** Fontes que a variante usa fora do tema (fixas, nunca texto do usuário). */
export const RAIZ_EXTRA_FONTS = [
  "Nunito",
  "Roboto",
  "Poppins",
  "Montserrat",
  "Work Sans",
  "Inter",
] as const;

const safe = (v: string | undefined, fallback: string) =>
  v && !/[;{}<>]/.test(v) ? v : fallback;

/** Tokens: roxo de destaque, fundo claro, azul da linha de título, resumo e amarelo/verde do funil. */
export function raizVars(
  theme: Record<string, string>
): Record<string, string> {
  return {
    "--mr-active": safe(theme.active, "#6617ff"),
    "--mr-blue": safe(theme.blue, "#2962ff"),
    "--mr-gold": safe(theme.gold, "#fab837"),
    "--mr-green": safe(theme.green, "#88ca58"),
    "--mr-soft": safe(theme.soft, "#f8f8f8"),
    // Variáveis que o CSS reaproveitado do Seguidores em Alta lê.
    "--sg-active": safe(theme.active, "#6617ff"),
    "--sg-blue": safe(theme.blue, "#2962ff"),
    "--sg-lime": safe(theme.lime, "#6617ff"),
    "--sg-soft": safe(theme.soft, "#f8f8f8"),
    "--sg-sum": safe(theme.summary, "#2c495f"),
    "--sg-title": safe(theme.title, "#1c244b"),
    "--sg-violet": safe(theme.violet, "#6617ff"),
  };
}

const S = ".sb-mr";

const tablet = (x: string) => `
${x} .mr-head-in{padding:20px}
${x} .mr-burger{display:flex}
${x} .mr-nav{display:none;position:absolute;top:100%;left:0;right:0;justify-self:stretch;z-index:30;flex-direction:column;gap:0;background:var(--mr-soft)}
${x} .mr-nav a{display:block;padding:12px 0;text-align:center}
${x} .mr-nav a:hover,${x} .mr-nav a:focus,${x} .mr-nav a[aria-current=page]{background:var(--mr-active);color:#fff}
${x} .mr-head>.sb-burger-input:checked~.mr-head-in .mr-nav{display:flex}
${ddStacked(`${x} .mr-nav`)}
${x} .mr-hero{background-position:-167px 0}
${x} .mr-hero h1{font-size:45px;line-height:50px}
${x} .mr-hero-side{gap:20px;padding-bottom:30px}
${x} .mr-hero-sub{max-width:490px;font-size:24px;line-height:18px}
${x} .mr-rev .sg-t{flex-basis:100%}
${x} .mr-art.d{display:none!important}
${x} .mr-art.t{display:block!important}
${x} .mr-no-d{display:block!important}
${x} .mr-thumbs{margin-top:11px}
${x} .mr-thumbs-track{gap:11px}
${x} .mr-thumb-btn{flex-basis:calc((100% - 33px)/4)}
${x} .mr-show{padding:100px 0}
${x} .mr-list{padding:40px 0 50px}
${x} .mr-ctitle{font-size:22px;line-height:26px}
${x} .mr-grid.c3,${x} .mr-grid.c4{grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .mr-foot-row{grid-template-columns:minmax(0,1fr);text-align:center}
${x} .mr-foot-row>*{align-items:center}
${x} .mr-foot-social{justify-content:center}
${x} .mr-vsl h1{font-size:25px}
${x} .mr-flow .mr-step p,${x} .mr-flow .mr-step li{font-size:17px}
${x} .sg-banner-title h1{font-size:55px}
${x} .sg-banner-box{max-width:none}
${x} .sg-blogs-sec{padding:70px 20px 0}
${x} .sg-blog{flex-basis:calc((100% - 40px)/3)}
${x} .mr-cats{grid-template-columns:repeat(2,minmax(0,1fr));max-width:656px}
${x} .sg-post{margin-top:0}
${x} .sg-post-title{font-size:30px}
${x} .mr-nf-top{grid-template-columns:283fr 375fr;max-width:none;width:85%;box-sizing:border-box}
${x} .mr-nf h1,${x} .mr-nf h2{font-size:35px}
${x} .mr-nf-posts{grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .mr-nf-thumb{aspect-ratio:385/254.094}
${x} .sg-post-date{font-size:14px}
${x} .sg-post{grid-template-columns:minmax(0,1fr) 300px}
`;

const mobile = (x: string) => `
${x} .mr-head-in{grid-auto-flow:column;justify-content:space-between}
${x} .mr-logo{justify-self:start}
${x} .mr-hero{background:#fff var(--mr-img) no-repeat -229px -90px/977px auto}
${x} .mr-hero-in{padding:290px 0 20px}
${x} .mr-hero-copy{width:100%}
${x} .mr-hero h1{font-size:30px;font-weight:800;line-height:39px}
${x} .mr-hero-sub,${x} .mr-hero-side{display:none}
${x} .mr-hl-in{flex-direction:column}
${x} .mr-hl-in>*{width:100%}
${x} .mr-show{padding:0;background:transparent}
${x} .mr-slide{height:380px}
${x} .mr-art.t{display:none!important}
${x} .mr-art.m{display:block!important}
${x} .mr-arrows button{top:180px}
${x} .mr-thumbs{margin-top:10px}
${x} .mr-thumb-btn{flex-basis:calc((100% - 22px)/3)}
${x} .mr-list{padding:80px 24px 97px}
${x} .mr-grid.c2,${x} .mr-grid.c3,${x} .mr-grid.c4{grid-template-columns:minmax(0,1fr)}
${x} .mr-list-bar{grid-template-columns:minmax(0,1fr);row-gap:40px;padding:40px 10px 10px}
${x} .mr-rev .sg-car{padding:0 9px}
${x} .mr-foot-social a{width:34px;height:34px}
${x} .mr-foot-social svg{width:14px;height:14px}
${x} .mr-foot a{white-space:normal}
${x} .mr-vsl h1{font-size:18px}
${x} .mr-flow .mr-step p,${x} .mr-flow .mr-step li{font-size:16px}
${x} .mr-quiz-q{font-size:17px}
${x} .mr-btn{padding:16px 30px}
${x} .sg-banner-title h1{font-size:45px}
${x} .sg-post-title{font-size:23px;margin:calc(12% + 20px) 0}
${x} .sg-post{grid-template-columns:minmax(0,1fr)}
${x} .sg-post-cover{margin-bottom:calc(8% + 20px)}
${x} .sg-side{padding:0 20px}
${x} .sg-post-main{padding:15px}
${x} .sg-post{padding-top:5px}
${x} .mr-nf-top{grid-template-columns:minmax(0,1fr);width:auto}
${x} .mr-nf h1,${x} .mr-nf h2{font-size:30px}
${x} .mr-nf-in h2:first-child{margin-top:50px}
${x} .mr-nf-posts{grid-template-columns:minmax(0,1fr)}
${x} .mr-nf-thumb{aspect-ratio:2/1}
${x} .mr-nf-btns{align-items:stretch}
${x} .sg-post-date{margin-bottom:calc(4% + 20px)}
${x} .mr-cats{grid-template-columns:minmax(0,1fr);max-width:none;padding:20px 10px}
${x} .sg-banner-box{padding:16px}
${x} .sg-banner-title{padding:32px}
${x} .sg-search h2{font-size:30px;line-height:30px}
${x} .sg-search-row{align-items:stretch}
${x} .sg-blog{flex-basis:100%}
${x} .sg-blogs-sec{padding:60px 20px 0}
${x} .sg-blogs{row-gap:20px}
`;

export const raizCss = `
${seguidoresCss.replaceAll(".sb-sg", S)}

${S}{font-family:var(--sb-font-body);background:#fff}
${S} .sb-burger-input{position:absolute;width:0;height:0;opacity:0;pointer-events:none}
${S} .sg-banner{margin-top:0;padding:32px 16px}
${S} .sg-banner-box{max-width:1140px;padding:64px 32px;background-position:var(--sg-pos,0 -220px)}
${S} .sg-banner-title{padding:32px}
${S} .sg-banner-title h1{line-height:1.2}
${S} .sg-search{max-width:1160px;padding:50px 10px 10px;box-sizing:border-box}
${S} .sg-search h2{margin:0;line-height:40px}
${S} .sg-search h2+.sg-search-row{margin-top:70px}
${S} .sg-search>.sg-search-row:first-child{margin-top:10px}
${S} .sg-search-row{align-items:flex-end;gap:20px;margin-top:0;padding:10px}
${S} .sg-search-row>*{flex:1;min-width:0;padding:10px}
${S} .sg-search .sg-search-box{display:flex;max-width:none}
${S} .sg-search input[type=search]{flex:1;min-width:0;height:72px;box-sizing:border-box;padding:16px;border:1px solid #cdcdcd;border-radius:0;background:#fff;color:#7a7a7a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:16px;line-height:24px}
${S} .sg-search input[type=search]:focus{border-color:#cdcdcd}
${S} .sg-search .sg-search-box button{flex:none;margin-left:8px;padding:24px;border-radius:0;background:#2d2d2d;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:16px;font-weight:400;line-height:24px}
${S} .sg-search .sg-search-box button:hover{background:#2d2d2d;opacity:.9}
${S} .sg-search .sg-search-cats{display:block}
${S} .sg-search .sg-search-cats strong{display:block;margin:8px 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:20px;font-weight:500;line-height:24px;color:#333}
${S} .sg-search select{width:100%;height:39px;padding:8px 16px;border:1px solid #666;border-radius:3px;background:#efefef;color:#000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:16px;font-weight:400}
${S} .sg-post{max-width:1140px;margin:0 auto 60px;padding:20px 0 0}
${S} .sg-post-main{padding:20px;border-radius:0;background:none;box-shadow:none}
${S} .sg-post-cover{border-radius:20px;margin-bottom:calc(8% + 20px)}
${S} .sg-post-cat,${S} .sg-post-date{line-height:1.5;color:#324a6d}
${S} .sg-post-title{margin:calc(4% + 20px) 0;color:#1c244b}
${S} .sg-post-date{margin-bottom:calc(12% + 20px)}
${S} .sg-post-content{display:flow-root;color:#324a6d}
${S} .sg-post-content h2,${S} .sg-post-content h3,${S} .sg-post-content h4{margin:1.5em 0 calc(.5em + 10px);color:#324a6d;font-weight:500;letter-spacing:.2px}
${S} .sg-post-content h2{font-size:32px;line-height:1.2}
${S} .sg-post-content p{margin:1.5em 0}
${S} .sg-side{padding-top:20px}
${S} .sg-side-banner img{border-radius:20px}
${S} .sg-sc-title{font-family:'Nunito',sans-serif}
${S} .sg-search h2{font-family:'Roboto',sans-serif}
${S} .sg-search-box button,${S} .sg-btn{background:var(--mr-active)}
${S} .sg-search-box button:hover,${S} .sg-btn:hover{background:#000}
${S} .sg-ccard-name{color:#1c244b}

${S} .mr-head{position:relative;z-index:20;background:var(--mr-soft)}
${S} .mr-head-in{display:grid;grid-template-columns:auto 1fr;width:100%;max-width:1240px;margin:0 auto;padding:20px;box-sizing:border-box}
${S} .mr-logo{align-self:center;max-width:222px}
${S} .mr-logo img{display:block;width:auto;max-width:100%;height:auto}
${S} .mr-nav{display:flex;flex-wrap:wrap;align-self:center;justify-self:end;font-family:'Roboto',sans-serif;font-size:16px;font-weight:600;line-height:20px}
${S} .mr-nav a{padding:13px 20px;color:#000;transition:color .3s}
${S} .mr-nav a:hover,${S} .mr-nav a:focus,${S} .mr-nav a[aria-current=page]{color:var(--mr-active)}
${S} .mr-burger{display:none;align-self:center;justify-self:end;flex-direction:column;justify-content:center;gap:5px;width:42px;height:42px;padding:0 7px;box-sizing:border-box;border:0;cursor:pointer}
${S} .mr-burger i{display:block;height:3px;border-radius:2px;background:#000}

${S} .mr-hero{position:relative;background:#000 var(--mr-img) no-repeat 0 0/cover}
${S} .mr-hero::before{content:"";position:absolute;inset:0;background:linear-gradient(360deg,#000000fa 27%,#fff0 31%);opacity:.42}
${S} .mr-hero-in{position:relative;display:flex;align-items:flex-end;max-width:1200px;margin:0 auto;padding:150px 0 100px}
${S} .mr-hero-copy{width:66.6%;padding:10px;box-sizing:border-box}
${S} .mr-hero h1{margin:0 0 20px;font-family:'Roboto',sans-serif;font-size:42px;font-weight:600;line-height:1;color:#fff}
${S} .mr-hero-sub{font-family:'Nunito',sans-serif;font-size:25px;font-weight:600;line-height:1;color:#fff}
${S} .mr-hero-side{display:flex;flex-direction:column;gap:16px;width:33.3%;padding:10px 10px 26px;box-sizing:border-box}
${S} .mr-hc{position:relative;display:block;height:240px;overflow:hidden;background:#111;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif}
${S} .mr-hc img,${S} .mr-hc .sb-img-empty{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .4s ease-in-out}
${S} .mr-hc:hover img{transform:scale(1.1)}
${S} .mr-hc-body{position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;flex-direction:column;justify-content:flex-end;min-height:0;padding:30px 30px 15px;box-sizing:border-box;color:#fff;transition:min-height 1.2s}
${S} .mr-hc:hover .mr-hc-body{min-height:100%;transition-duration:.5s}
${S} .mr-hc-body::before,${S} .mr-hc-body::after{content:"";position:absolute;inset:0;z-index:-1;transition:opacity .4s ease-in-out}
${S} .mr-hc-body::before{background:linear-gradient(#0000 0%,#000000ed 100%)}
${S} .mr-hc-body::after{background:#00000080;opacity:0}
${S} .mr-hc:hover .mr-hc-body::before{opacity:0}
${S} .mr-hc:hover .mr-hc-body::after{opacity:1}
${S} .mr-hc-title{margin:0 0 15px;padding:0 0 2px;font-size:20px;font-weight:600;line-height:28px;color:#fff;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
${S} .mr-hc-sum{max-height:0;margin:-5px 0 0;overflow:hidden;opacity:0;font-size:16px;line-height:24px;color:#fff;transition:max-height .6s,opacity .5s}
${S} .mr-hc:hover .mr-hc-sum{max-height:140px;opacity:1}

${S} .mr-hl{padding:30px 0 50px}
${S} .mr-hl-in{display:flex;max-width:1200px;margin:0 auto}
${S} .mr-hl-left{width:66.6%;padding:15px;box-sizing:border-box}
${S} .mr-hl-right{width:33.3%;padding:15px;box-sizing:border-box}
${S} .mr-st{display:flex;align-items:center;margin:0 0 30px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:28px;font-weight:500;line-height:28px;color:#333}
${S} .mr-st::before{content:"";order:1;flex:none;width:8px;height:8px;margin-left:8px;border-radius:50%;background:#0d6efd}
${S} .mr-st::after{content:"";order:2;flex:1;height:4px;margin-left:14px;box-sizing:border-box;border-top:1px solid var(--mr-blue);border-bottom:1px solid var(--mr-blue)}
${S} .mr-block+.mr-block{margin-top:20px}
${S} .mr-hl .mr-grid{gap:16px}
${S} .mr-hl .mr-block{padding-bottom:16px}
${S} .mr-hl .mr-block+.mr-block{padding-bottom:6px}
${S} .mr-hl .mr-st{margin-bottom:29px}
${S} .mr-side-banner{display:block;margin-top:57px}
${S} .mr-side-banner img{display:block;width:100%;height:auto}
${S} .mr-socials{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:20px;padding-bottom:30px}
${S} .mr-socials a{display:flex;align-items:center;justify-content:center;height:50px;border-radius:5px;color:#fff;transition:opacity .31s}
${S} .mr-socials a:hover{opacity:.9}
${S} .mr-socials svg{width:25px;height:25px}
${S} .mr-socials span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

${S} .mr-grid{display:grid;gap:30px}
${S} .mr-grid.c1{grid-template-columns:minmax(0,1fr)}
${S} .mr-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr))}
${S} .mr-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
${S} .mr-grid.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
${S} .mr-card{display:flex;flex-direction:column;min-width:0;padding:15px 15px 0;border-radius:10px;background:#fff;box-shadow:0 0 2px #0000004d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;transition:.4s ease-in-out}
${S} .mr-card .mr-thumb{display:block;margin-bottom:10px;overflow:hidden;border-radius:10px}
${S} .mr-card .mr-thumb img,${S} .mr-card .mr-thumb .sb-img-empty{display:block;width:100%;height:var(--mr-h,200px);border-radius:10px;object-fit:cover;transition:transform .4s ease-in-out}
${S} .mr-card:hover .mr-thumb img{transform:scale(1.1)}
${S} .mr-ctitle{margin:0 0 15px;padding-bottom:2px;font-family:'Nunito',sans-serif;font-size:18px;font-weight:700;line-height:1.2;color:#333}
${S} .mr-ctitle a{color:inherit;transition:color .3s}
${S} .mr-ctitle a:hover{color:var(--mr-active)}
${S} .mr-csum{margin:-5px 0 10px;font-family:'Nunito',sans-serif;font-size:16px;font-weight:500;line-height:24px;color:var(--sg-sum)}
${S} .mr-l-side{padding:0;border-radius:0;background:none;box-shadow:none}
${S} .mr-l-side .mr-thumb{margin-bottom:15px;border-radius:0}
${S} .mr-l-side .mr-thumb img,${S} .mr-l-side .mr-thumb .sb-img-empty{border-radius:0}
${S} .mr-l-side .mr-ctitle{margin:0 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:22px;font-weight:600;line-height:30px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
${S} .mr-boxed .mr-l-side{background:#fff;box-shadow:0 0 2px #0000004d}
${S} .mr-boxed .mr-l-side .mr-ctitle{padding:0 15px 2px}

${S} .mr-pager{display:none;justify-content:center;margin:31px 0 0;padding:2px 0}
${S}.sb-js .mr-pager,${S} .mr-pager.edit{display:flex}
${S} .mr-pager button{width:47px;height:47px;margin-left:-1px;padding:0;border:1px solid #ddd;border-radius:3px;background:#fff;color:#212121;font:inherit;font-size:16px;line-height:45px;cursor:pointer;transition:background-color .3s,color .3s,border-color .3s}
${S} .mr-pager button:first-child{margin-left:0;border-radius:16px 3px 3px 16px}
${S} .mr-pager button:last-child{border-radius:3px 16px 16px 3px}
${S} .mr-pager button:only-child{border-radius:16px}
${S} .mr-pager button:hover,${S} .mr-pager button.on{border-color:var(--mr-active);background:var(--mr-active);color:#fff}
${S}.sb-js [data-mr-hide]{display:none}

${S} .mr-show{padding:50px 0;background:var(--mr-soft)}
${S} .mr-show-in{max-width:1250px;margin:0 auto;padding:10px;box-sizing:border-box}
${S} .mr-media{position:relative}
${S} .mr-media-view{overflow:hidden}
${S} .mr-media-track{display:flex;transition:transform .5s ease}
${S} .mr-slide{position:relative;display:block;flex:0 0 100%;height:450px;background:#111}
${S} .mr-slide img,${S} .mr-slide .sb-img-empty{display:block;width:100%;height:100%;object-fit:cover}
${S} .mr-art{display:none!important}
${S} .mr-art.d{display:block!important}
${S} .mr-no-d{display:none!important}
${S} .mr-thumbs{margin-top:10px;overflow:hidden}
${S} .mr-thumbs-track{display:flex;gap:10px;transition:transform .5s ease}
${S} .mr-thumb-btn{position:relative;flex:0 0 calc((100% - 40px)/5);min-width:0;padding:0;border:0;aspect-ratio:238/102;overflow:hidden;background:#111;cursor:pointer}
${S} .mr-thumb-btn::after{content:"";position:absolute;inset:0;background:#0000004d;transition:background-color .5s}
${S} .mr-thumb-btn.on::after{background:transparent}
${S} .mr-thumb-btn img,${S} .mr-thumb-btn .sb-img-empty{display:block;width:100%;height:100%;object-fit:cover}
${S} .mr-arrows button{position:absolute;top:215px;z-index:2;display:flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;background:none;color:#edededE6;cursor:pointer}
${S} .mr-arrows svg{width:20px;height:20px;fill:currentColor}
${S} .mr-arrows button:first-child{left:10px}
${S} .mr-arrows button:last-child{right:10px}
${S} .mr-rev{margin-top:20px}
${S} .mr-rev .sg-car{margin-top:0;padding:0 30px}
${S} .mr-rev .sg-car .sb-cslider-track{gap:10px}
${S} .mr-rev .sg-t{flex:0 0 100%;padding:0;border:1px solid #e1e8ed;border-radius:5px;background:#fff;font-family:'Roboto',sans-serif}
${S} .mr-rev .sg-t-head{align-items:flex-start;gap:9px;margin:0;padding:15px 15px 6px;border-bottom:1px solid #e1e8ed}
${S} .mr-rev .sg-t-head img{width:36px;height:36px;border-radius:999px}
${S} .mr-rev .sg-t-head>div{display:flex;flex-direction:column;line-height:21px}
${S} .mr-rev .sg-t-name{font-size:14px;font-weight:600;line-height:21px;color:#1c2022}
${S} .mr-rev .sg-stars{font-size:17px;line-height:21px;letter-spacing:0;color:#f0ad4e}
${S} .mr-t-ico{display:flex;margin-left:auto;color:#262626}
${S} .mr-t-ico svg{width:17px;height:17px}
${S} .mr-rev .sg-t p{margin:0;padding:6px 15px 15px;font-size:14px;font-weight:400;line-height:20px;color:#333}
${S} .mr-rev .sg-car .sb-cslider-nav button{top:calc(50% - 10px);display:flex;width:20px;height:20px;color:#edededE6}
${S} .mr-rev .sg-car .sb-cslider-nav button:first-child{left:10px}
${S} .mr-rev .sg-car .sb-cslider-nav button:last-child{right:10px}
${S} .mr-rev .sb-cslider-nav svg{width:20px;height:20px;fill:currentColor}
${S} .mr-rev .sg-dots{gap:12px;height:29px;margin-top:11px;padding:11px 0 0;box-sizing:border-box}
${S} .mr-rev .sg-dots button{width:6px;height:6px;background:#000;opacity:.2}
${S} .mr-rev .sg-dots button.on{background:#000;opacity:1}

${S} .mr-list{max-width:1264px;margin:0 auto;padding:90px 24px 50px;box-sizing:border-box}
${S} .mr-list-bar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:40px;padding:20px;margin-bottom:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif}
${S} .mr-list-bar form{display:contents}
${S} .mr-list .sg-search-box{display:flex;max-width:none;margin-top:15px}
${S} .mr-list .sg-search input[type=search]{flex:1;min-width:0;height:72px;box-sizing:border-box;padding:16px;border:1px solid #cdcdcd;border-radius:0;background:#fff;color:#7a7a7a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:16px;line-height:24px}
${S} .mr-list .sg-search input[type=search]:focus{border-color:#cdcdcd}
${S} .mr-list .sg-search-box button{flex:none;margin-left:8px;padding:24px;border-radius:0;background:#2d2d2d;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:16px;font-weight:400;line-height:24px}
${S} .mr-list .sg-search-box button:hover{background:#2d2d2d;opacity:.9}
${S} .mr-list .sg-search-cats{display:block}
${S} .mr-list .sg-search-cats strong{display:block;margin:8px 0 16px;font-size:20px;font-weight:500;line-height:24px;color:#333}
${S} .mr-list .sg-search select{width:100%;height:39px;padding:8px 16px;border:1px solid #666;border-radius:3px;background:#efefef;color:#000;font-weight:400;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans',sans-serif;font-size:16px}
${S} .mr-list .mr-grid{margin:0 15px;gap:30px}

${S} .mr-foot{padding:100px 0 50px;background:#000;font-family:'Montserrat',sans-serif}
${S} .mr-foot-in{display:flex;flex-direction:column;gap:50px;max-width:1140px;margin:0 auto}
${S} .mr-foot-row{display:grid;grid-template-columns:197fr 224fr 224fr 197fr 197fr;gap:20px;padding:10px}
${S} .mr-foot-row>*{display:flex;flex-direction:column;align-items:flex-start;min-width:0;padding:10px}
${S} .mr-foot-row>.logo{justify-content:center}
${S} .mr-foot-row img{display:block;max-width:100%;height:auto}
${S} .mr-foot h2{margin:0 0 20px;font-size:20px;font-weight:600;line-height:20px;color:#f7f9ff}
${S} .mr-foot ul{display:flex;flex-direction:column;gap:3px;margin:0;padding:0;list-style:none;font-family:'Roboto',sans-serif}
${S} .mr-foot li{display:flex}
${S} .mr-foot a{color:#fff;font-size:16px;line-height:24px;white-space:nowrap;transition:color .3s}
${S} .mr-foot ul a:hover{color:var(--mr-active)}
${S} .mr-foot-social{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:40px}
${S} .mr-foot-social a{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:var(--mr-active);color:#fff;transition:opacity .3s}
${S} .mr-foot-social a:hover{opacity:.9}
${S} .mr-foot-social svg{width:16px;height:16px}
${S} .mr-foot-bar{padding-top:30px;border-top:1px solid #eaecf0;font-size:14px;font-weight:400;line-height:24px;color:#fff;text-align:center}

${S} main>.sb-block:first-child .sg-search{padding-top:70px}
${S} .sg-cat-bar{max-width:1120px;padding:20px 10px;font-family:'Roboto',sans-serif;font-size:38px;font-weight:600;line-height:38px}
${S} .sg-cat-bar strong{font-size:40px;font-weight:600;line-height:40px}
${S} .sg-cat-bar .sg-btn{padding:12px 24px;border-radius:5px;font-size:20px;font-weight:500;line-height:20px}
${S} .sg-posts.sg-sec{padding:10px 10px 70px}
${S} .sg-posts-in{max-width:1140px}
${S} .sg-l-archive{overflow:hidden;border-radius:3px;background:#fff;box-shadow:0 0 10px #00000026}
${S} .sg-grid:has(>.sg-l-archive){gap:35px 30px}
${S} .sg-l-archive .sg-thumb{margin:0 0 20px;border-radius:0}
${S} .sg-l-archive .sg-thumb img,${S} .sg-l-archive .sg-thumb .sb-img-empty{height:237px;border-radius:0}
${S} .sg-l-archive .sg-badge{left:auto;right:0;top:0;margin:10px;padding:7.2px 14.4px;border-radius:999px;font-family:'Roboto',sans-serif;font-size:12px;font-weight:500;line-height:12px;text-transform:uppercase}
${S} .sg-l-archive .sg-cbody{gap:0;padding:0 30px}
${S} .sg-l-archive .sg-sc-title{margin:0 0 30px;font-family:'Roboto',sans-serif;font-size:21px;font-weight:600;line-height:1.2;color:#000}
${S} .sg-l-archive .sg-more-link{margin-bottom:20px;font-family:'Roboto',sans-serif;font-size:12px;font-weight:500;line-height:18px;text-transform:uppercase;color:var(--mr-active)!important}

${S} .mr-cats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;max-width:1152px;margin:0 auto;padding:20px 0;box-sizing:border-box}
${S} .mr-cat{display:flex;flex-direction:column;min-width:0;padding:10px;border:1px solid #333;border-radius:25px;overflow:hidden}
${S} .mr-cat img,${S} .mr-cat .sb-img-empty{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;transition:opacity .5s}
${S} .mr-cat:hover img{opacity:.8}
${S} .mr-cat span{display:block;height:120px;padding:32px;box-sizing:border-box;background:#000 var(--mr-strip,none) 50% 50%/cover no-repeat;font-family:'Roboto',sans-serif;font-size:24px;font-weight:600;line-height:24px;color:#fff;text-align:center}
${S} .sg-blogs-sec{padding:70px 20px 30px}
${S} .sg-blogs{gap:70px 20px;max-width:1120px}
${S} .sg-blog{flex:0 0 calc((100% - 40px)/3);padding:10px;border:3px solid #000;box-sizing:border-box}
${S} .sg-blog:hover{background:none;transform:translateY(-4px)}
${S} .sg-blog strong{margin-top:20px;font-family:'Roboto',sans-serif;font-size:30px;font-weight:600;line-height:30px}
${S} main>[data-block-type=button]:last-child>.sb-container{padding:50px 10px 150px}
${S} .mr-cats-back{padding:50px 10px 150px;text-align:center}
${S} .sb-btn-primary,${S} .mr-cats-back a{display:inline-block;padding:12px 24px;border-radius:5px;background:var(--mr-active);color:#fff;font-family:'Roboto',sans-serif;font-size:20px;font-weight:500;line-height:20px;transition:background-color .3s}
${S} .sb-btn-primary:hover,${S} .mr-cats-back a:hover{background:#000}

${S} .mr-bio{padding:48px 10px 55px;background:#fff;text-align:center;color:#1c2448}
${S} .mr-bio-in{width:280px;max-width:100%;margin:0 auto}
${S} .mr-bio-img{display:block;width:115px;height:115px;margin:0 auto 31px;border-radius:50%;object-fit:cover}
${S} .mr-bio h1{margin:0;font-family:'Roboto',sans-serif;font-size:36px;font-weight:600;line-height:42px;color:#1c2448}
${S} .mr-bio p{margin:24px 0 0;font-family:'Roboto',sans-serif;font-size:16px;font-weight:300;line-height:24px;color:#324a6d}
${S} .mr-bio-icons{display:flex;flex-wrap:wrap;justify-content:center;gap:20px 29px;margin-top:44px}
${S} .mr-bio-icons a{display:flex;align-items:center;height:25px;color:#1c2448}
${S} .mr-bio-icons svg{width:25px;height:25px}
${S} .mr-bio-links{display:flex;flex-direction:column;gap:22px;margin-top:31px}
${S} .mr-bio-links a{display:block;padding:17px 20px;border-radius:20px;background:#467ff7;color:#fff;font-family:'Roboto',sans-serif;font-size:16px;font-weight:500;line-height:20px}
.sb-prose${S} main{padding-bottom:100px}
.sb-prose${S} main>.sb-block:first-child{padding-top:50px}
.sb-prose${S} main .sb-block>.sb-container{width:min(1140px,100% - 40px);max-width:none;margin:0 auto;padding:0}
.sb-prose${S} main>.sb-block:first-child h1{margin:0 0 44px;font-family:'Roboto',sans-serif;font-size:40px;font-weight:600;line-height:1;text-align:center;color:#000}
.sb-prose${S} main .sb-heading h2{margin:8px 0 16px;font-family:'Roboto',sans-serif;font-size:32px;font-weight:500;line-height:1.2;color:#7a7a7a}
.sb-prose${S} main .sb-text,.sb-prose${S} main .sb-text p,.sb-prose${S} main .sb-text li{font-family:'Roboto',sans-serif;font-size:16px;font-weight:400;line-height:24px;color:#7a7a7a}
.sb-prose${S} main .sb-text p{margin:24px 0}
.sb-prose${S} main .sb-text ul{margin:0;padding:0 0 0 40px;list-style:disc}
.sb-prose${S} main .sb-text li{margin:0;padding:0}
.sb-prose${S} main .sb-text li::before{content:none}
${S} .mr-nf{padding-top:44px}
${S} .mr-nf-top{display:grid;grid-template-columns:402fr 652fr;align-items:center;gap:20px;max-width:1094px;margin:0 auto;padding:10px}
${S} .mr-nf-img{text-align:center}
${S} .mr-nf-img img{display:inline-block;width:64%;height:auto;vertical-align:middle}
${S} .mr-nf h1,${S} .mr-nf h2{margin:0;font-family:'Roboto',sans-serif;font-size:47px;font-weight:600;line-height:1;text-align:center;color:#000}
${S} .mr-nf h1{color:#00011d}
${S} .mr-nf-in{max-width:1140px;margin:0 auto;padding:10px 10px 0;box-sizing:content-box}
${S} .mr-nf-in h2{margin:70px 0 20px}
${S} .mr-nf-posts+h2{margin-top:90px}
${S} .mr-nf-posts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:35px 30px}
${S} .mr-nf-thumb{display:block;aspect-ratio:204/134.625;margin-bottom:12px;overflow:hidden}
${S} .mr-nf-thumb img{display:block;width:100%;height:100%;object-fit:cover;transform:scale(1.01)}
${S} .mr-nf-post h3{margin:0;font-family:'Roboto',sans-serif;font-size:18px;font-weight:600;line-height:1.2}
${S} .mr-nf-post h3,${S} .mr-nf-post h3 a{display:block;overflow:visible;-webkit-line-clamp:unset}
${S} .mr-nf-post h3 a{color:#54595f}
${S} .mr-nf-btns{display:flex;flex-direction:column;align-items:center;gap:20px;margin-top:30px;padding:0 10px 90px}
${S} .mr-nf-btns a{display:inline-block;padding:18px 32px;border-radius:1511px;background:linear-gradient(228deg,#000 0%,#a32db7 100%);color:#fff;font-family:'Montserrat',sans-serif;font-size:18px;font-weight:500;line-height:1;text-align:center;transition:all .3s}
${S} .mr-nf-btns a+a{background:linear-gradient(113deg,#a32db7 0%,#6617ff 71%)}

${S} .mr-fun{display:flex;flex-direction:column;align-items:center;min-height:100vh;padding:60px 20px;box-sizing:border-box;background:#000 var(--mr-img) center/cover no-repeat;color:#fff;text-align:center;font-family:'Montserrat',sans-serif}
${S} .mr-fun-in{width:100%;max-width:900px;margin:auto}
${S} .mr-btn{display:inline-block;padding:18px 60px;border:0;border-radius:5px;background:var(--mr-gold);color:#000!important;font-family:'Work Sans',sans-serif;font-size:20px;font-weight:400;line-height:1.2;cursor:pointer;transition:filter .3s}
${S} .mr-btn:hover{background:var(--mr-gold);filter:brightness(1.05)}
${S} .mr-btn.strong{padding:15px 50px;font-weight:600}
${S} .mr-btn.video{font-family:'Montserrat',sans-serif;font-weight:700}
${S} .mr-vsl h1{margin:0 0 14px;font-family:'Montserrat',sans-serif;font-size:45px;font-weight:700;line-height:1.2;color:#fff}
${S} .mr-vsl p{margin:0 0 24px;font-size:18px;color:#fff}
${S} .mr-video{position:relative;width:100%;max-width:800px;margin:0 auto 30px;aspect-ratio:16/9;background:#000}
${S} .mr-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
${S} .mr-vsl-btn{display:block}
${S}.sb-js:not(.sb-ed) .mr-vsl-btn{visibility:hidden;opacity:0}
${S}.sb-js:not(.sb-ed) .mr-vsl-btn.on{visibility:visible;opacity:1;transition:opacity 2s ease}
${S} .mr-vsl-btn.on .mr-btn{animation:mr-pulse .7s infinite alternate}
@keyframes mr-pulse{0%{transform:scale(1)}100%{transform:scale(1.07)}}
${S} .mr-step{margin:0 auto 40px;max-width:760px}
${S} .mr-step h2{margin:0 0 16px;font-family:'Roboto',sans-serif;font-size:25px;font-weight:600;color:#6ec1e4}
${S} .mr-step p{margin:0 0 18px;font-size:18px;font-weight:600;line-height:1.1}
${S} .mr-step ul{margin:0 0 24px;padding:0;list-style:none;text-align:left}
${S} .mr-step li{margin:0 0 10px;font-size:18px;font-weight:600;line-height:1.3}
${S} .mr-step li::before{content:"✓ ";color:var(--mr-green)}
${S}.sb-js:not(.sb-ed) .mr-flow .mr-step{display:none;opacity:0;transition:opacity .6s ease}
${S}.sb-js:not(.sb-ed) .mr-flow .mr-step.show{display:block}
${S}.sb-js:not(.sb-ed) .mr-flow .mr-step.vis{opacity:1}
${S} .mr-quiz-q{margin:0 0 28px;font-family:'Trebuchet MS','Lucida Grande',sans-serif;font-size:24px;font-weight:300;letter-spacing:.5px;line-height:1.3;color:#fff}
${S} .mr-final-title{margin:0 0 20px;font-size:24px;font-weight:600}
${S} .mr-answers{display:flex;flex-direction:column;align-items:center;gap:12px}
${S} .mr-answers .mr-btn{width:100%;max-width:520px;padding:16px 24px}
${S} .mr-load{margin:0 0 20px;font-size:20px;font-weight:600}
${S} .mr-bar{width:90%;height:15px;margin:0 auto;overflow:hidden;border-radius:50px;background:#e9ecef}
${S} .mr-bar-fill{height:100%;width:5%;border-radius:20px;background-color:var(--mr-green);background-image:linear-gradient(45deg,#ffffff26 25%,transparent 25%,transparent 50%,#ffffff26 50%,#ffffff26 75%,transparent 75%);background-size:1rem 1rem;animation:mr-stripes 1s linear infinite;color:#fff;font-size:11px;line-height:15px;text-align:center}
${S} .mr-bar.done .mr-bar-fill{background-image:none;animation:none}
@keyframes mr-stripes{from{background-position:1rem 0}to{background-position:0 0}}
${S} .mr-done{display:none;margin-top:16px;font-size:20px;font-weight:700}
${S} .mr-bar.done~.mr-done{display:block}
${S} .mr-capture h1{margin:0 0 24px;font-family:'Montserrat',sans-serif;font-size:24px;font-weight:700;line-height:1.3;color:#fff}
${S} .mr-capture form{display:flex;flex-direction:column;gap:14px;max-width:480px;margin:0 auto}
${S} .mr-capture input{padding:16px;border:0;border-radius:5px;font:inherit;font-size:16px}
${S} .mr-capture .mr-btn{width:100%}
${S} .mr-notice{margin-top:12px;font-size:13px;color:#ffd78a}

@media (max-width:1024px){${tablet(S)}}
@media (max-width:767px){${mobile(S)}}
${tablet(`${S}.sb-narrow`)}
${mobile(`${S}.sb-narrow`)}
`;
