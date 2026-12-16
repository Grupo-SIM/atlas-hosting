# Marketing Raiz — imagens

> **Atualização 2026-12-16:** as imagens voltaram a ser as **originais**, copiadas em WebP para
> `frontend/public/marketing-raiz/` (321 arquivos, nome `AAAA-MM-<arquivo>.webp`) e servidas de
> `https://atlashosting.com.br/marketing-raiz/` (`MEDIA_BASE` em `images.ts`). Nada sai do marketingraiz.com (certificado
> vencido) nem do Unsplash. `MARKETING_RAIZ_SWAPS` leva cada link antigo do WordPress à cópia da Atlas, então rascunho e
> versão publicada no banco e sites já criados ("Sincronizar fotos") passam para as cópias. Quem salvou com as fotos do
> Unsplash da versão anterior fica com elas (não há volta automática: os ids são compartilhados com outros templates);
> para ter as originais no rascunho do template, descarte o rascunho ou republique pelo editor de templates.
> Continuam em SVG próprio só as artes da série Prison Break (terceiros): banner lateral da home e fundo do funil.
> O banner lateral dos posts é o "Lucre todo dia" (link para a LP Insta Fun Fortune), como no original.

## Histórico

> **2026-12-14:** o marketingraiz.com ficou com o certificado vencido (2026-12-09) e as fotos quebravam nos navegadores;
> por alguns dias o template usou fotos do Unsplash e SVG no lugar (substituído pela atualização acima).

Todas centralizadas em `packages/site-builder/src/templates/marketing-raiz/images.ts`. As do blog e dos posts ainda apontam
para `https://marketingraiz.com/wp-content/uploads/…` (WordPress original); copiar para o storage e trocar em `images.ts`
(as capas e imagens dos 42 posts estão em `posts-data.ts`).

| Uso | Origem | Observação |
| --- | --- | --- |
| Logo / logo do rodapé | WordPress original | copiado |
| Hero | `2025/02/hannah-wei-aso6SYJZGps-unsplash-1-1-scaled.jpg` | **Crédito: Hannah Wei / Unsplash** (licença Unsplash) |
| Slides do carrossel (5) | arte por tela: computador `1.png`, `2.png`, `3.png`, `BLOG-NA-HORIZONTAL1.png`; tablet/celular nas variantes | copiados; o 4º slide não tem arte de computador (como no original) |
| Depoimentos (4) | `2025/02/WhatsApp-Image-…jpeg` | fotos de pessoas: confirmar autorização |
| Categorias, blogs, banners, bio, 404 | WordPress original | copiados |
| Capas e imagens dos 42 posts | WordPress original | copiadas (286 arquivos, `post-photos.ts`) |
| Banner lateral (`/plano/` no original) | **placeholder SVG** (`IMG.sideBanner`) | original é arte da série Prison Break (terceiros) — não copiada |
| Fundo do funil | **placeholder SVG** (`IMG.funnelBg`) | originais são da série (`wallpaper-prison-break.png`, `wp9822230-lincoln-burrows-wallpapers.webp`) — não copiadas |
