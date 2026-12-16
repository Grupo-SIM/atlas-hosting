import { ddStacked } from "./dropdown.js";
/**
 * Variante "seguidores" (`theme.variant = "seguidores"`): blog de marketing claro com roxo `#6F4CCE`, marca-texto
 * amarelo-limão e cabeçalho que some ao rolar, medida no seguidoresemalta.com (WordPress + Elementor). Tudo fica sob
 * `.sb-sg`, então as outras variantes não mudam.
 *
 * Breakpoints do original: tablet ≤ 1024 e celular ≤ 767. O preview estreito do editor (`.sb-narrow`) não enxerga
 * media query, então cada regra de tela pequena existe duas vezes. Inventário: `plans/seguidoresemalta-inventario.md`.
 */
export const isSeguidores = (theme: Record<string, string>) =>
  theme.variant === "seguidores";

/** Fontes que a variante usa fora do tema (cards, banners, menu, post); fixas, nunca texto do usuário. */
export const SEGUIDORES_EXTRA_FONTS = ["Nunito", "Roboto", "Poppins"] as const;

const safe = (v: string | undefined, fallback: string) =>
  v && !/[;{}<>]/.test(v) ? v : fallback;

/** Tokens extras: marca-texto, fundo lilás, títulos, roxos de hover e resumo dos cards. */
export function seguidoresVars(
  theme: Record<string, string>
): Record<string, string> {
  return {
    "--sg-active": safe(theme.active, "#6617ff"),
    "--sg-blue": safe(theme.blue, "#2962ff"),
    "--sg-lime": safe(theme.lime, "#ebfe00"),
    "--sg-soft": safe(theme.soft, "#f7f4ff"),
    "--sg-sum": safe(theme.summary, "#2c495f"),
    "--sg-title": safe(theme.title, "#000000"),
    "--sg-violet": safe(theme.violet, "#8261db"),
  };
}

const S = ".sb-sg";

const tablet = (x: string) => `
${x} .sg-h,${x} .sg-heading h1,${x} .sg-heading h2,${x} .sg-heading h3{font-size:50px}
${x} .sg-sec{padding:70px 30px}
${x} .sg-head-in{padding:18px 30px 19px}
${x} .sg-logo{width:30%}
${x} .sg-burger{display:flex}
${x} .sg-nav{display:none;position:absolute;top:100%;left:0;right:0;flex-direction:column;gap:0;padding:0;background:#fff}
${x} .sg-nav a{display:block;padding:12px 0;font-size:15px;text-align:center}
${x} .sg-nav a:hover{background:#fff}
${x} .sg-head>.sb-burger-input:checked~.sg-head-in .sg-nav{display:flex}
${ddStacked(`${x} .sg-nav`)}
${x} .sg-hero-in{flex-direction:column;padding:100px 30px 0}
${x} .sg-hero-copy{width:100%;padding-bottom:70px;align-items:center;text-align:center}
${x} .sg-hero h1{font-size:50px}
${x} .sg-hero-text{width:701px;max-width:100%;margin:0 auto;font-size:14px}
${x} .sg-hero-art{width:80%;align-self:center;margin:0 0 160px}
${x} .sg-grid.c3,${x} .sg-grid.c4{grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .sg-sc-title{font-size:22px;line-height:26px}
${x} .sg-posts.side .sg-posts-in{display:block}
${x} .sg-posts.side .sg-posts-copy{padding:0 0 70px;text-align:center}
${x} .sg-posts.side .sg-posts-cta{text-align:center;margin-top:30px}
${x} .sg-counters-in{grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .sg-products-in{grid-template-columns:minmax(0,1fr)}
${x} .sg-pcol.right{padding:30px 0 0}
${x} .sg-pcol.left{padding-right:0}
${x} .sg-social-in{flex-direction:column}
${x} .sg-social-in>*{width:100%}
${x} .sg-social-copy{padding:30px 0 0;text-align:center}
${x} .sg-comm-in{flex-direction:column-reverse}
${x} .sg-comm-in>*{width:100%}
${x} .sg-comm-copy{padding:0 0 70px;text-align:center}
${x} .sg-comm-copy p{margin-left:70px;margin-right:70px}
${x} .sg-comm-art img{width:55%}
${x} .sg-t{flex-basis:100%}
${x} .sg-blogs-sec{padding:70px 40px}
${x} .sg-blog{flex-basis:calc((100% - 30px)/2)}
${x} .sg-ccards-in{grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .sg-banner-title h1{font-size:55px}
${x} .sg-banner-box{background-position:0 -120px}
${x} .sg-foot-cols{flex-wrap:wrap;padding:0 30px}
${x} .sg-foot-cols>*{width:100%}
${x} .sg-foot-cols>.c2{width:35%}
${x} .sg-foot-cols>.c3{width:40%}
${x} .sg-foot-cols>.c4{width:25%}
${x} .sg-foot-cta{padding:50px;margin-left:30px;margin-right:30px}
${x} .sg-foot-dark{padding-top:230px}
${x} .sg-post{grid-template-columns:minmax(0,1fr)}
${x} .sg-post-cover{height:470px}
${x} .sg-post-cat{font-size:14px}
${x} .sg-post-content{font-size:14px}
`;

const mobile = (x: string) => `
${x} .sg-h,${x} .sg-heading h1,${x} .sg-heading h2,${x} .sg-heading h3{font-size:45px}
${x} .sg-sec{padding:70px 20px}
${x} .sg-head-in{padding:12px 20px}
${x} .sg-logo{width:65%}
${x} .sg-hero-in{padding:100px 20px 0}
${x} .sg-hero h1{font-size:37px}
${x} .sg-hero-text{width:321px}
${x} .sg-hero-btn .sg-btn{width:316px;max-width:100%}
${x} .sg-hero-art{width:100%}
${x} .sg-grid.c1,${x} .sg-grid.c2,${x} .sg-grid.c3,${x} .sg-grid.c4{grid-template-columns:minmax(0,1fr)}
${x} .sg-counters-in{grid-template-columns:minmax(0,1fr)}
${x} .sg-counter{padding-bottom:50px}
${x} .sg-pcard{padding-top:200px}
${x} .sg-pcard-btn{justify-content:flex-start}
${x} .sg-social-copy{order:-1;padding:0 0 70px}
${x} .sg-collage{order:2}
${x} .sg-blogs-sec{padding:70px 20px 70px}
${x} .sg-blog{flex-basis:100%}
${x} .sg-ccards-in{grid-template-columns:minmax(0,1fr);width:100%}
${x} .sg-banner-box{padding:1em;background-position:0 0}
${x} .sg-banner-title{width:100%;padding:1em}
${x} .sg-banner-title h1{font-size:45px}
${x} .sg-search h2{font-size:30px}
${x} .sg-search-row{flex-direction:column;align-items:stretch}
${x} .sg-foot-cols>*,${x} .sg-foot-cols>.c2,${x} .sg-foot-cols>.c3,${x} .sg-foot-cols>.c4{width:100%;text-align:center;margin-bottom:50px}
${x} .sg-foot-social{justify-content:center}
${x} .sg-foot-cta{padding:50px 30px;margin-left:20px;margin-right:20px}
${x} .sg-foot-cta p{width:100%}
${x} .sg-foot-dark{padding:230px 20px 0}
${x} .sg-foot-bar{flex-direction:column-reverse;gap:10px;text-align:center}
${x} .sg-post-cover{height:250px}
${x} .sg-post-title{font-size:23px;margin:12% 0}
${x} .sg-post-main{padding:15px}
${x} .sg-cat-bar{display:none}
`;

export const seguidoresCss = `
${S}{font-family:var(--sb-font-body);font-size:14px;font-weight:500;line-height:1.8em;color:var(--sb-fg)}
${S} main{padding-top:0!important}
${S} h1,${S} h2,${S} h3,${S} h4,${S} p{margin:0}
${S} img{max-width:100%}
${S} .sg-wrap{width:100%;max-width:1200px;margin:0 auto}
${S} .sg-sec{padding:100px 20px}
${S} .sg-soft{background:var(--sg-soft)}
${S} .sg-h,${S} .sg-heading h1,${S} .sg-heading h2,${S} .sg-heading h3{font-family:var(--sb-font-heading);font-size:58px;font-weight:700;line-height:1.3em;color:var(--sg-title)}
${S} .sg-hl{padding:0 .12em;background:var(--sg-lime);color:#000;box-decoration-break:clone;-webkit-box-decoration-break:clone}
${S} .sg-heading.center{text-align:center}
${S} .sg-heading.white h1,${S} .sg-heading.white h2,${S} .sg-heading.white h3{color:#fff}
${S} .sg-lead{font-size:18px;font-weight:500;line-height:1.8em}
${S} .sg-btn{display:inline-block;padding:15px 30px;border:0;border-radius:30px;background:#000;color:#fff!important;font-family:var(--sb-font-heading);font-size:15px;font-weight:600;line-height:1.2;text-align:center;cursor:pointer;transition:background-color .3s,color .3s}
${S} .sg-btn:hover{background:var(--sb-accent)}
${S} .sg-btn.white{background:#fff;color:#000!important}
${S} .sg-btn.white:hover{background:var(--sb-accent);color:#fff!important}
${S} .sb-lottie{display:block;width:100%;min-height:1px}
${S} .sb-lottie svg{display:block;width:100%;height:100%}
${S} .sb-lottie-ph{display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:80px;border:2px dashed var(--sb-accent);border-radius:12px;color:var(--sb-accent);font-size:13px;text-align:center}

${S}>.sb-block[data-block-type=sgHeader]{position:sticky;top:var(--sb-sticky-top,0px);z-index:60;height:0}
${S} .sg-head{position:absolute;top:0;left:0;right:0;background:transparent;transition:transform .35s ease,background-color .3s ease}
${S} .sg-head.is-scrolled{background:#fff}
${S} .sg-head.is-hidden{transform:translateY(-100%)}
${S} .sg-head-in{display:flex;align-items:stretch;justify-content:space-between;gap:10px;width:100%;max-width:1200px;margin:0 auto;padding:10px 0 15px}
${S} .sg-logo{width:20%;margin-top:10px;text-align:center}
${S} .sg-logo a{display:block}
${S} .sg-logo img{display:block;width:auto;max-width:100%;max-height:72px;margin:0 auto}
${S} .sg-nav{display:flex;flex-wrap:wrap;align-self:flex-end;justify-content:flex-end;gap:4px 14px;font-family:'Roboto',sans-serif;font-size:16px;font-weight:600;line-height:1.5}
${S} .sg-nav a{color:#000;transition:color .3s}
${S} .sg-nav a:hover,${S} .sg-nav a:focus{color:var(--sb-accent)}
${S} .sg-nav a[aria-current=page]{color:var(--sg-active)}
${S} .sg-burger{display:none;align-self:center;flex-direction:column;justify-content:center;gap:5px;width:28px;height:28px;cursor:pointer}
${S} .sg-burger i{display:block;height:3px;background:#000;border-radius:2px}

${S} .sg-hero{position:relative;background:var(--sg-soft)}
${S} .sg-hero::before{content:"";position:absolute;inset:0;background:var(--sg-ov,none) bottom right/cover no-repeat}
${S} .sg-hero-in{position:relative;display:flex;max-width:1200px;margin:0 auto;padding:150px 0}
${S} .sg-hero-copy{display:flex;flex-direction:column;justify-content:flex-end;width:60%}
${S} .sg-hero h1{margin-top:-20px;font-family:var(--sb-font-heading);font-size:60px;font-weight:700;line-height:1.3em;color:var(--sg-title)}
${S} .sg-hero-text{margin:0 200px 0 0;font-size:18px;line-height:1.8em}
${S} .sg-hero-btn{margin-top:20px}
${S} .sg-hero-art{position:relative;display:flex;flex-direction:column;width:40%}
${S} .sg-hero-art>.sb-lottie:first-child{position:relative;z-index:10;margin:-80px 0 -100px}
${S} .sg-hero-art>.sb-lottie:last-child{position:relative;z-index:10;width:auto;margin:-170px -50px -65px 240px}
${S} .sg-hero-photo{position:relative;z-index:5;display:block;width:100%;margin:-10px 0 -105px;border-radius:48px}

${S} .sg-posts-head{text-align:center}
${S} .sg-posts-copy .sg-lead{margin:0 0 30px}
${S} .sg-posts-in{display:flex;flex-direction:column;max-width:1200px;margin:0 auto}
${S} .sg-posts-cta{margin-top:40px;text-align:center}
${S} .sg-posts.side .sg-posts-in{display:grid;grid-template-columns:55% 45%;grid-template-areas:"grid copy" "grid cta"}
${S} .sg-posts.side .sg-grid-wrap{grid-area:grid;padding-right:30px}
${S} .sg-posts.side .sg-posts-copy{grid-area:copy;align-self:end;padding-left:70px;text-align:left}
${S} .sg-posts.side .sg-posts-cta{grid-area:cta;align-self:start;padding-left:70px;margin-top:0;text-align:left}
${S} .sg-posts.center-title .sg-posts-copy{max-width:700px;margin:0 auto 50px}
${S} .sg-grid{display:grid;gap:30px}
${S} .sg-grid.c1{grid-template-columns:minmax(0,1fr)}
${S} .sg-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr))}
${S} .sg-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
${S} .sg-grid.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
${S} .sg-card{display:flex;flex-direction:column;min-width:0;border-radius:10px;font-family:'Nunito',sans-serif}
${S} .sg-thumb{position:relative;display:block;margin-bottom:10px;overflow:hidden;border-radius:10px}
${S} .sg-thumb img,${S} .sg-thumb .sb-img-empty{display:block;width:100%;height:200px;border-radius:10px;object-fit:cover;transition:transform .5s ease}
${S} .sg-card:hover .sg-thumb img{transform:scale(1.04)}
${S} .sg-cbody{display:flex;flex:1;flex-direction:column;align-items:flex-start;gap:8px}
${S} .sg-sc-title{font-size:18px;font-weight:700;line-height:120%;color:#000}
${S} .sg-sc-title a{color:inherit;transition:color .3s}
${S} .sg-sc-title a:hover{color:var(--sb-accent)}
${S} .sg-sum{font-size:16px;font-weight:500;line-height:1.5;color:var(--sg-sum)}
${S} .sg-cat{font-size:14px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--sb-accent)}
${S} .sg-more-link{font-size:16px;font-weight:500;color:var(--sb-accent)!important}
${S} .sg-l-side .sg-sc-title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
${S} .sg-l-dark{padding:15px;background:var(--sb-accent)}
${S} .sg-l-dark .sg-sc-title,${S} .sg-l-dark .sg-sum{color:var(--sg-soft)}
${S} .sg-l-dark .sg-sc-title a:hover{color:var(--sg-lime)}
${S} .sg-l-dark .sg-more-link{padding:5px 40px;border:1px solid transparent;border-radius:30px;background:var(--sg-lime);color:var(--sb-accent)!important;transition:border-color .3s}
${S} .sg-l-dark .sg-more-link:hover{border-color:#7a64f2}
${S} .sg-l-list .sg-more-link,${S} .sg-l-archive .sg-pill{padding:10px 40px;border-radius:30px;background:var(--sb-accent);color:var(--sg-soft)!important;transition:background-color .3s}
${S} .sg-l-list .sg-more-link:hover{background:var(--sg-violet)}
${S} .sg-l-archive .sg-badge{position:absolute;left:12px;top:12px;padding:2px 12px;border-radius:30px;background:var(--sb-accent);color:#fff;font-size:13px;font-weight:700}
${S} .sg-l-archive .sg-more-link{font-weight:700}
${S} .sg-more{display:none;margin:40px auto 0}
${S}.sb-js .sg-more{display:block}
${S}.sb-js [data-sg-hide]{display:none}
${S} .sg-empty{padding:40px 0;text-align:center}

${S} .sg-counters-in{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));max-width:1200px;margin:0 auto}
${S} .sg-counter{text-align:center}
${S} .sg-num{display:block;font-family:var(--sb-font-heading);font-size:58px;font-weight:700;line-height:.8em;color:#000}
${S} .sg-ctitle{margin-top:20px;font-size:15px;font-weight:600;color:var(--sb-accent)}

${S} .sg-products-in{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));max-width:1200px;margin:0 auto}
${S} .sg-pcol{display:flex;flex-direction:column;gap:30px}
${S} .sg-pcol.left{justify-content:flex-end;padding-right:15px}
${S} .sg-pcol.right{padding-left:15px}
${S} .sg-pcol.left h2{margin-right:100px}
${S} .sg-pcol.left>.sg-lead{font-size:19px}
${S} .sg-pcard.first{margin-top:40px}
${S} .sg-pcard{position:relative;display:flex;flex-direction:column;justify-content:flex-end;padding:300px 30px 35px;overflow:hidden;border-radius:30px;background:var(--sg-img,#000) center/cover no-repeat}
${S} .sg-pcard::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,#000 100%);opacity:.8}
${S} .sg-pcard-btn{position:relative;display:flex;justify-content:flex-end}

${S} .sg-social-in{display:flex;align-items:center;max-width:1200px;margin:0 auto}
${S} .sg-collage{position:relative;display:grid;grid-template-columns:60% 40%;width:50%;padding:20px 0;background:#fff}
${S} .sg-collage::before{content:"";position:absolute;inset:0;background:var(--sg-ov,none) center/cover no-repeat;opacity:.1}
${S} .sg-collage a{position:relative;display:block}
${S} .sg-collage img{display:block;width:100%;transition:transform .3s ease}
${S} .sg-collage a:hover img{transform:scale(1.1)}
${S} .sg-collage a:nth-child(1){justify-self:end;width:80%;padding:30px 0 0}
${S} .sg-collage a:nth-child(2){justify-self:start;width:90%;padding:20px 0 0}
${S} .sg-collage a:nth-child(3){justify-self:center;width:77%}
${S} .sg-collage a:nth-child(4){justify-self:start;width:87%;margin-top:-30px;padding-left:10px}
${S} .sg-social-copy{width:50%;padding-left:70px}
${S} .sg-social-copy .sg-lead{margin-top:20px}

${S} .sg-comm-in{display:flex;align-items:center;max-width:1200px;margin:0 auto}
${S} .sg-comm-art{position:relative;width:55%;text-align:center;background:var(--sg-ov,none) center/cover no-repeat}
${S} .sg-comm-art img{width:85%;transition:transform .3s ease}
${S} .sg-comm-art:hover img{transform:translateY(-8px)}
${S} .sg-comm-copy{width:45%;padding-left:70px}
${S} .sg-comm-copy p{margin:20px 0 30px;font-size:18px}

${S} .sg-reviews{position:relative;padding:100px 30px;background:var(--sg-img,#6f4cce) center/cover no-repeat}
${S} .sg-reviews::before{content:"";position:absolute;inset:0;background:var(--sb-accent);opacity:.5}
${S} .sg-reviews-in{position:relative;max-width:1200px;margin:0 auto}
${S} .sg-car{position:relative;margin-top:40px;padding:0 40px}
${S} .sg-car .sb-cslider-track{display:flex;gap:30px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
${S} .sg-car .sb-cslider-track::-webkit-scrollbar{display:none}
${S} .sg-t{flex:0 0 calc((100% - 30px)/2);margin:0;padding:30px;border-radius:10px;background:#fff;scroll-snap-align:start}
${S} .sg-t-head{display:flex;align-items:center;gap:14px;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid #eee}
${S} .sg-t-head img{width:50px;height:50px;border-radius:50%;object-fit:cover}
${S} .sg-t-name{display:block;font-size:16px;font-weight:700;color:#000}
${S} .sg-stars{color:#f5b400;font-size:15px;letter-spacing:2px}
${S} .sg-t p{font-size:15px;line-height:1.7}
${S} .sg-car .sb-cslider-nav button{position:absolute;top:calc(50% - 30px);width:20px;padding:0;border:0;background:none;color:#fff;font-size:30px;line-height:1;cursor:pointer}
${S} .sg-car .sb-cslider-nav button:first-child{left:0}
${S} .sg-car .sb-cslider-nav button:last-child{right:0}
${S} .sg-dots{display:flex;justify-content:center;gap:10px;padding:26px 0 0}
${S} .sg-dots button{width:9px;height:9px;padding:0;border:0;border-radius:50%;background:#fff;opacity:.5;cursor:pointer}
${S} .sg-dots button.on{background:var(--sg-lime);opacity:1}

${S} .sg-blogs-sec{padding:100px 20px}
${S} .sg-blogs-sec h2{text-align:center;margin-bottom:50px}
${S} .sg-blogs{display:flex;flex-wrap:wrap;justify-content:center;gap:30px;max-width:1200px;margin:0 auto}
${S} .sg-blog{display:block;flex:0 0 calc((100% - 60px)/3);padding:20px;border:2px solid var(--sb-accent);border-radius:27px;text-align:center;transition:background-color .3s,transform .3s}
${S} .sg-blog:hover{background:var(--sg-soft);transform:translateY(-4px)}
${S} .sg-blog img,${S} .sg-blog .sb-img-empty{display:block;width:100%;height:auto;min-height:60px;border-radius:10px}
${S} .sg-blog strong{display:block;margin-top:20px;font-family:var(--sb-font-heading);font-size:30px;font-weight:700;line-height:1.3;color:#000}

${S} .sg-banner{padding:calc(150px + 2em) 1em 2em}
${S} .sg-banner-box{position:relative;display:flex;justify-content:center;max-width:1200px;margin:0 auto;padding:4em 2em;overflow:hidden;border-radius:25px;background:var(--sg-img,#6f4cce) var(--sg-pos,0 -220px)/cover no-repeat}
${S} .sg-banner-box::before{content:"";position:absolute;inset:0;background:var(--sg-veil,#000);opacity:.5}
${S} .sg-banner-title{position:relative;width:70%;padding:2em;border-radius:25px;text-align:center}
${S} .sg-banner-title h1{font-family:'Nunito',sans-serif;font-size:80px;font-weight:700;line-height:120%;color:var(--sg-soft)}

${S} .sg-search{max-width:1200px;margin:0 auto;padding:50px 20px 10px}
${S} .sg-search h2{font-family:'Roboto',sans-serif;font-size:40px;font-weight:900;line-height:1.3;color:#000;text-align:center}
${S} .sg-search-row{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:30px}
${S} .sg-search-box{display:flex;flex:1;max-width:620px}
${S} .sg-search input[type=search]{flex:1;min-width:0;padding:14px 20px;border:1px solid var(--sg-soft);border-radius:7px 0 0 7px;background:var(--sg-soft);color:#000;font:inherit;outline:0}
${S} .sg-search input[type=search]:focus{border-color:var(--sb-accent)}
${S} .sg-search-box button{padding:0 30px;border:0;border-radius:7px;background:#000;color:#fff;font:inherit;font-weight:600;cursor:pointer;transition:background-color .3s}
${S} .sg-search-box button:hover{background:var(--sb-accent)}
${S} .sg-search-cats{display:flex;align-items:center;gap:12px}
${S} .sg-search-cats strong{color:#000}
${S} .sg-search select{padding:14px 20px;border:1px solid var(--sg-soft);border-radius:30px;background:var(--sg-soft);color:#000;font:inherit}
${S} .sg-cat-bar{display:flex;align-items:center;justify-content:space-between;max-width:1200px;margin:0 auto;padding:30px 20px 0;font-size:20px;color:#000}
${S} .sg-cat-bar strong{font-weight:800}

${S} .sg-ccards-in{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:30px;width:80%;max-width:1200px;margin:0 auto;padding:20px 0 100px}
${S} .sg-ccard{display:block;overflow:hidden;border:1px solid #e4e4e4;border-radius:25px;background:#fff;transition:border-color .3s}
${S} .sg-ccard:hover{border-color:var(--sg-blue)}
${S} .sg-ccard-img{padding:10px 10px 0}
${S} .sg-ccard-img img,${S} .sg-ccard-img .sb-img-empty{display:block;width:100%;height:170px;border-radius:10px;object-fit:cover;background:var(--sg-soft);transition:transform .5s}
${S} .sg-ccard-name{display:flex;align-items:center;justify-content:center;min-height:120px;padding:10px;font-family:var(--sb-font-heading);font-size:24px;font-weight:700;line-height:1.3;color:#000;text-align:center}

${S} .sg-foot{position:relative}
${S} .sg-foot-cta-wrap{position:relative;z-index:5;max-width:1200px;margin:0 auto}
${S} .sg-foot-cta{position:relative;margin-bottom:-160px;padding:60px;overflow:hidden;border-radius:20px;background:var(--sb-accent);text-align:center}
${S} .sg-foot-cta::before{content:"";position:absolute;inset:0;background:var(--sg-ov,none) bottom right/cover no-repeat;opacity:.1}
${S} .sg-foot-cta>*{position:relative}
${S} .sg-foot-cta p{width:55%;margin:20px auto 0;font-size:17px;font-weight:500;line-height:1.8em;color:#efefef}
${S} .sg-foot-dark{padding:260px 0 0;background:#000;color:#bdbdbd}
${S} .sg-foot-cols{display:flex;max-width:1200px;margin:0 auto 70px}
${S} .sg-foot-cols>.c1{width:47.2%;padding-right:40px}
${S} .sg-foot-cols>.c2{width:17%}
${S} .sg-foot-cols>.c3{width:20%}
${S} .sg-foot-cols>.c4{width:15.8%}
${S} .sg-foot-logo img{display:block;width:55%;height:auto;margin:0 0 20px -25px}
${S} .sg-foot-dark h4{margin-bottom:14px;font-family:var(--sb-font-heading);font-size:25px;font-weight:700;line-height:1.4;color:#fff}
${S} .sg-foot-dark a{color:#bdbdbd;overflow-wrap:anywhere;transition:color .3s}
${S} .sg-foot-dark a:hover{color:var(--sb-accent)}
${S} .sg-foot-list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
${S} .sg-foot-about{margin:0 170px 20px 0}
${S} .sg-foot-social{display:flex;flex-wrap:wrap;gap:12px}
${S} .sg-foot-social a{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:#fff;color:var(--sb-accent);transition:background-color .3s,color .3s}
${S} .sg-foot-social a:hover{background:var(--sb-accent);color:var(--sg-soft)}
${S} .sg-foot-bar{display:flex;align-items:center;justify-content:space-between;max-width:1200px;margin:0 auto;padding:20px 0;border-top:1px solid #ffffff2e}
${S} .sg-foot-bar nav{display:flex;gap:20px}

${S} .sg-post{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;max-width:1200px;margin:0 auto 60px;padding:150px 20px 0}
${S} .sg-post img{border-radius:20px}
${S} .sg-post-main{min-width:0;padding:20px;border-radius:30px;background:#fff;box-shadow:0 0 24px rgba(0,0,0,.07)}
${S} .sg-post-cover{display:block;width:100%;height:530px;margin-bottom:8%;object-fit:cover;filter:brightness(105%)}
${S} .sg-post-cat{margin:0;font-family:'Poppins',sans-serif;font-size:16px;font-weight:300;letter-spacing:10px;text-align:center;text-transform:uppercase;color:#000}
${S} .sg-post-title{margin:4%  0;font-family:'Poppins',sans-serif;font-size:40px;font-weight:600;line-height:1em;text-align:center;color:#000}
${S} .sg-post-date{margin:0 0 12%;font-family:'Poppins',sans-serif;font-size:16px;font-weight:300;text-align:center;color:#000}
${S} .sg-post-content{font-family:'Poppins',sans-serif;font-size:17px;font-weight:300;line-height:1.8;letter-spacing:.2px;word-spacing:1px;color:var(--sb-fg)}
${S} .sg-post-content .sb-container{width:100%;max-width:none;margin:0;padding:0}
${S} .sg-post-content p{margin:0 0 1.2em}
${S} .sg-post-content h2,${S} .sg-post-content h3,${S} .sg-post-content h4{margin:2.5rem 0 1rem;font-family:'Poppins',sans-serif;line-height:1.3;color:#000}
${S} .sg-post-content h2{font-size:clamp(1.5rem,5vw,2rem)}
${S} .sg-post-content .sb-block:first-child h2{margin-top:0}
${S} .sg-post-content figure,${S} .sg-post-content .sb-image{margin:1rem 0 1.5rem;text-align:center}
${S} .sg-post-content img{display:block;max-width:100%;height:auto;margin:0 auto}
${S} .sg-post-content a{color:var(--sb-accent)}
${S} .sg-post-content a:hover{color:#000}
${S} .sg-side{position:relative}
${S} .sg-side form{margin-bottom:25px}
${S} .sg-side input[type=search]{width:100%;padding:12px 16px;border:1px solid var(--sg-soft);border-radius:30px;background:var(--sg-soft);font:inherit}
${S} .sg-side .sg-btn{width:100%;margin-top:10px}
${S} .sg-side-cats{position:sticky;top:calc(var(--sb-sticky-top,0px) + 100px);margin-bottom:25px}
${S} .sg-side-cats strong{display:block;margin-bottom:8px;color:#000}
${S} .sg-side-cats select{width:100%;padding:12px 16px;border:1px solid var(--sg-soft);border-radius:30px;background:var(--sg-soft);font:inherit}
${S} .sg-side-banner{position:sticky;top:calc(var(--sb-sticky-top,0px) + 200px)}
${S} .sg-side-banner img{display:block;width:100%}

${S} .sg-bio{display:flex;flex-direction:column;align-items:center;min-height:100vh;padding:60px 20px;background:var(--sg-img,var(--sg-soft)) center/cover no-repeat;text-align:center}
${S} .sg-bio-in{width:100%;max-width:560px}
${S} .sg-bio img.sg-avatar{display:block;width:110px;height:110px;margin:0 auto 18px;border-radius:50%;object-fit:cover}
${S} .sg-bio h1{font-family:var(--sb-font-heading);font-size:26px;font-weight:700;color:#000}
${S} .sg-bio p{margin:8px 0 28px;font-size:15px}
${S} .sg-bio-links{display:flex;flex-direction:column;gap:14px}
${S} .sg-bio-links .sg-btn{display:block;width:100%;padding:16px 20px}

${S}.sb-prose main .sb-container{width:min(900px,100% - 40px)}
${S}.sb-prose main .sb-text p{margin-bottom:1em;font-size:16px;line-height:1.8}
${S}.sb-prose main .sb-container h2{margin:1.6em 0 .5em;font-size:28px;line-height:1.4;color:#000}
${S}.sb-prose main .sb-list{margin:0 0 1em 1.2em;padding:0}

@media (max-width:1024px){${tablet(S)}}
@media (max-width:767px){${mobile(S)}}
${tablet(`${S}.sb-narrow`)}
${mobile(`${S}.sb-narrow`)}
`;

/*
 * Medidas do seguidoresemalta.com que só valem para este template. Ficam fora de `seguidoresCss` porque o Marketing
 * Raiz reaproveita aquele CSS (trocando o escopo), e cada ajuste aqui mudaria o outro template. Vêm depois do CSS base,
 * e as regras de tablet/celular do base são repetidas no fim para continuarem valendo por cima destas.
 */
const ownTablet = (x: string) => `
${x} .sg-search h2{font-size:40px;line-height:52px}
${x} .sg-search-row{flex-direction:row;align-items:flex-end;padding:30px}
${x} .sg-search-cats strong{font-size:19px;line-height:26.6px}
${x} .sg-l-list .sg-sc-title{font-size:22px;line-height:26px}
${x} .sg-ccards-in{row-gap:20px}
${x} #nao-encontrada .sb-container,${x} #nao-encontrada-texto .sb-container{margin:0 110px}
${x} #nao-encontrada h1{font-size:65px;line-height:84.5px}
${x}.sb-prose main .sb-text-title{font-size:26px;line-height:36.4px}
${x} .sg-post{grid-template-columns:minmax(0,1fr) 300px}
${x} .sg-post-cover{margin-bottom:56.8px}
${x} .sg-post-cat,${x} .sg-post-date{font-size:14px;line-height:21px}
${x} .sg-post-title{margin:39px 0 38px;font-size:30px;line-height:30px}
${x} .sg-post-date{margin-bottom:75px}
${x} .sg-cat-bar{align-items:flex-start;gap:47px}
${x} .sg-cat-bar>div{display:flex;align-items:flex-start;gap:10px}
${x} .sg-cat-bar strong{max-width:435px;font-size:65px;line-height:84.5px}
${x} .sg-posts:has(.sg-l-archive){padding:10px 10px 160px}
${x} .sg-grid:has(>.sg-l-archive){grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .sg-l-archive .sg-sc-title{font-size:21px;line-height:29.4px}
${x} .sg-ccard:nth-child(4n+5),${x} .sg-ccard:nth-child(4n+6){margin-top:20px}
${x} .sg-blogs-sec:not(:has(>h2)){padding:50px 10px 120px}
${x} .sg-blogs-sec:not(:has(>h2)) .sg-blogs{padding:20px 10px;row-gap:40px}
${x} .sg-blogs-sec:not(:has(>h2)) .sg-blog:nth-child(-n+3){padding-bottom:10px}
${x} .sg-foot-cta .sg-heading h2{margin-top:-10px}
${x} .sg-foot-cta p{font-size:14px;line-height:25.2px}
${x} .sg-foot-cols>.c1{width:100%;margin-bottom:51px;padding:0;text-align:center}
${x} .sg-foot-logo img{width:418px;margin:0 auto 20px}
${x} .sg-foot-about{margin:0 150px 29.4px}
${x} .sg-foot-social{justify-content:center}
${x} .sg-foot-dark h4{font-size:23px;line-height:32.2px}
${x} .sg-foot-bar{flex-direction:row;gap:0;text-align:left}
${x} .sg-blogs-sec{padding:70px 30px 40px}
${x} .sg-blogs-sec h2{margin:-10px 0 70px}
${x} .sg-blog{flex-basis:calc((100% - 40px)/3)}
${x} .sg-reviews{padding:70px 30px}
${x} .sg-reviews .sg-heading h2{margin:-10px 0 20px}
${x} .sg-car{margin:0 19px}
${x} .sg-car .sb-cslider-nav button:first-child{left:-9px}
${x} .sg-car .sb-cslider-nav button:last-child{right:-9px}
${x} .sg-comm-copy .sg-h{margin-top:-10px}
${x} .sg-social-in{flex-direction:row}
${x} .sg-social-in>*{width:50%}
${x} .sg-social-copy{order:0;padding:0 0 0 30px;text-align:left}
${x} .sg-social-copy .sg-h{margin-top:-10px}
${x} .sg-collage{order:0;padding-right:30px}
${x} .sg-collage a:nth-child(1){height:146px;padding:30px 70px 0 0}
${x} .sg-collage a:nth-child(1) img{width:83%}
${x} .sg-collage a:nth-child(2){height:146px}
${x} .sg-collage a:nth-child(2) img{width:76%}
${x} .sg-collage a:nth-child(3){height:142px;margin-top:31px}
${x} .sg-collage a:nth-child(3) img{width:70%}
${x} .sg-collage a:nth-child(4){height:142px;margin-top:31px}
${x} .sg-collage a:nth-child(4) img{width:80%;margin-top:-2px}
${x} .sg-pcol.left{text-align:center}
${x} .sg-pcol.left h2{margin:-10px 0 -10px}
${x} .sg-pcol.left>.sg-lead{margin:0 70px 4.4px;font-size:14px;line-height:25.2px}
${x} .sg-pcard-btn{justify-content:center;padding-left:50%}
${x} .sg-counters-in{row-gap:50px}
${x} .sg-num{font-size:55px}
${x} .sg-posts.side{padding:70px 30px}
${x} .sg-posts.side .sg-posts-in{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
${x} .sg-posts.side .sg-grid-wrap{padding:10px 10px 60px}
${x} .sg-posts.side .sg-grid{gap:31px 30px;padding:0 15px 30px}
${x} .sg-posts.side .sg-posts-copy{padding:0;text-align:center}
${x} .sg-posts.side .sg-posts-copy .sg-h{margin-top:-10px}
${x} .sg-posts.side .sg-lead{margin:20px 70px 14.4px}
${x} .sg-posts.side .sg-posts-cta{margin-top:20px;padding:0 0 70px;text-align:center}
${x} .sg-posts.center-title .sg-posts-copy{margin:-10px 0 80px}
${x} .sg-posts.center-title .sg-lead{width:701px;max-width:100%;margin:70px 0 -45.6px;font-size:14px;line-height:25.2px}
${x} .sg-hero-in{padding:100px 30px 0}
${x} .sg-hero-copy{padding:0 0 70px}
${x} .sg-hero h1{margin:5px 0 20px;line-height:65px}
${x} .sg-hero h1 .sg-hl{font-size:inherit;line-height:65px}
${x} .sg-hero-text{align-self:flex-start;margin:0 0 34.4px;line-height:25.2px}
${x} .sg-hero-art{width:100%;margin:0}
${x} .sg-hero-art>.sb-lottie:first-child{left:-20px;width:480px!important;max-width:none;margin:-96.5px auto 0}
${x} .sg-hero-photo{left:-20px;width:384px;margin:-52.5px auto 12px}
${x} .sg-hero-art>.sb-lottie:last-child{display:none}
${x} .sg-nav>.sb-dd>a{padding:12px 0}
${x} .sg-nav .sb-dd-menu a{padding:12px 0;font-size:.88em;font-weight:500}
${x} .sg-reviews{background-attachment:scroll}
`;

const ownMobile = (x: string) => `
${x} .sg-search h2{font-size:30px;line-height:39px}
${x} .sg-banner-box{padding:28px 1em}
${x} .sg-posts:has(.sg-l-list){padding-bottom:10px}
${x} .sg-ccards-in{width:auto;padding:20px 10px 140px}
${x} .sg-ccard:nth-child(4n+6){margin-top:0}
${x} #nao-encontrada .sb-container,${x} #nao-encontrada-texto .sb-container{margin:0 10px}
${x} #nao-encontrada h1{padding:0 10px;font-size:53px;line-height:68.9px}
${x}.sb-prose main .sb-text-title{font-size:24px;line-height:33.6px}
${x} .sg-post{grid-template-columns:minmax(0,1fr)}
${x} .sg-post-main{padding:0 15px}
${x} .sg-post-cover{margin-bottom:48.8px}
${x} .sg-post-title{margin:63px 0 64px;font-size:23px;line-height:23px}
${x} .sg-post-date{margin-bottom:63px}
${x} .sg-post-content h2{font-size:24px;line-height:31.2px}
${x} .sg-posts:has(.sg-l-archive){padding:10px 10px 160px}
${x} .sg-l-archive .sg-thumb img{aspect-ratio:2}
${x} .sg-blogs-sec:not(:has(>h2)) .sg-blogs{padding:10px;row-gap:20px}
${x} .sg-blogs-sec:not(:has(>h2)) .sg-blog{padding-bottom:10px}
${x} .sg-blogs-sec:not(:has(>h2)) .sg-blog:nth-child(1),${x} .sg-blogs-sec:not(:has(>h2)) .sg-blog:nth-child(4){padding-bottom:40px}
${x} .sg-search-row{flex-direction:column;align-items:stretch;gap:40px;padding:30px}
${x} .sg-search-box,${x} .sg-search-cats{flex:none}
${x} .sg-search-box{margin-top:3px}
${x} .sg-search-cats strong{font-size:18px;line-height:25.2px}
${x} .sg-foot-cta p{width:55%}
${x} .sg-foot-cols{margin-bottom:50px;padding:0}
${x} .sg-foot-cols>.c4{margin-bottom:0}
${x} .sg-foot-logo img{width:280px}
${x} .sg-foot-about{margin:0 20px 34.4px}
${x} .sg-foot-dark h4{font-size:22px;line-height:30.8px}
${x} .sg-foot-bar{flex-direction:column-reverse;align-items:center;padding:20px 0 30px;text-align:center}
${x} .sg-blogs-sec{padding:70px 20px 50px}
${x} .sg-blogs-sec h2{margin:-10px 0 50px}
${x} .sg-blogs{row-gap:21px}
${x} .sg-blog{flex-basis:100%}
${x} .sg-blog:nth-child(4){margin-top:20px}
${x} .sg-reviews{padding:70px 20px}
${x} .sg-car{margin:0 8.75px}
${x} .sg-car .sb-cslider-nav button:first-child{left:2px}
${x} .sg-car .sb-cslider-nav button:last-child{right:2px}
${x} .sg-comm-copy p{margin:20px 0 34.4px}
${x} .sg-comm-art img{width:100%}
${x} .sg-grid:has(>.sg-l-dark){margin-bottom:10px}
${x} .sg-posts.center-title .sg-posts-copy{margin-bottom:60px}
${x} .sg-posts.center-title .sg-lead{width:321px;margin:50px 0 -25.6px}
${x} .sg-social-in{flex-direction:column}
${x} .sg-social-in>*{width:100%}
${x} .sg-social-copy{text-align:center}
${x} .sg-collage{padding-right:0}
${x} .sg-collage a:nth-child(1){width:50%;height:103px;padding:10px 50px 0 0}
${x} .sg-collage a:nth-child(1) img{width:75%}
${x} .sg-collage a:nth-child(2){width:50%;height:103px;padding:0 0 0 10px}
${x} .sg-collage a:nth-child(2) img{width:52%}
${x} .sg-collage a:nth-child(3){height:116px}
${x} .sg-collage a:nth-child(3) img{width:55%}
${x} .sg-collage a:nth-child(4){height:116px}
${x} .sg-collage a:nth-child(4) img{width:61%;margin-top:-1px}
${x} .sg-pcol{gap:20px}
${x} .sg-pcol.left>.sg-lead{margin:0 0 14.4px}
${x} .sg-pcard.first{margin-top:50px}
${x} .sg-pcol.right{padding-top:20px}
${x} .sg-pcard-btn{justify-content:center;padding-left:0}
${x} .sg-counter{padding-bottom:0}
${x} .sg-num{font-size:50px}
${x} .sg-ctitle{font-size:14px}
${x} .sg-btn{font-size:14px}
${x} .sg-posts.side{padding:70px 20px}
${x} .sg-posts.side .sg-posts-in{display:flex;flex-direction:column}
${x} .sg-posts.side .sg-grid-wrap{margin-bottom:30px;padding:10px}
${x} .sg-posts.side .sg-lead{margin:20px 0 14.4px}
${x} .sg-hero-in{padding:100px 20px 0}
${x} .sg-hero h1{margin:0 0 20px;line-height:48.1px}
${x} .sg-hero h1 .sg-hl{font-size:45px;line-height:58.5px}
${x} .sg-hero-text{align-self:flex-start;width:321px;margin:0 0 34.4px}
${x} .sg-hero-btn{align-self:flex-start;width:316px;max-width:100%;text-align:center}
${x} .sg-hero-btn .sg-btn{width:auto;font-size:14px}
${x} .sg-hero-art>.sb-lottie:first-child{left:0;width:430px!important;margin:-72.7px -40px 0}
${x} .sg-hero-photo{left:0;width:100%;margin:-36.8px 0 0}
${x} .sg-hero-art>.sb-lottie:last-child{display:block;width:200px!important;margin:-147.5px 0 -27.5px 150px}
`;

export const seguidoresOwnCss = `
${S} .sg-nav{gap:0;line-height:20px}
${S} .sg-nav>a,${S} .sg-nav>.sb-dd>a{padding:13px 20px}
${S} .sg-nav .sb-dd>a{gap:16px}
${S} .sg-nav .sb-dd-caret,${S} .sg-nav .sb-dd:hover>a .sb-dd-caret,${S} .sg-nav .sb-dd:focus-within>a .sb-dd-caret{width:0;height:0;margin:0;border:solid transparent;border-width:5px 5px 0;border-top-color:currentColor;transform:none;opacity:1}
${S} .sg-nav .sb-dd:hover>a,${S} .sg-nav .sb-dd:focus-within>a{color:var(--sb-accent)}
${S} .sg-nav .sb-dd-menu{min-width:156px;padding:0;border-radius:0;box-shadow:none}
${S} .sg-nav .sb-dd-menu a{padding:12px 20px;font-size:15px;font-weight:600;line-height:20px;color:#000}
${S} .sg-nav .sb-dd-menu a:hover,${S} .sg-nav .sb-dd-menu a:focus{background:none;color:var(--sb-accent)}
${S} .sg-hl{display:inline-block;padding:0;line-height:.8;box-decoration-break:slice;-webkit-box-decoration-break:slice}
${S} .sg-hero h1 .sg-hl{font-size:58px;line-height:1.3}
${S} .sg-btn{line-height:1}
${S} .sg-hero-copy{padding:10px}
${S} .sg-hero h1{margin:-20px 0 20px}
${S} .sg-hero-text{margin:0 0 34.4px}
${S} .sg-hero-btn{margin-top:0}
${S} .sg-hero-art>.sb-lottie:first-child{margin:-55px 0 -80px}
${S} .sg-hero-art>.sb-lottie:last-child{width:auto!important;margin:-145px -50px -65px 240px}
${S} .sg-hero-photo{margin:-10px 0 -85px}

${S} .sg-posts-cta{margin-top:20px}
${S} .sg-posts.side{padding:30px 20px 0}
${S} .sg-posts.side .sg-posts-in{grid-template-columns:minmax(0,654fr) minmax(0,535fr);grid-template-rows:1fr auto auto 1fr;grid-template-areas:"grid ." "grid copy" "grid cta" "grid .";column-gap:10px}
${S} .sg-posts.side .sg-grid-wrap{padding:10px 25px 59.4px}
${S} .sg-posts.side .sg-grid{padding-bottom:30px}
${S} .sg-posts.side .sg-posts-copy{align-self:auto}
${S} .sg-posts.side .sg-posts-copy .sg-h{margin-top:-15px}
${S} .sg-posts.side .sg-lead{margin:20px 0 14.4px;font-size:14px;line-height:25.2px}
${S} .sg-posts.side .sg-posts-cta{align-self:auto;margin-top:20px}
${S} .sg-posts.center-title .sg-posts-copy{max-width:none;margin:-15px 0 80px}
${S} .sg-posts.center-title .sg-lead{margin:20px 0 -15px}
${S} .sg-sc-title{padding-bottom:2px;font-family:'Nunito',sans-serif}
${S} .sg-card:not(.sg-l-side) .sg-sc-title{display:block;-webkit-line-clamp:none;line-clamp:none;overflow:visible}
${S} .sg-sum{line-height:25.2px}
${S} .sg-more-link{line-height:28.8px}
${S} .sg-grid:has(>.sg-l-card){padding:0 15px 30px}
${S} .sg-l-card{padding:15px 15px 0;background:#fff;box-shadow:0 0 2px rgba(0,0,0,.3)}
${S} .sg-l-card .sg-cbody,${S} .sg-l-side .sg-cbody,${S} .sg-l-dark .sg-cbody{gap:0}
${S} .sg-l-card .sg-sc-title,${S} .sg-l-card .sg-sum{margin-bottom:10px}
${S} .sg-l-side .sg-sc-title{margin-bottom:15px}
${S} .sg-l-side .sg-more-link{margin-bottom:30px}
${S} .sg-grid:has(>.sg-l-dark){margin:0 10px 61px;padding:0 15px 30px}
${S} .sg-l-dark{padding:15px 15px 30px}
${S} .sg-l-dark .sg-sc-title,${S} .sg-l-dark .sg-sum{margin-bottom:10px}
${S} .sg-l-dark .sg-more-link{padding:4px 39px}

${S} .sg-counter{margin-top:-10px}
${S} .sg-num{line-height:1.3em}
${S} .sg-ctitle{margin:0;line-height:2.5em}

${S} .sg-pcol.left h2{margin:-15px 100px 0 0}
${S} .sg-pcol.left>.sg-lead{margin:-10px 100px 4.4px 0}
${S} .sg-pcard.first{margin-top:60px}

${S} .sg-social-in{align-items:flex-start}
${S} .sg-collage{display:flex;flex-wrap:wrap;align-items:flex-start;padding:0}
${S} .sg-collage img{width:auto}
${S} .sg-collage a:nth-child(1){width:60%;height:160px;padding:30px 100px 0 0}
${S} .sg-collage a:nth-child(1) img{width:50%;margin-left:auto}
${S} .sg-collage a:nth-child(2){width:40%;height:160px;padding:0}
${S} .sg-collage a:nth-child(2) img{width:57%}
${S} .sg-collage a:nth-child(3){width:50%;height:158px;margin-top:50px;padding:20px 0 0}
${S} .sg-collage a:nth-child(3) img{width:46%;margin:0 auto}
${S} .sg-collage a:nth-child(4){width:50%;height:158px;margin-top:50px;padding:0 0 0 30px}
${S} .sg-collage a:nth-child(4) img{width:52%;margin-top:-7px}
${S} .sg-social-copy .sg-h{margin-top:-15px}
${S} .sg-social-copy .sg-lead{margin:20px 0 14.4px;font-size:14px;line-height:25.2px}

${S} .sg-comm-copy .sg-h{margin-top:-15px}
${S} .sg-comm-copy p{margin:20px 0 34.4px;font-size:14px;line-height:25.2px}

${S} .sg-reviews{padding:100px 0;background-attachment:fixed}
${S} .sg-reviews .sg-heading h2{margin:-15px 0 20px}
${S} .sg-car{margin:0 30px;padding:0}
${S} .sg-car .sb-cslider-track{gap:10px}
${S} .sg-t{flex:0 0 100%;padding:0;border:1px solid #e1e8ed;border-radius:5px}
${S} .sg-t-head{align-items:flex-start;gap:0;margin:0;padding:15px 15px 6px;border-bottom:1px solid #e1e8ed}
${S} .sg-t-head img{width:36px;height:36px;margin-bottom:6px}
${S} .sg-t-head>div{margin-left:9px;font-size:14px;line-height:21px}
${S} .sg-t-name{font-size:14px;line-height:21px;color:#1c2022}
${S} .sg-stars{display:block;color:#f0ad4e;font-size:14px;line-height:21px;letter-spacing:0}
${S} .sg-t-icon{display:flex;margin-left:auto;color:#262626}
${S} .sg-t-icon svg{width:17px;height:17px}
${S} .sg-t p{padding:6px 15px 15px;font-size:14px;line-height:20px;color:#7a7a7a}
${S} .sg-car .sb-cslider-nav button{height:20px;color:rgba(237,237,237,.9);font-size:0}
${S} .sg-car .sb-cslider-nav button::before{content:"";display:block;width:11px;height:11px;margin:4px 0 0 6px;border-left:2px solid;border-bottom:2px solid;transform:rotate(45deg)}
${S} .sg-car .sb-cslider-nav button:last-child::before{margin-left:2px;transform:rotate(-135deg)}
${S} .sg-car .sb-cslider-nav button:first-child{left:-20px}
${S} .sg-car .sb-cslider-nav button:last-child{right:-20px}
${S} .sg-dots{gap:12px;height:40px;padding:22px 0 0}
${S} .sg-dots button{width:6px;height:6px;background:#000;opacity:.2}
${S} .sg-dots button.on{background:#000;opacity:1}

${S} .sg-blogs-sec h2{margin:-15px 0 70px}
${S} .sg-blogs{gap:41px 20px;padding:10px}
${S} .sg-blog{display:flex;flex:0 0 calc((100% - 40px)/3);flex-direction:column;gap:20px;padding:10px;border-width:3px;transition:none}
${S} .sg-blog:nth-child(1),${S} .sg-blog:nth-child(4){padding-bottom:40px}
${S} .sg-blog:hover{background:none;transform:none}
${S} .sg-blog strong{margin-top:0}

${S} .sg-foot-cta{border-radius:0}
${S} .sg-foot-cta .sg-heading h2{margin-top:-15px}
${S} .sg-foot-cta p{margin:20px auto 14.4px}
${S} .sg-foot-logo img{width:53.8%}
${S} .sg-foot-about{margin:0 170px 24.4px 0}
${S} .sg-foot-social{gap:12.67px}
${S} .sg-foot-social a{width:30px;height:30px}
${S} .sg-foot-dark h4{margin-bottom:20px}
${S} .sg-foot-list{gap:0}
${S} .sg-foot-list li{line-height:25.2px}
${S} .sg-foot-list a{white-space:nowrap}
${S} .sg-foot-ico{display:inline-block;width:14px;height:14px;margin:0 8px -2px 0;fill:var(--sb-accent)}
${S} .sg-foot-bar{align-items:flex-start}
${S} .sg-foot-bar nav{padding-bottom:20px}
/* páginas internas: banner, busca (título + caixa + "Categorias") e lista com páginas */
${S} .sg-banner-box{max-width:1140px}
${S} .sg-search{max-width:1140px;padding:50px 0 0}
${S} .sg-search h2{line-height:52px}
${S} .sg-search-row{align-items:flex-end;gap:40px;margin-top:60px;padding:30px 20px}
${S} .sg-search-box{flex:1 1 0;max-width:none}
${S} .sg-search input[type=search]{padding:14px 30px;font-size:14px;line-height:19px}
${S} .sg-search-box button{flex:none;width:126px;margin-left:50px;padding:0;background:#2d2d2d;font-size:14px}
${S} .sg-search-cats{flex:1 1 0;flex-direction:column;align-items:stretch;gap:0}
${S} .sg-search-cats strong{margin:8px 0 16px;font-size:20px;font-weight:700;line-height:28px}
${S} .sg-search select{height:42px;padding:8px 16px;border:1px solid #666;border-radius:3px;background:#efefef;font-size:16px;font-weight:400}
${S} .sg-posts:has(.sg-l-list){padding:10px 25px 60px}
${S} .sg-posts:has(.sg-l-list) .sg-posts-in{max-width:1110px}
${S} .sg-l-list{padding:15px 15px 31px;background:#fff;box-shadow:0 0 2px rgba(0,0,0,.3)}
${S} .sg-l-list .sg-cbody{gap:0}
${S} .sg-l-list .sg-sc-title{display:block;margin-bottom:15px;padding-bottom:2px;font-size:18px;line-height:21.6px;-webkit-line-clamp:none;line-clamp:none;overflow:visible}
${S} .sg-cat-line{display:flex;align-items:center;gap:9px;height:22px;margin-bottom:13px;color:#646464}
${S} .sg-cat-line svg{width:17px;height:15px;stroke-linejoin:round;fill:none;stroke:currentColor;stroke-width:1.6}
${S} .sg-cat-line .sg-cat{font-family:'Manrope',sans-serif;font-size:15px;font-weight:300;line-height:19.5px;letter-spacing:0;text-transform:none}
${S} .sg-l-list .sg-sum{margin:-5px 0 10px;color:#2c495f}
${S} .sg-ccards-in{gap:40px 20px;width:80%;max-width:none;padding:20px 0 140px}
${S} .sg-ccard{padding:10px 10px 15px;border-color:#7a7a7a}
${S} .sg-ccard-img{padding:0}
${S} .sg-ccard-img img,${S} .sg-ccard-img .sb-img-empty{height:auto;aspect-ratio:1}
${S} .sg-ccard-name{display:block;min-height:115px;padding:24px;font-family:'Manrope',sans-serif;font-size:24px;line-height:33.6px}
${S} .sg-blogs-sec:not(:has(>h2)){padding:50px 0 120px}
${S} .sg-blogs-sec:not(:has(>h2)) .sg-blogs{max-width:1140px;padding:20px 10px}
${S} .sg-blogs-sec:not(:has(>h2)) .sg-blog{padding-bottom:40px}
${S} .sg-search:not(:has(>h2)) .sg-search-row{margin-top:0}
${S} .sg-cat-bar{gap:20px;max-width:1140px;padding:20px 10px;font:600 38px/49.4px 'Roboto',sans-serif}
${S} .sg-cat-bar strong{font-family:'Manrope',sans-serif;font-weight:700}
${S} .sg-cat-bar:has(strong:empty){padding:30px 20px;font-size:40px;line-height:52px}
${S} .sg-cat-bar .sg-btn{flex:none;padding:15px 30px;border-radius:30px;background:var(--sb-accent);color:#fff;font:500 20px/20px 'Roboto',sans-serif}
${S} .sg-posts:has(.sg-l-archive){padding:10px 10px 160px}
${S} .sg-posts:has(.sg-l-archive) .sg-posts-in{max-width:1140px}
${S} .sg-grid:has(>.sg-l-archive){gap:35px 30px}
${S} .sg-l-archive{overflow:hidden;border-radius:3px;background:#fff;box-shadow:0 0 10px rgba(0,0,0,.15)}
${S} .sg-l-archive .sg-thumb{margin-bottom:20px;border-radius:0}
${S} .sg-l-archive .sg-thumb img{height:auto;aspect-ratio:360/237.6;border-radius:0}
${S} .sg-l-archive .sg-badge{left:auto;right:10px;top:10px;margin:0;padding:7.2px 14.4px;border-radius:999px;font-size:12px;font-weight:400;line-height:12px;text-transform:uppercase}
${S} .sg-l-archive .sg-cbody{gap:0;padding:0 30px 20px}
${S} .sg-l-archive .sg-sc-title{display:block;margin-bottom:25px;padding:0;font-family:'Manrope',sans-serif;font-size:21px;line-height:29.4px;-webkit-line-clamp:none;line-clamp:none;overflow:visible}
${S} .sg-l-archive .sg-more-link{font:500 12px/25.2px 'Roboto',sans-serif;text-transform:uppercase}
${S} .sg-post{max-width:1140px;margin:0 auto;padding:150px 0 0}
${S} .sg-post-main{background:transparent;box-shadow:none}
${S} .sg-post-cover{margin-bottom:82.4px}
${S} .sg-post-cat,${S} .sg-post-date{line-height:24px}
${S} .sg-post-title{margin:51.2px 0}
${S} .sg-post-date{margin-bottom:113.6px}
${S} .sg-post-content p{margin:0 0 14.4px}
${S} .sg-post-content strong{font-weight:400;color:inherit}
${S} .sg-post-content h2,${S} .sg-post-content h3,${S} .sg-post-content h4{font-family:'Manrope',sans-serif;font-weight:700}
${S} .sg-post-content h2{font-size:32px;line-height:41.6px}
${S} .sg-post-content ul,${S} .sg-post-content ol{margin:0;padding-left:40px}
${S} .sg-post-content ul{list-style:disc}
${S} .sg-post-content ol{list-style:decimal}
${S} .sg-post-content li{margin:0}
${S} .sg-post-content .sb-list li::before{content:none}
${S} .sg-post-content .sb-image img,${S} .sg-post-content figure img{width:100%;aspect-ratio:16/9;object-fit:cover}
${S} .sg-post-content h2 strong,${S} .sg-post-content h3 strong{font-weight:900;color:inherit}
${S} .sg-side{display:flex;flex-direction:column;gap:20px}
${S} .sg-side form{position:sticky;top:0;z-index:1;margin:0;padding-top:25px}
${S} .sg-side input[type=search]{height:55px;padding:14px 45px 14px 10px;background:#ededed}
${S} .sg-side .sg-btn{position:absolute;top:25px;right:10px;width:29px;height:55px;margin:0;padding:0 8px;background:transparent;color:#7a7a7a;font-size:0}
${S} .sg-side .sg-btn::before{content:"";display:block;width:13px;height:13px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 2a8 8 0 0 1 6.32 12.9l5.39 5.4-1.41 1.4-5.4-5.39A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 2a8 8 0 0 1 6.32 12.9l5.39 5.4-1.41 1.4-5.4-5.39A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z'/%3E%3C/svg%3E") center/contain no-repeat}
${S} .sg-side .sg-btn:hover{background:transparent;color:var(--sb-accent)}
${S} .sg-side-cats{margin:0}
${S} .sg-side-cats strong{margin:8px 0 16px;font-size:20px;line-height:28px}
${S} .sg-side-cats select{height:42px;padding:8px 16px;border:1px solid #666;border-radius:3px;background:#efefef;font-size:16px;font-weight:400}
${S} .sg-side-banner img{border-radius:20px}
${S}.sb-prose main{padding-bottom:100px}
${S}.sb-prose main .sb-container{width:min(1140px,100% - 40px);margin:0 auto;padding:0}
${S}.sb-prose main .sb-heading{padding:160px 0 20px}
${S}.sb-prose main .sb-heading h1{margin:0;font:600 50px/65px 'Roboto',sans-serif;color:#000;text-align:center}
${S}.sb-prose main .sb-text{padding-bottom:10px}
${S}.sb-prose main .sb-text p{margin:0 0 14.4px;font-size:14px;line-height:25.2px}
${S}.sb-prose main .sb-text-title{margin:8px 0 16px;font:900 30px/42px 'Manrope',sans-serif;color:#000}
${S}.sb-prose main .sb-list{margin:0;padding-left:40px;list-style:disc}
${S}.sb-prose main .sb-list li{margin:0;font-weight:400;line-height:25.2px}
${S}.sb-prose main .sb-list li::before{content:none}
${S} #nao-encontrada .sb-container,${S} #nao-encontrada-texto .sb-container{width:auto;max-width:none;margin:0 150px;padding:0}
${S} #nao-encontrada h1{margin:8px 0 16px;font:700 75px/97.5px 'Manrope',sans-serif;color:#000;text-align:left}
${S} #nao-encontrada-texto p{margin:0 0 14.4px;font-size:14px;line-height:25.2px}
${S} .sg-pages{display:none}
${S}.sb-js .sg-pages{display:flex;justify-content:center;margin-top:30px}
${S} .sg-pages button{width:47px;height:47px;margin:2px 2px 2px 1px;padding:0;border:1px solid var(--sb-accent);border-radius:3px;background:var(--sg-soft);color:var(--sb-accent);font:500 14px/45px 'Manrope',sans-serif;cursor:pointer}
${S} .sg-pages button:first-child{border-radius:16px 3px 3px 16px}
${S} .sg-pages button:last-child{border-radius:3px 16px 16px 3px}
${S} .sg-pages button:only-child{border-radius:16px}
${S} .sg-pages button[aria-current]{background:var(--sb-accent);color:var(--sg-soft)}

@media (max-width:1024px){${tablet(S)}${ownTablet(S)}}
@media (max-width:767px){${mobile(S)}${ownMobile(S)}}
${tablet(`${S}.sb-narrow`)}${ownTablet(`${S}.sb-narrow`)}
${mobile(`${S}.sb-narrow`)}${ownMobile(`${S}.sb-narrow`)}
`;
