# Marketing Raiz — imagens (pendência de cópia para o storage)

> **Atualização 2026-12-14:** pendência encerrada de outro jeito. O marketingraiz.com ficou com o certificado vencido
> (2026-12-09) e as fotos quebravam nos navegadores, então nada mais sai de lá: fotos do Unsplash escolhidas pelo
> assunto (`post-photos.ts`) e logo, bio, blogs e carrossel em SVG (`images.ts`). Rascunho e versão publicada no banco
> e sites já criados são corrigidos por `swapDeadPhotos` / "Sincronizar fotos" (ver `docs/development/site-builder.md`,
> seção "Sincronizar fotos"). A tabela abaixo fica como histórico do que era cada imagem.

Todas centralizadas em `packages/site-builder/src/templates/marketing-raiz/images.ts`. As do blog e dos posts ainda apontam
para `https://marketingraiz.com/wp-content/uploads/…` (WordPress original); copiar para o storage e trocar em `images.ts`
(as capas e imagens dos 42 posts estão em `posts-data.ts`).

| Uso | Origem | Observação |
| --- | --- | --- |
| Logo / logo do rodapé | WordPress original | copiar |
| Hero | `2025/02/hannah-wei-aso6SYJZGps-unsplash-1-1-scaled.jpg` | **Crédito: Hannah Wei / Unsplash** (licença Unsplash) |
| Slides do carrossel (5) | `2025/02/1.png`, `2.png`, `3.png`, `4-1.png`, `8-1.png` | ordem/associação com cada LP **a conferir** |
| Depoimentos (4) | `2025/02/WhatsApp-Image-…jpeg` | fotos de pessoas: confirmar autorização |
| Categorias, blogs, banners, bio, 404 | WordPress original | copiar |
| Capas e imagens dos 42 posts | WordPress original | copiar (centenas de arquivos) |
| Banner lateral (`/plano/` no original) | **placeholder SVG** (`IMG.sideBanner`) | original é arte da série Prison Break (terceiros) — não copiada |
| Fundo do funil | **placeholder SVG** (`IMG.funnelBg`) | originais são da série (`wallpaper-prison-break.png`, `wp9822230-lincoln-burrows-wallpapers.webp`) — não copiadas |
