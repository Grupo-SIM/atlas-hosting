/**
 * CSS dos elementos prontos (`blocks/kit.tsx`), portado das classes do Tailwind dos componentes originais
 * (shadcn, Shadcn Blocks, Origin UI, Magic UI, Aceternity). As cores seguem os papéis do shadcn, ligados ao tema:
 * background = fundo do site, foreground = texto, primary = cor principal, muted = texto apagado, card = cartões,
 * border = o texto com transparência. Trocar o tema do site muda todos os blocos.
 */
export const KIT_CSS = `
.sb .kit{--k-bg:var(--sb-bg);--k-fg:var(--sb-fg);--k-primary:var(--sb-accent);--k-on-primary:var(--sb-bg);--k-muted:var(--sb-muted);--k-card:var(--sb-card);--k-border:color-mix(in srgb,var(--sb-fg) 13%,transparent);--k-soft:color-mix(in srgb,var(--sb-fg) 5%,var(--sb-bg));--k-radius:14px;position:relative;color:var(--k-fg);font-family:var(--sb-font-body)}
.sb .kit *{box-sizing:border-box}
/* Textos digitados com Enter (ou colados em parágrafos) mostram as quebras de linha, como foram escritos */
.sb .kit :is(p,h1,h2,h3,h4,blockquote,li,figcaption,small){white-space:pre-line}
.sb .kit a{color:inherit;text-decoration:none}
.sb .kit-wrap{width:min(1200px,100% - 32px);margin-inline:auto}
.sb .kit-narrow{width:min(760px,100% - 32px)}
.sb .kit-section{padding-block:96px}
.sb .kit-tight{padding-block:48px}
.sb .kit-head{display:flex;flex-direction:column;align-items:center;gap:14px;margin:0 auto 48px;max-width:720px;text-align:center}
.sb .kit-h1{margin:0;font-family:var(--sb-font-heading);font-size:clamp(2.2rem,5vw,3.75rem);font-weight:650;line-height:1.05;letter-spacing:-.03em;text-wrap:balance}
.sb .kit-h2{margin:0;font-family:var(--sb-font-heading);font-size:clamp(1.8rem,3.4vw,2.9rem);font-weight:650;line-height:1.1;letter-spacing:-.025em;text-wrap:balance}
.sb .kit-lead{margin:0;color:var(--k-muted);font-size:clamp(1rem,1.4vw,1.2rem);line-height:1.6;text-wrap:pretty}
.sb .kit-actions{display:flex;flex-wrap:wrap;gap:10px}
.sb .kit-center{justify-content:center}
.sb .kit-ico{flex:none}
.sb .kit-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;border:1px solid transparent;border-radius:10px;font-size:15px;font-weight:600;line-height:1;white-space:nowrap;cursor:pointer;transition:background .2s,color .2s,border-color .2s,transform .2s,opacity .2s}
.sb .kit-btn-primary{background:var(--k-primary);color:var(--k-on-primary)!important}
.sb .kit-btn-primary:hover{opacity:.9;transform:translateY(-1px)}
.sb .kit-btn-outline{border-color:var(--k-border);background:transparent;color:var(--k-fg)}
.sb .kit-btn-outline:hover{background:var(--k-soft)}
.sb .kit-btn-ghost{background:transparent;color:var(--k-fg)}
.sb .kit-btn-ghost:hover{background:var(--k-soft)}
.sb .kit-card{border:1px solid var(--k-border);border-radius:var(--k-radius);background:var(--k-card)}

/* Navbars (Origin UI comp-586 / comp-577) */
.sb .kit-nav{border-bottom:1px solid var(--k-border);background:var(--k-bg)}
.sb .kit-nav-row{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:68px}
.sb .kit-logo{display:inline-flex;align-items:center;font-family:var(--sb-font-heading);font-size:20px;font-weight:700;letter-spacing:-.02em;color:var(--k-primary)!important}
.sb .kit-logo img{display:block;height:32px;width:auto}
.sb .kit-nav-left{display:flex;align-items:center;gap:28px}
.sb .kit-nav-links{display:flex;align-items:center;gap:22px;font-size:15px;color:var(--k-muted)}
.sb .kit-nav-links a:hover{color:var(--k-fg)}
.sb .kit-nav-actions{display:flex;align-items:center;gap:8px}
.sb .kit-nav-actions .kit-btn{min-height:38px;padding:0 16px;font-size:14px}
.sb .kit-burger{display:none;flex-direction:column;justify-content:center;gap:4px;width:32px;height:32px;cursor:pointer}
.sb .kit-burger input{position:absolute;opacity:0;pointer-events:none}
.sb .kit-burger i{display:block;height:2px;border-radius:2px;background:currentColor;transition:transform .3s,opacity .2s}
@media (max-width:860px){
.sb .kit-burger{display:flex}
.sb .kit-nav-full .kit-nav-links{position:absolute;top:100%;left:0;right:0;z-index:30;display:none;flex-direction:column;align-items:flex-start;gap:4px;padding:12px 16px 18px;border-bottom:1px solid var(--k-border);background:var(--k-bg)}
.sb .kit-nav-full .kit-nav-links a{padding:8px 0;width:100%}
.sb .kit-nav-full:has(.kit-burger input:checked) .kit-nav-links{display:flex}
.sb .kit-nav-full:has(.kit-burger input:checked) .kit-burger i:nth-of-type(1){transform:translateY(6px) rotate(45deg)}
.sb .kit-nav-full:has(.kit-burger input:checked) .kit-burger i:nth-of-type(2){opacity:0}
.sb .kit-nav-full:has(.kit-burger input:checked) .kit-burger i:nth-of-type(3){transform:translateY(-6px) rotate(-45deg)}
.sb .kit-nav .kit-btn-ghost{display:none}
}

/* Hero com imagem (Shadcn Blocks hero1) */
.sb .kit-hero-split{padding-block:112px}
.sb .kit-hero-grid{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:56px}
.sb .kit-hero-text{display:flex;flex-direction:column;align-items:flex-start;gap:22px}
.sb .kit-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border:1px solid var(--k-border);border-radius:999px;font-size:13px;font-weight:500}
.sb .kit-badge:hover{background:var(--k-soft)}
.sb .kit-hero-img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border:1px solid var(--k-border);border-radius:var(--k-radius);box-shadow:0 30px 60px -30px color-mix(in srgb,var(--k-fg) 35%,transparent)}
@media (max-width:1024px){.sb .kit-hero-grid{grid-template-columns:1fr;gap:40px}.sb .kit-hero-text{align-items:center;text-align:center}.sb .kit-hero-text .kit-actions{justify-content:center}}

/* Hero de impacto (Aceternity spotlight + Magic UI shimmer-button) */
.sb .kit-hero-spot{overflow:hidden;padding-block:140px;background:var(--k-bg);text-align:center}
.sb .kit-grid-bg{position:absolute;inset:0;background-image:linear-gradient(to right,var(--k-border) 1px,transparent 1px),linear-gradient(to bottom,var(--k-border) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse at center,#000 20%,transparent 72%);mask-image:radial-gradient(ellipse at center,#000 20%,transparent 72%);pointer-events:none}
.sb .kit-spotlight{position:absolute;top:-40%;left:-10%;z-index:1;width:100%;height:169%;color:var(--k-primary);opacity:0;pointer-events:none;animation:kit-spot 2s ease .75s 1 forwards}
@media (min-width:1024px){.sb .kit-spotlight{width:84%;left:0;top:-60%}}
@keyframes kit-spot{0%{opacity:0;transform:translate(-72%,-62%) scale(.5)}100%{opacity:1;transform:translate(-50%,-40%) scale(1)}}
.sb .kit-hero-spot-inner{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:22px;max-width:880px}
.sb .kit-eyebrow{padding:5px 14px;border:1px solid var(--k-border);border-radius:999px;background:var(--k-soft);color:var(--k-muted);font-size:13px;font-weight:500}
.sb .kit-gradient-text{background:linear-gradient(to bottom,var(--k-fg),color-mix(in srgb,var(--k-fg) 55%,transparent));-webkit-background-clip:text;background-clip:text;color:transparent}
.sb .kit-shimmer{--spread:90deg;--speed:3s;--cut:.06em;position:relative;z-index:0;display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 26px;overflow:hidden;border:1px solid color-mix(in srgb,#fff 10%,transparent);border-radius:999px;background:#0b0b0f;color:#fff!important;font-size:15px;font-weight:600;white-space:nowrap;transition:transform .3s}
.sb .kit-shimmer:active{transform:translateY(1px)}
.sb .kit-shimmer-spark{position:absolute;inset:0;z-index:-3;filter:blur(2px);overflow:visible;container-type:size}
.sb .kit-shimmer-slide{position:absolute;inset:0;aspect-ratio:1;height:100cqh;animation:kit-shimmer-slide var(--speed) ease-in-out infinite alternate}
.sb .kit-shimmer-spin{position:absolute;inset:-100%;background:conic-gradient(from calc(270deg - var(--spread) * .5),transparent 0,var(--k-primary) var(--spread),transparent var(--spread));animation:kit-spin-around calc(var(--speed) * 2) infinite linear}
.sb .kit-shimmer-bg{position:absolute;inset:var(--cut);z-index:-2;border-radius:999px;background:#0b0b0f;box-shadow:inset 0 -8px 10px #ffffff1f;transition:box-shadow .3s}
.sb .kit-shimmer:hover .kit-shimmer-bg{box-shadow:inset 0 -6px 10px #ffffff3f}
.sb .kit-shimmer-label{position:relative}
@keyframes kit-shimmer-slide{to{transform:translate(calc(100cqw - 100%),0)}}
@keyframes kit-spin-around{0%{transform:rotate(0)}15%,35%{transform:rotate(90deg)}65%,85%{transform:rotate(270deg)}100%{transform:rotate(360deg)}}

/* Recursos em grade (Shadcn Blocks feature3) */
.sb .kit-feature-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.sb .kit-feature-grid.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
.sb .kit-feature{display:flex;flex-direction:column;gap:10px;padding:24px;overflow:hidden;transition:transform .25s,box-shadow .25s}
.sb .kit-feature:hover{transform:translateY(-3px);box-shadow:0 18px 40px -24px color-mix(in srgb,var(--k-fg) 40%,transparent)}
.sb .kit-feature-ico{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:10px;background:color-mix(in srgb,var(--k-primary) 14%,transparent);color:var(--k-primary)}
.sb .kit-feature h3{margin:6px 0 0;font-size:18px;font-weight:600}
.sb .kit-feature p{margin:0;color:var(--k-muted);font-size:15px;line-height:1.55}
.sb .kit-feature-img{display:block;width:calc(100% + 24px);margin:8px -24px -24px 0;aspect-ratio:4/3;object-fit:cover;border-top-left-radius:10px}
@media (max-width:1024px){.sb .kit-feature-grid,.sb .kit-feature-grid.c4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.sb .kit-feature-grid,.sb .kit-feature-grid.c4{grid-template-columns:1fr}}

/* Bento grid (Magic UI bento-grid + magic-card) */
.sb .kit-bento{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:20rem;grid-auto-flow:dense;gap:16px}
.sb .kit-bento-card{--mx:-400px;--my:-400px;position:relative;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;border-radius:var(--k-radius);background:var(--k-card);box-shadow:0 0 0 1px var(--k-border),0 2px 4px #0000000d,0 12px 24px #0000000d}
.sb .kit-bento-card.wide{grid-column:span 2}
.sb .kit-bento-card.tall{grid-row:span 2}
.sb .kit-bento-card::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:radial-gradient(220px circle at var(--mx) var(--my),color-mix(in srgb,var(--k-primary) 22%,transparent),transparent 70%);transition:opacity .3s}
.sb .kit-bento-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.5;transition:transform .5s,opacity .3s;-webkit-mask-image:linear-gradient(to bottom,#000 30%,transparent 95%);mask-image:linear-gradient(to bottom,#000 30%,transparent 95%)}
.sb .kit-bento-card:hover .kit-bento-bg{transform:scale(1.04);opacity:.45}
.sb .kit-bento-body{position:relative;z-index:3;display:flex;flex-direction:column;gap:6px;padding:22px;transition:transform .3s}
.sb .kit-bento-ico{color:var(--k-primary);transform-origin:left;transition:transform .3s}
.sb .kit-bento-body h3{margin:6px 0 0;font-size:20px;font-weight:600}
.sb .kit-bento-body p{margin:0;max-width:34ch;color:var(--k-muted);line-height:1.5}
.sb .kit-bento-cta{position:absolute;left:22px;bottom:18px;z-index:3;display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:600;color:var(--k-primary)!important;opacity:0;transform:translateY(10px);transition:opacity .3s,transform .3s}
@media (min-width:1025px){
.sb .kit-bento-card:hover .kit-bento-body{transform:translateY(-30px)}
.sb .kit-bento-card:hover .kit-bento-ico{transform:scale(.75)}
.sb .kit-bento-card:hover .kit-bento-cta{opacity:1;transform:none}
}
@media (max-width:1024px){.sb .kit-bento{grid-template-columns:1fr;grid-auto-rows:auto}.sb .kit-bento-card{min-height:16rem}.sb .kit-bento-card.wide,.sb .kit-bento-card.tall{grid-column:auto;grid-row:auto}.sb .kit-bento-cta{position:relative;left:auto;bottom:auto;margin:0 22px 20px;opacity:1;transform:none}}

/* Logos em faixa (Magic UI marquee) */
.sb .kit-marquee-title{margin:0 0 22px;color:var(--k-muted);font-size:14px;font-weight:500;letter-spacing:.02em;text-align:center}
.sb .kit-marquee{--gap:3rem;display:flex;gap:var(--gap);overflow:hidden;-webkit-mask-image:linear-gradient(to right,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(to right,transparent,#000 12%,#000 88%,transparent)}
.sb .kit-marquee-row{display:flex;flex-shrink:0;align-items:center;justify-content:space-around;gap:var(--gap);animation:kit-marquee var(--kit-dur,40s) linear infinite}
.sb .kit-marquee.right .kit-marquee-row{animation-direction:reverse}
.sb .kit-marquee:hover .kit-marquee-row{animation-play-state:paused}
.sb .kit-logo-item{display:inline-flex;align-items:center;font-family:var(--sb-font-heading);font-size:22px;font-weight:700;letter-spacing:-.02em;color:var(--k-muted);white-space:nowrap;opacity:.8}
.sb .kit-logo-item img{display:block;height:34px;width:auto;filter:grayscale(1);opacity:.75}
@keyframes kit-marquee{from{transform:translateX(0)}to{transform:translateX(calc(-100% - var(--gap)))}}

/* Depoimentos (Aceternity infinite-moving-cards) */
.sb .kit-scroller{overflow:hidden;-webkit-mask-image:linear-gradient(to right,transparent,#000 15%,#000 85%,transparent);mask-image:linear-gradient(to right,transparent,#000 15%,#000 85%,transparent)}
.sb .kit-scroller ul{display:flex;gap:16px;width:max-content;margin:0;padding:8px 0;list-style:none;animation:kit-scroll var(--kit-dur,70s) linear infinite}
.sb .kit-scroller.right ul{animation-direction:reverse}
.sb .kit-scroller:hover ul{animation-play-state:paused}
.sb .kit-quote{display:flex;flex-direction:column;gap:16px;width:min(420px,80vw);padding:26px 28px;border:1px solid var(--k-border);border-radius:18px;background:linear-gradient(180deg,var(--k-card),var(--k-soft))}
.sb .kit-quote>.kit-ico{color:var(--k-primary)}
.sb .kit-quote blockquote{margin:0;font-size:15.5px;line-height:1.6}
.sb .kit-quote-who{display:flex;align-items:center;gap:12px;margin-top:auto}
.sb .kit-quote-who img,.sb .kit-quote-initial{width:42px;height:42px;border-radius:50%;object-fit:cover;flex:none}
.sb .kit-quote-initial{display:inline-flex;align-items:center;justify-content:center;background:var(--k-primary);color:var(--k-on-primary);font-weight:700}
.sb .kit-quote-who span{display:flex;flex-direction:column;gap:2px}
.sb .kit-quote-who b{font-size:14px}
.sb .kit-quote-who small{color:var(--k-muted);font-size:13px}
@keyframes kit-scroll{to{transform:translateX(calc(-50% - 8px))}}

/* Preços (Shadcn Blocks pricing4) */
.sb .kit-pricing-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:40px}
.sb .kit-pricing-head>div:first-child{display:flex;flex-direction:column;gap:12px;max-width:640px}
.sb .kit-tabs{display:inline-grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:12px;background:var(--k-soft)}
.sb .kit-tabs label{position:relative;cursor:pointer}
.sb .kit-tabs input{position:absolute;opacity:0;pointer-events:none}
.sb .kit-tabs span{display:block;padding:9px 22px;border-radius:9px;color:var(--k-muted);font-weight:600;transition:background .2s,color .2s}
.sb .kit-tabs input:checked+span{background:var(--k-bg);color:var(--k-fg);box-shadow:0 1px 3px #0000001f}
.sb .kit-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px;align-items:stretch}
.sb .kit-plan{display:flex;flex-direction:column;gap:6px;padding:28px;border:1px solid var(--k-border);border-radius:var(--k-radius);background:var(--k-bg)}
.sb .kit-plan.on{background:var(--k-soft);border-color:color-mix(in srgb,var(--k-primary) 45%,transparent);box-shadow:0 20px 50px -30px color-mix(in srgb,var(--k-primary) 70%,transparent)}
.sb .kit-plan-name{align-self:flex-start;margin-bottom:18px;padding:4px 10px;border:1px solid var(--k-border);border-radius:999px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.sb .kit-plan.on .kit-plan-name{border-color:var(--k-primary);background:var(--k-primary);color:var(--k-on-primary)}
.sb .kit-price strong{display:block;font-family:var(--sb-font-heading);font-size:clamp(2.2rem,4vw,3rem);font-weight:650;letter-spacing:-.03em;line-height:1}
.sb .kit-price small{color:var(--k-muted)}
.sb .kit-price-y{display:none}
.sb .kit-pricing:has(.kit-bill-y:checked) .kit-price-m{display:none}
.sb .kit-pricing:has(.kit-bill-y:checked) .kit-price-y{display:block}
.sb .kit-plan hr{width:100%;margin:20px 0;border:0;border-top:1px solid var(--k-border)}
.sb .kit-plan ul{display:flex;flex-direction:column;gap:12px;margin:0 0 28px;padding:0;list-style:none;color:var(--k-muted)}
.sb .kit-plan li{display:flex;align-items:center;gap:10px}
.sb .kit-plan li .kit-ico{color:var(--k-primary)}
.sb .kit-plan .kit-btn{margin-top:auto;width:100%}

/* CTA com captura (Shadcn Blocks cta10 + campo do Origin UI) */
.sb .kit-cta{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:36px;padding:clamp(28px,5vw,56px);border-radius:20px;background:var(--k-soft);border:1px solid var(--k-border)}
.sb .kit-cta-text{display:flex;flex:1 1 360px;flex-direction:column;gap:14px}
.sb .kit-cta-side{display:flex;flex:0 1 420px;flex-direction:column;align-items:stretch;gap:10px}
.sb .kit-lead-form{display:flex;gap:8px}
.sb .kit-lead-form input{flex:1;min-width:0;height:46px;padding:0 14px;border:1px solid var(--k-border);border-radius:10px;background:var(--k-bg);color:var(--k-fg);font:inherit;font-size:15px;outline:none}
.sb .kit-lead-form input:focus{border-color:var(--k-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--k-primary) 25%,transparent)}
.sb .kit-lead-form .kit-btn{min-height:46px}
.sb .kit-note{color:var(--k-muted);font-size:13px}
@media (max-width:560px){.sb .kit-lead-form{flex-direction:column}}

/* FAQ (Shadcn Blocks faq1 + accordion do shadcn) */
.sb .kit-faq{display:flex;flex-direction:column}
.sb .kit-faq details{border-bottom:1px solid var(--k-border)}
.sb .kit-faq summary{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 2px;font-size:17px;font-weight:600;cursor:pointer;list-style:none}
.sb .kit-faq summary::-webkit-details-marker{display:none}
.sb .kit-faq summary .kit-ico{color:var(--k-muted);transition:transform .25s}
.sb .kit-faq details[open] summary .kit-ico{transform:rotate(180deg)}
.sb .kit-faq details p{margin:0;padding:0 2px 20px;color:var(--k-muted);line-height:1.65}

/* Rodapé (Shadcn Blocks footer2) */
.sb .kit-footer{padding-block:72px 36px;border-top:1px solid var(--k-border);background:var(--k-bg)}
.sb .kit-footer-grid{display:grid;grid-template-columns:2fr repeat(4,1fr);gap:32px}
.sb .kit-footer-brand p{margin:14px 0 0;max-width:300px;color:var(--k-muted);font-size:14px;line-height:1.6}
.sb .kit-footer-col h3{margin:0 0 14px;font-size:14px;font-weight:600}
.sb .kit-footer ul{display:flex;flex-direction:column;gap:11px;margin:0;padding:0;list-style:none;color:var(--k-muted);font-size:14px}
.sb .kit-footer a:hover{color:var(--k-primary)}
.sb .kit-footer-bottom{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;margin-top:48px;padding-top:24px;border-top:1px solid var(--k-border);color:var(--k-muted);font-size:13px}
.sb .kit-footer-bottom p{margin:0}
.sb .kit-footer-bottom ul{flex-direction:row;gap:18px}
.sb .kit-footer-bottom a{text-decoration:underline}
@media (max-width:1024px){.sb .kit-footer-grid{grid-template-columns:repeat(2,1fr)}.sb .kit-footer-brand{grid-column:1/-1}}

.sb .kit-vlist-grid{display:grid;grid-template-columns:minmax(0,400px) minmax(0,1fr);gap:clamp(32px,6vw,80px);align-items:center}
.sb .kit-vlist-grid[data-side=right]{grid-template-columns:minmax(0,1fr) minmax(0,400px)}
.sb .kit-vlist-grid[data-side=right] .kit-vlist-media{order:2}
.sb .kit-vlist-media{position:relative;width:100%;aspect-ratio:9/16;border-radius:24px;overflow:hidden;background:#0b0b0f;border:1px solid var(--k-border);box-shadow:0 30px 60px -24px rgba(0,0,0,.45)}
.sb .kit-vlist-media.is-horizontal{aspect-ratio:16/9}
.sb .kit-vlist-media video,.sb .kit-vlist-media iframe,.sb .kit-vlist-media img,.sb .kit-vlist-media .sb-img-empty{position:absolute;inset:0;width:100%;height:100%;border:0;object-fit:cover}
.sb .kit-vlist-media.fit-contain video,.sb .kit-vlist-media.fit-contain img{object-fit:contain}
.sb .kit-vlist-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:rgba(255,255,255,.7);font-size:14px;text-align:center;padding:24px}
.sb .kit-vlist-text{display:flex;flex-direction:column;align-items:flex-start;gap:18px}
.sb .kit-vlist-items{display:flex;flex-direction:column;gap:16px;width:100%;margin:6px 0 4px;padding:0;list-style:none}
.sb .kit-vlist-items li{display:flex;align-items:flex-start;gap:14px}
.sb .kit-vlist-check{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:999px;background:color-mix(in srgb,var(--k-primary) 15%,transparent);color:var(--k-primary)}
.sb .kit-vlist-items strong{display:block;font-size:1.05rem;font-weight:600;line-height:1.35}
.sb .kit-vlist-items p{margin:4px 0 0;color:var(--k-muted);font-size:.95rem;line-height:1.55}
.sb .kit-btn-whats{min-height:52px;padding:0 26px;border-radius:12px;background:#25d366;color:#fff!important;font-size:16px;box-shadow:0 12px 26px -12px rgba(37,211,102,.75)}
.sb .kit-btn-whats:hover{opacity:.95;transform:translateY(-1px)}
@media (max-width:860px){.sb .kit-vlist-grid,.sb .kit-vlist-grid[data-side=right]{grid-template-columns:1fr}.sb .kit-vlist-grid[data-side=right] .kit-vlist-media{order:0}.sb .kit-vlist-media{width:min(360px,100%);margin-inline:auto}.sb .kit-vlist-media.is-horizontal{width:100%}}
@media (max-width:760px){.sb .kit-section{padding-block:64px}.sb .kit-hero-split{padding-block:64px}.sb .kit-hero-spot{padding-block:96px}}
@media (prefers-reduced-motion:reduce){.sb .kit-marquee-row,.sb .kit-scroller ul,.sb .kit-shimmer-slide,.sb .kit-shimmer-spin{animation:none}.sb .kit-spotlight{animation:none;opacity:1}}

/* Vitrine de vídeos (kitVideoShowcase): fundo escuro de streaming, destaque grande, chips de categoria (rádios, filtram sem JS) e fileira de cartões */
.sb .kit-vs{padding-block:clamp(20px,3vw,40px) clamp(40px,5vw,72px);background:var(--vs-bg);color:var(--vs-fg);overflow:hidden}
.sb .kit-vs-wrap{width:min(1480px,100% - 32px);margin-inline:auto}
.sb .kit-vs-hero{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;gap:32px;min-height:clamp(360px,44vw,640px);padding:clamp(22px,2.6vw,36px);border-radius:clamp(16px,1.6vw,24px);overflow:hidden;background:linear-gradient(100deg,#1d1c22 0%,#26252c 38%,var(--vs-hero) 100%);color:#fff}
.sb .kit-vs-hero-img{position:absolute;inset:0 0 0 auto;z-index:-1;width:68%;height:100%;object-fit:cover;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 42%);mask-image:linear-gradient(90deg,transparent 0,#000 42%)}
.sb .kit-vs-hero-img.is-yt,.sb .kit-vs-card.is-yt .kit-vs-thumb{transform:scale(1.34)}
.sb .kit-vs-row.is-wide .kit-vs-card.is-yt .kit-vs-thumb{transform:none}
.sb .kit-vs-hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,rgba(0,0,0,.55),transparent 45%);pointer-events:none}
.sb .kit-vs-hero-top{display:flex;align-items:center;gap:12px}
.sb .kit-vs-hero-logo{display:grid;place-items:center;flex:none;width:52px;height:52px;border:4px solid #fff;border-radius:999px;color:#fff}
.sb .kit-vs-hero-top div{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.sb .kit-vs-hero-top strong{font-size:17px;font-weight:700;line-height:1}
.sb .kit-vs-badge{padding:4px 9px;border-radius:4px;background:#e5032d;color:#fff;font-size:11px;font-weight:800;letter-spacing:.02em;line-height:1.2;text-transform:uppercase}
.sb .kit-vs-hero-text{display:flex;flex-direction:column;align-items:flex-start;gap:12px;max-width:min(460px,100%)}
.sb .kit-vs-hero-text h2{margin:0;font-family:var(--sb-font-heading);font-size:clamp(1.6rem,2.4vw,2.3rem);font-weight:800;line-height:1.12;letter-spacing:-.01em;color:#fff;text-wrap:balance}
.sb .kit-vs-hero-text p{margin:0;font-size:15px;line-height:1.45;color:rgba(255,255,255,.88)}
.sb .kit-vs-cta{display:inline-flex;align-items:center;gap:8px;margin-top:8px;min-height:46px;padding:0 24px;border-radius:999px;background:#fff;color:#111!important;font-size:15px;font-weight:700;transition:transform .2s,background .2s}
.sb .kit-vs-cta:hover{transform:scale(1.04);background:#f1f1f1}
.sb .kit-vs-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:clamp(20px,2.4vw,32px) 0 clamp(16px,2vw,28px)}
.sb .kit-vs-chip{position:relative;display:inline-flex;align-items:center;min-height:38px;padding:0 18px;border-radius:999px;background:color-mix(in srgb,var(--vs-fg) 12%,transparent);color:var(--vs-fg);font-size:14px;font-weight:700;cursor:pointer;transition:background .2s}
.sb .kit-vs-chip:hover{background:color-mix(in srgb,var(--vs-fg) 22%,transparent)}
.sb .kit-vs-chip input{position:absolute;opacity:0;pointer-events:none}
.sb .kit-vs-chip:has(input:checked){background:color-mix(in srgb,var(--vs-fg) 30%,transparent)}
.sb .kit-vs-chip:has(input:focus-visible){outline:2px solid var(--vs-fg);outline-offset:2px}
${Array.from({ length: 12 }, (_, i) => `.sb .kit-vs:has(.kit-vs-chip input[value="${i + 1}"]:checked) .kit-vs-card:not([data-cat="${i + 1}"]){display:none}`).join("\n")}
${Array.from({ length: 12 }, (_, i) => `.sb .kit-vs:has(.kit-vs-chip input[value="${i + 1}"]:checked) .kit-vs-rowbox:not(:has(.kit-vs-card[data-cat="${i + 1}"])){display:none}`).join("\n")}
.sb .kit-vs-rows{display:flex;flex-direction:column;gap:clamp(18px,2.2vw,30px)}
.sb .kit-vs-row-title{margin:0 0 4px;font-family:var(--sb-font-heading);font-size:clamp(1.1rem,1.6vw,1.4rem);font-weight:800;color:var(--vs-fg)}
.sb .kit-vs-hero+.kit-vs-rows{margin-top:clamp(20px,2.4vw,32px)}
.sb .kit-vs-rail{position:relative}
.sb .kit-vs-row{--vs-card:clamp(150px,17vw,290px);display:grid;grid-auto-flow:column;grid-auto-columns:var(--vs-card);gap:12px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-padding-inline:2px;padding:10px 2px;scrollbar-width:none}
.sb .kit-vs-row::-webkit-scrollbar{display:none}
.sb .kit-vs-row.is-wide{--vs-card:clamp(240px,26vw,420px)}
.sb .kit-vs-row.is-vertical{--vs-card:clamp(140px,14vw,240px)}
.sb .kit-vs-rail[data-layout=grid] .kit-vs-row{grid-auto-flow:row;grid-template-columns:repeat(auto-fill,minmax(var(--vs-card),1fr));overflow:visible;--vs-card:clamp(150px,15vw,240px)}
.sb .kit-vs-rail[data-layout=grid] .kit-vs-row.is-wide{--vs-card:clamp(240px,22vw,360px)}
.sb .kit-vs-card{position:relative;display:block;aspect-ratio:2/3;border-radius:10px;overflow:hidden;background:#1b1b20;color:#fff!important;scroll-snap-align:start;transition:transform .25s,box-shadow .25s}
.sb .kit-vs-row.is-wide .kit-vs-card{aspect-ratio:16/9}
.sb .kit-vs-row.is-vertical .kit-vs-card{aspect-ratio:9/16}
.sb .kit-vs-card:hover,.sb .kit-vs-card:focus-visible{z-index:1;transform:scale(1.04);box-shadow:0 0 0 2px #fff,0 18px 36px -14px rgba(0,0,0,.8)}
.sb .kit-vs-thumb{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border:0}
.sb .kit-vs-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;background:linear-gradient(160deg,#2a2a33,#141418);color:rgba(255,255,255,.75);text-align:center}
.sb .kit-vs-empty small{font-size:12px;line-height:1.3}
.sb .kit-vs-go{position:absolute;top:10px;right:10px;display:grid;place-items:center;width:24px;height:24px;border-radius:999px;background:rgba(0,0,0,.35);color:#fff;font-style:normal}
.sb .kit-vs-play{position:absolute;top:50%;left:50%;display:grid;place-items:center;width:58px;height:58px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;opacity:0;transform:translate(-50%,-50%) scale(.85);transition:opacity .25s,transform .25s;pointer-events:none}
.sb .kit-vs-card:hover .kit-vs-play,.sb .kit-vs-card:focus-visible .kit-vs-play{opacity:1;transform:translate(-50%,-50%) scale(1)}
.sb .kit-vs-title{position:absolute;inset:auto 0 0;padding:40px 12px 12px;background:linear-gradient(0deg,rgba(0,0,0,.85),transparent);font-size:14px;font-weight:700;line-height:1.25;text-wrap:balance}
.sb .kit-vs-arrow{position:absolute;top:10px;bottom:10px;z-index:2;display:grid;place-items:center;width:48px;padding:0;border:0;background:linear-gradient(90deg,var(--vs-bg),transparent);color:var(--vs-fg);cursor:pointer;opacity:0;transition:opacity .2s}
.sb .kit-vs-back{left:-2px}
.sb .kit-vs-back svg{transform:rotate(180deg)}
.sb .kit-vs-fwd{right:-2px;background:linear-gradient(270deg,var(--vs-bg),transparent)}
.sb .kit-vs-rail:hover .kit-vs-arrow,.sb .kit-vs-arrow:focus-visible{opacity:1}
.sb .kit-vs-hint{margin:12px 0 0;color:color-mix(in srgb,var(--vs-fg) 65%,transparent);text-align:center}
@media (max-width:760px){.sb .kit-vs-hero{justify-content:flex-end;min-height:min(120vw,520px)}.sb .kit-vs-hero-top{position:absolute;top:18px;left:18px}.sb .kit-vs-hero-img{width:100%;-webkit-mask-image:linear-gradient(0deg,transparent 0,#000 60%);mask-image:linear-gradient(0deg,transparent 0,#000 60%)}.sb .kit-vs-hero{background:linear-gradient(0deg,#1d1c22 30%,var(--vs-hero) 100%)}.sb .kit-vs-chips{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.sb .kit-vs-chip{flex:none}.sb .kit-vs-arrow{display:none}.sb .kit-vs-row{--vs-card:42vw}.sb .kit-vs-row.is-wide{--vs-card:78vw}.sb .kit-vs-row.is-vertical{--vs-card:40vw}}
@media (prefers-reduced-motion:reduce){.sb .kit-vs-card,.sb .kit-vs-play,.sb .kit-vs-cta{transition:none}}
.sb .sb-soc{padding-block:16px}
.sb .sb-soc-title{margin:0 0 12px;font-family:var(--sb-font-heading);font-size:15px;font-weight:700}
.sb .sb-soc-row{display:flex;flex-wrap:wrap;align-items:center;gap:calc(var(--soc-size,40px)*.26)}
.sb .sb-soc-center .sb-soc-row{justify-content:center}
.sb .sb-soc-center .sb-soc-title{text-align:center}
.sb .sb-soc-right .sb-soc-row{justify-content:flex-end}
.sb .sb-soc-right .sb-soc-title{text-align:right}
.sb .sb-soc .sb-soc-i{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--soc-size,40px);height:var(--soc-size,40px);border-radius:999px;color:var(--soc-color,currentColor);text-decoration:none;transition:transform .2s,background-color .2s,color .2s,opacity .2s,box-shadow .2s}
.sb .sb-soc-i svg{display:block;width:45%;height:45%}
.sb .sb-soc-i:hover{transform:translateY(-2px)}
.sb .sb-soc-outline .sb-soc-i{border:1.5px solid color-mix(in srgb,var(--soc-color,currentColor) 80%,transparent)}
.sb .sb-soc-outline .sb-soc-i:hover{background:color-mix(in srgb,var(--soc-color,currentColor) 14%,transparent)}
.sb .sb-soc-filled .sb-soc-i,.sb .sb-soc-square .sb-soc-i{background:var(--soc-brand);color:var(--soc-on)}
.sb .sb-soc-square .sb-soc-i{border-radius:24%}
.sb .sb-soc-filled .sb-soc-i:hover,.sb .sb-soc-square .sb-soc-i:hover{box-shadow:0 6px 16px color-mix(in srgb,var(--soc-brand) 40%,transparent)}
.sb .sb-soc-filled [data-net=instagram],.sb .sb-soc-square [data-net=instagram]{background:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)}
.sb .sb-soc-solid .sb-soc-i{background:var(--soc-color,var(--sb-accent));color:var(--sb-bg)}
.sb .sb-soc-solid .sb-soc-i:hover{opacity:.88}
.sb .sb-soc-plain .sb-soc-i{width:auto;height:auto;border-radius:0}
.sb .sb-soc .sb-soc-i.has-border{border:1.5px solid var(--soc-border)}
.sb .sb-soc .sb-soc-i.has-hover:hover{background:var(--soc-hover)}
.sb .sb-soc-plain .sb-soc-i.has-border,.sb .sb-soc-plain .sb-soc-i.has-hover{width:var(--soc-size,40px);height:var(--soc-size,40px);border-radius:999px}
.sb .sb-soc-plain .sb-soc-i svg{width:calc(var(--soc-size,40px)*.6);height:calc(var(--soc-size,40px)*.6)}
.sb .sb-soc-plain .sb-soc-i:hover{color:var(--soc-brand)}

/* WhatsApp flutuante (kitWhatsapp): fixo num canto da tela; a bolinha é um círculo de --wa-size, a pílula tem essa altura. No celular fica um pouco menor. */
.sb .sb-wa{--wa-s:var(--wa-size,60px);position:fixed;right:var(--wa-gap,20px);bottom:var(--wa-gap,20px);z-index:9990;display:inline-flex;align-items:center;justify-content:center;gap:calc(var(--wa-s)*.18);box-sizing:border-box;height:var(--wa-s);margin:0;border:0;border-radius:999px;background:var(--wa-bg,#25d366);color:var(--wa-fg,#fff)!important;font-family:inherit;font-size:calc(var(--wa-s)*.27);font-weight:700;line-height:1.1;letter-spacing:0;text-decoration:none!important;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.22);transition:transform .2s ease,box-shadow .2s ease,filter .2s ease}
.sb .sb-wa:hover{transform:translateY(-2px) scale(1.04);box-shadow:0 10px 24px rgba(0,0,0,.28);filter:brightness(1.05)}
.sb .sb-wa-left{right:auto;left:var(--wa-gap,20px)}
.sb .sb-wa svg{display:block;flex:none;width:calc(var(--wa-s)*.5);height:calc(var(--wa-s)*.5)}
.sb .sb-wa-round{width:var(--wa-s);padding:0}
.sb .sb-wa-round svg{width:calc(var(--wa-s)*.56);height:calc(var(--wa-s)*.56)}
.sb .sb-wa-pill{max-width:calc(100vw - var(--wa-gap,20px)*2);padding:0 calc(var(--wa-s)*.42) 0 calc(var(--wa-s)*.26)}
.sb .sb-wa-pill span{overflow:hidden;text-overflow:ellipsis}
.sb .sb-wa-pulse::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:0 0 0 0 var(--wa-bg,#25d366);animation:sb-wa-pulse 2s ease-out infinite;pointer-events:none}
@keyframes sb-wa-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--wa-bg,#25d366) 60%,transparent)}100%{box-shadow:0 0 0 calc(var(--wa-s)*.32) transparent}}
@media (max-width:600px){.sb .sb-wa{--wa-s:min(var(--wa-size,60px),54px)}}
@media (prefers-reduced-motion:reduce){.sb .sb-wa-pulse::after{animation:none}.sb .sb-wa{transition:none}}
`;
