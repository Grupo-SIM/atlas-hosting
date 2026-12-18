/**
 * CSS da página de links (`blocks/linktree.tsx`, bloco `kitLinktree`). Tudo vem de variáveis que o bloco escreve
 * (`--lt-*`); sem valor, cai no tema do site. Hover, sombra e entrada dos botões em CSS puro (o site publicado não
 * roda script para isso). Classes: `lt-btn-*` estilo dos botões, `lt-al-*` alinhamento, `lt-ico-*` ícones,
 * `lt-hv-*` efeito ao passar o mouse, `lt-soc-*` ícones das redes, `lt-av-*` formato da foto.
 */
export const LINKTREE_CSS = `
.sb .lt{--lt-side:min(44px,calc(var(--lt-btn-h,56px) - 12px));position:relative;isolation:isolate;display:flex;justify-content:center;align-items:flex-start;box-sizing:border-box;min-height:100vh;padding:48px 16px 40px;overflow:hidden;background:var(--lt-bg,var(--sb-bg));color:var(--lt-text,var(--sb-fg));font-family:var(--lt-font,var(--sb-font-body))}
.sb .lt *{box-sizing:border-box}
/* Página sem cabeçalho e rodapé com a página de links: o invólucro de "link na bio" de algumas variantes (cartão,
   coluna estreita, fundo escuro, espaço do cabeçalho fixo) sai, e o bloco ocupa a tela toda. */
.sb.sb-bare:has(.lt.lt){display:block;min-height:0;padding:0;background:var(--sb-bg)}
.sb.sb-bare:has(.lt.lt) main{width:auto;max-width:none;margin:0;padding:0!important;border-radius:0;background:none;box-shadow:none;text-align:inherit}
.sb.sb-bare:has(.lt.lt) main>.sb-block:has(>.lt){margin:0;padding:0}
.sb .lt a{text-decoration:none}
.sb .lt-bgmedia{position:absolute;inset:0;z-index:-2;pointer-events:none}
/* Textura (grade ou pontinhos, na cor do texto bem apagada) e brilho no topo, por cima do fundo e da foto. */
.sb .lt-pat-grid::before,.sb .lt-pat-dots::before,.sb .lt-glow::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none}
.sb .lt-pat-grid::before{background-image:linear-gradient(color-mix(in srgb,var(--lt-text,currentColor) 7%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--lt-text,currentColor) 7%,transparent) 1px,transparent 1px);background-size:44px 44px;background-position:center top}
.sb .lt-pat-dots::before{background-image:radial-gradient(color-mix(in srgb,var(--lt-text,currentColor) 16%,transparent) 1.2px,transparent 1.6px);background-size:22px 22px}
.sb .lt-glow::after{background:radial-gradient(ellipse 95% 42% at 50% 0%,color-mix(in srgb,var(--lt-glow) 55%,transparent),color-mix(in srgb,var(--lt-glow) 12%,transparent) 55%,transparent 80%)}
.sb .lt-bgmedia>img,.sb .lt-bgmedia>video,.sb .lt-bgmedia>iframe{display:block;width:100%;height:100%;object-fit:cover;border:0}
.sb .lt-bgmedia::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,var(--lt-overlay,.35))}
.sb .lt-page{position:relative;display:flex;flex-direction:column;align-items:center;width:min(var(--lt-w,460px),100%)}
.sb .lt-card{align-items:center;padding:56px 16px}
.sb .lt-card .lt-page{padding:36px 24px 28px;border-radius:28px;background:var(--lt-card,#fff);box-shadow:16px 14px 0 -2px rgba(255,255,255,.28),0 30px 60px -20px rgba(0,0,0,.35)}
.sb .lt-full.lt-has-cover{padding-top:0}
.sb .lt-cover{position:relative;width:calc(100% + 32px);height:var(--lt-cover-h,280px);margin:0 -16px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)}
.sb .lt-card .lt-cover{width:calc(100% + 48px);margin:-36px -24px 0;border-radius:28px 28px 0 0}
.sb .lt-cover>img,.sb .lt-cover>video{display:block;width:100%;height:100%;object-fit:cover;object-position:center top}
.sb .lt-head{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;text-align:center}
.sb .lt-has-cover .lt-head{margin-top:-28px}
.sb .lt-avatar{flex:none;width:var(--lt-avatar,96px);height:var(--lt-avatar,96px);overflow:hidden;border-radius:50%;background:color-mix(in srgb,currentColor 10%,transparent)}
.sb .lt-av-rounded .lt-avatar{border-radius:22%}
.sb .lt-av-square .lt-avatar{border-radius:6px}
.sb .lt-av-ring .lt-avatar{border:3px solid var(--lt-ring)}
.sb .lt-avatar>img,.sb .lt-avatar>video{display:block;width:100%;height:100%;object-fit:cover}
.sb .lt-logo>img{display:block;max-width:180px;max-height:72px;object-fit:contain}
.sb .lt .lt-name.lt-name{margin:4px 0 0;color:inherit;font-family:var(--lt-name-font,inherit);font-size:var(--lt-name,22px);font-weight:700;line-height:1.2;letter-spacing:-.01em;overflow-wrap:anywhere;text-wrap:balance}
/* Fontes de um peso só (Anton, Bebas Neue): sem negrito falso, linhas mais juntas, como título de cartaz. */
.sb .lt-display .lt-name.lt-name{font-weight:400;line-height:1.02;letter-spacing:0}
.sb .lt .lt-name strong{color:var(--lt-mark,inherit);font-weight:inherit}
.sb .lt .lt-bio.lt-bio{max-width:38ch;margin:0;color:inherit;font-size:15px;line-height:1.5;opacity:.85;white-space:pre-line;text-wrap:pretty}
.sb .lt-links{display:flex;flex-direction:column;gap:var(--lt-gap,14px);width:100%;margin-top:26px}
.sb .lt a.lt-link{--b:var(--lt-item-bg,var(--lt-btn,#fff));--f:var(--lt-item-fg,var(--lt-btn-fg,#111));position:relative;display:grid;grid-template-columns:var(--lt-side) minmax(0,1fr) var(--lt-side);align-items:center;gap:10px;min-height:var(--lt-btn-h,56px);padding:6px 8px;border:1.5px solid transparent;border-radius:var(--lt-radius,14px);background:var(--b);color:var(--f);font:inherit;line-height:1.25;cursor:pointer;transition:transform var(--lt-ms,.25s) ease,background-color var(--lt-ms,.25s) ease,color var(--lt-ms,.25s) ease,border-color var(--lt-ms,.25s) ease,box-shadow var(--lt-ms,.25s) ease,filter var(--lt-ms,.25s) ease}
.sb .lt-has-border a.lt-link{border-color:var(--lt-border)}
.sb .lt a.lt-link.lt-hl{--b:var(--lt-item-bg,var(--lt-hl,#111));--f:var(--lt-item-fg,var(--lt-hl-fg,#fff));border-color:transparent}
.sb .lt-lead,.sb .lt-trail{display:flex;align-items:center;justify-content:center;min-width:0}
.sb .lt-txt{display:flex;flex-direction:column;gap:3px;min-width:0;text-align:center}
.sb .lt-txt strong{font-size:15.5px;font-weight:600;overflow-wrap:anywhere}
.sb .lt-txt small{font-size:12.5px;line-height:1.35;opacity:.75}
.sb .lt-al-left a.lt-link{display:flex;gap:14px;padding:10px 14px}
.sb .lt-al-left .lt-txt{flex:1;text-align:left}
.sb .lt-al-left .lt-lead:empty,.sb .lt-al-left .lt-trail:empty{display:none}
.sb .lt-ico{display:flex;align-items:center;justify-content:center;width:var(--lt-side);height:var(--lt-side);border-radius:12px}
.sb .lt-ico svg{width:20px;height:20px}
.sb .lt-ico-box .lt-ico{border:1px solid color-mix(in srgb,currentColor 32%,transparent)}
.sb .lt-ico-circle .lt-ico{border-radius:50%;background:var(--lt-brand);color:var(--lt-on)}
.sb .lt-thumb{display:block;width:var(--lt-side);height:var(--lt-side);overflow:hidden;border-radius:max(6px,calc(var(--lt-radius,14px) - 6px))}
.sb .lt-thumb>img,.sb .lt-thumb>video{display:block;width:100%;height:100%;object-fit:cover}
.sb .lt-arrow{display:flex;align-items:center;justify-content:center;opacity:.75}
.sb .lt-arrow-circle{width:32px;height:32px;border:1px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:50%}
.sb .lt-btn-soft a.lt-link{box-shadow:0 6px 18px -6px color-mix(in srgb,var(--lt-shadow,#000) 45%,transparent)}
.sb .lt-btn-outline a.lt-link:not(.lt-hl){--b:var(--lt-item-bg,transparent);border-color:var(--lt-border,currentColor)}
.sb .lt-btn-glass a.lt-link:not(.lt-hl){--b:var(--lt-item-bg,color-mix(in srgb,var(--lt-btn,#fff) 16%,transparent));border-color:color-mix(in srgb,var(--lt-border,#fff) 45%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.sb .lt-btn-shadow a.lt-link{box-shadow:5px 5px 0 var(--lt-shadow,#000)}
.sb .lt-hv-bg a.lt-link:not(.lt-hl):hover{background:var(--lt-hover)}
.sb .lt-hv-text a.lt-link:not(.lt-hl):hover{color:var(--lt-hover-fg)}
.sb .lt-hv-border a.lt-link:hover{border-color:var(--lt-hover-border)}
.sb .lt a.lt-link.lt-hl:hover{filter:brightness(1.08)}
.sb .lt-hv-lift a.lt-link:hover{transform:translateY(-3px)}
.sb .lt-hv-lift.lt-btn-soft a.lt-link:hover,.sb .lt-hv-lift.lt-btn-fill a.lt-link:hover{box-shadow:0 12px 26px -10px color-mix(in srgb,var(--lt-shadow,#000) 55%,transparent)}
.sb .lt-hv-grow a.lt-link:hover{transform:scale(1.03)}
.sb .lt-hv-push a.lt-link:hover{transform:translate(3px,3px)}
.sb .lt-hv-push.lt-btn-shadow a.lt-link:hover{box-shadow:2px 2px 0 var(--lt-shadow,#000)}
.sb .lt-hv-glow a.lt-link:hover{box-shadow:0 0 0 4px color-mix(in srgb,var(--lt-hover-border,var(--f)) 28%,transparent),0 0 26px color-mix(in srgb,var(--lt-hover-border,var(--f)) 40%,transparent)}
.sb .lt-hv-shake a.lt-link:hover{animation:lt-shake .5s ease}
@keyframes lt-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px) rotate(-1deg)}40%{transform:translateX(4px) rotate(1deg)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}
/* Links em banner: a imagem enche o link (proporção do "Formato do banner"); texto opcional por cima, à esquerda. */
.sb .lt a.lt-link.lt-banner{display:block;width:100%;min-height:0;padding:0;aspect-ratio:21/8;overflow:hidden;border-width:1.5px;background:var(--b)}
.sb .lt-ratio-medium a.lt-link.lt-banner{aspect-ratio:2/1}
.sb .lt-ratio-video a.lt-link.lt-banner{aspect-ratio:16/9}
.sb .lt-ratio-slim a.lt-link.lt-banner{aspect-ratio:3/1}
.sb .lt-banner-img{position:absolute;inset:0}
.sb .lt-banner-img>img,.sb .lt-banner-img>video{display:block;width:100%;height:100%;object-fit:cover;transition:transform .6s ease}
.sb .lt:not(.lt-hv-none) a.lt-banner:hover .lt-banner-img>img{transform:scale(1.05)}
.sb .lt-banner-txt{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:8px;padding:0 40% 0 22px;background:linear-gradient(90deg,rgba(0,0,0,.82),rgba(0,0,0,.45) 55%,transparent 85%);color:#fff;text-align:left}
.sb .lt-banner-txt strong{font-family:var(--lt-name-font,inherit);font-size:clamp(22px,6.4vw,34px);font-weight:800;line-height:1;text-transform:uppercase}
.sb .lt-display .lt-banner-txt strong{font-weight:400}
.sb .lt-banner-txt small{font-size:12px;font-weight:700;line-height:1.3;text-transform:uppercase;opacity:.92}
.sb .lt a.lt-link.lt-banner.lt-hl{border:3px solid var(--lt-hl,#fff);box-shadow:0 0 0 1px rgba(0,0,0,.4),0 0 28px color-mix(in srgb,var(--lt-hl,#fff) 30%,transparent)}
.sb .lt-socials{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%}
.sb .lt-socials-top{margin-top:8px}
.sb .lt-socials-bottom{margin-top:30px}
.sb .lt .lt-socials-title{display:flex;align-items:center;gap:14px;width:100%;margin:0;font-size:12px;font-weight:600;letter-spacing:.22em;text-transform:uppercase;opacity:.85}
.sb .lt-socials-title::before,.sb .lt-socials-title::after{content:"";flex:1;height:1px;background:currentColor;opacity:.3}
.sb .lt-soc-row{display:flex;flex-wrap:wrap;justify-content:center;gap:calc(var(--lt-soc-size,20px)*.65)}
.sb .lt a.lt-soc{display:inline-flex;align-items:center;justify-content:center;color:var(--lt-soc,currentColor);transition:transform .2s ease,opacity .2s ease,background-color .2s ease}
.sb .lt-soc svg{width:var(--lt-soc-size,20px);height:var(--lt-soc-size,20px)}
.sb .lt a.lt-soc:hover{transform:translateY(-2px);opacity:.85}
.sb .lt-soc-circle a.lt-soc,.sb .lt-soc-filled a.lt-soc{width:calc(var(--lt-soc-size,20px)*1.9);height:calc(var(--lt-soc-size,20px)*1.9);border-radius:50%}
.sb .lt-soc-circle a.lt-soc{border:1.5px solid color-mix(in srgb,currentColor 45%,transparent)}
.sb .lt-soc-circle .lt-soc svg,.sb .lt-soc-filled .lt-soc svg{width:calc(var(--lt-soc-size,20px)*.9);height:calc(var(--lt-soc-size,20px)*.9)}
.sb .lt-soc-brand a.lt-soc{color:var(--lt-brand)}
.sb .lt-soc-filled a.lt-soc{background:var(--lt-brand);color:var(--lt-on)}
.sb .lt .lt-foot{margin:28px 0 0;font-size:12px;opacity:.7;text-align:center}
.sb .lt-anim a.lt-link{animation:lt-in .5s ease backwards;animation-delay:calc(var(--lt-i,0) * 70ms + 120ms)}
@keyframes lt-in{from{opacity:0;transform:translateY(14px)}}
@media (min-width:600px){.sb .lt-full .lt-cover{-webkit-mask-image:linear-gradient(#000 55%,transparent),linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(#000 55%,transparent),linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask-composite:intersect}}
@media (max-width:480px){.sb .lt{padding:32px 14px 32px}.sb .lt-card{padding:32px 12px}.sb .lt-card .lt-page{padding:28px 16px 22px}.sb .lt-card .lt-cover{width:calc(100% + 32px);margin:-28px -16px 0}}
@media (prefers-reduced-motion:reduce){.sb .lt a.lt-link,.sb .lt a.lt-soc{transition:none;animation:none!important}.sb .lt a.lt-link:hover{transform:none}}
`;
