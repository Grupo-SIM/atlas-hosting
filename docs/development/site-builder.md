# Criador de Sites (`@repo/site-builder`)

Módulo de criação de sites a partir de templates (estilo Wix/WordPress). A lógica vive
em `packages/site-builder`; o Atlas só tem as telas e a infraestrutura (banco, storage,
DNS, deploy) em `frontend/src/app/(auth)/criador-de-sites/` e `frontend/src/lib/site-builder/`.
Leia também [o guia de scaffolding](project-scaffolding.md) antes de mexer em exports ou Turbo.

## Limites de upload e mídia de anúncio

`src/upload-limits.ts` é a fonte única dos limites (`UPLOAD_LIMIT_MB`: imagem 8, vídeo 25, fonte 3). As server actions de envio
(`criador-de-sites/actions.ts`) usam `uploadLimitBytes` e a interface usa `uploadSizeError` para barrar antes de enviar e
mostrar o limite sob o campo (`ImageField`, fontes). Para mudar um limite, é só esse arquivo.

Foto JPEG, PNG ou WebP é **reduzida no navegador** antes de enviar (`src/upload-shrink.ts`, `shrinkImage`, chamado no
`uploadSiteMedia` do Atlas): até 1600 px de largura (`SHRINK_WIDTH`, a mesma que o servidor grava), JPEG em JPEG e
PNG/WebP em WebP (ou PNG, se o navegador não gera WebP), aberta num `<img>` para respeitar a rotação da foto. Arquivo
leve (até 400 KB) vai como veio; falha ou resultado maior, vai o original. Por isso a interface aceita essas fotos até
`SHRINK_SOURCE_MB` (40 MB; `uploadLimitMb`/`browserShrinks`), e o servidor continua recusando acima de 8 MB o que
chegar sem reduzir. GIF, SVG, HEIC e AVIF não passam por aqui. O envio (`uploadEditorFile`) tenta de novo uma vez
quando a rede cai ou o proxy responde 502/503/504 (servidor reiniciando no deploy).

Mídia de **anúncio**: `adSpec(size, theme, sideCount)` (`blocks/ads.tsx`) dá o tamanho ideal de cada espaço (as proporções
espelham o CSS: banner 970×150, 728×90 em Holofote/Zyrion; quadrado 300×250; coluna lateral 300×600/300×300/300×250 conforme a
quantidade de anúncios, `sideAdCount`). O `FieldInput` recebe `adSpec` (o `Inspector` passa nas listas `adItemFields`, em
`GlobalAdFields` e no `adSpecFor` do bloco). Com `adSpec`, `ImageField` mostra o tamanho ideal sob o campo e, ao escolher
um arquivo, abre `AdPreviewDialog` (`coverCrop` em `ad-crop.ts` calcula o corte do `object-fit: cover` centralizado):
só envia ao confirmar. Se mudar uma proporção no CSS dos anúncios, ajuste `adSpec`.

**Nomes dos anúncios para o cliente** (`AD_NAMES`/`AD_TITLES` em `blocks/ads.tsx`): o topo é **"Topo (faixa larga)"** e a coluna da
direita é **"Lateral direita · 1º/2º/3º anúncio"**. São dois grupos sem relação; a numeração "Espaço 1 a 4" saiu da tela porque
fazia o 1 (topo) e o 2 (lateral) parecerem vizinhos. As chaves internas (`banner`, `side`, `side2`, `side3`, e o `slot` "1" a "4" do
bloco Anúncio) **não mudam**, então sites salvos continuam iguais. Texto novo de anúncio: use `AD_NAMES`, nunca "Espaço N".

**Anúncio por página e link por mídia** (`blocks/ads.tsx`): cada mídia de anúncio (`adItemSchema`) tem `link` (vazio = o link do
anúncio) e `pages` (vazio = todas as páginas; senão `page:<id>`, `posts` ou `categories` — `adPlaces(site)` lista as opções e
`adPlaceOf(ctx)` diz qual é a rota desenhada). O `AdBox` só passa as mídias de `adShowsHere`; sem nenhuma, o espaço some no site.
Página excluída sai sozinha da lista (`adPagesOf`); se não sobrar nenhuma, a mídia volta a valer em todas. Com links iguais o
HTML é o de sempre (um `<a>` em volta da caixa); com links diferentes cada mídia vira um `.sb-ad-item.sb-ad-a` com o seu, e o
`fx-runtime` acha o vídeo dentro do item. O modal do anúncio (`editor/AdModal.tsx`) monta os campos com o tipo `checklist` do
`FieldInput` ("Onde aparece"), só nos anúncios do site inteiro.

**Espaços de anúncio independentes** (desde 12/2026, por cima dos anúncios do site — assistente "Criar anúncio",
Anúncio N, anúncio fixo): cada `AdBox` de topo/lateral/quadrado é um espaço que pode ter mídia só dele em
`theme.adsConfig.spots["<lugar>|<bloco>:<posição>"]` (`adSpotId`). Lugar (`adSpotPlace`): `page:<id>`, `category:<id>`
(cada categoria, embora o bloco seja o mesmo do `categoryLayout`) ou `posts`. O bloco vem do `ctx.blockId`, que o
`renderBlocks` põe em cada bloco; a posição é a chave (`banner`, `side`…) ou a prop `spot` do `AdBox` quando um bloco tem
dois iguais (Colunista `left`/`right`, quadrados do Holofote). O `AdBox` mostra a mídia do espaço quando ela existe (mesmo
com a lista vazia = não aparece); senão `sharedAdMedia`: a mídia antiga do bloco Anúncio fora do portal, ou o rodízio da
posição / o anúncio fixo (`adName`), filtrados pelas páginas de cada mídia. `adSpotConfig` diz o mesmo para o editor
(`from`: `spot`, `block`, `general`). O HTML leva `data-ad-spot`. A tela que editava isso (aba "Cada espaço") saiu com o gerenciador de anúncios (abaixo): os `spots` só valem em
site sem `theme.adManager`, e a conversão os transforma em anúncios avulsos.
Os anúncios de dentro do texto dos posts (`postSide`/`postInline`) não têm espaço (aba "Dentro dos posts").

**Texto colado com parágrafos (edição no canvas).** O `startInlineEdit` (`SiteEditor`) lê o texto com `innerText` (o
colar em `plaintext-only` pode virar `<br>`) e só guarda as quebras de linha quando o elemento as mostra
(`white-space` `pre*`, medido ao começar); senão junta numa linha, como antes. `inlineTextPatch` grava as quebras só em
campo `textarea` (`text` junta) e aceita reeditar um valor com quebras quando a tela mostra as mesmas linhas
(`textLines`). Os blocos `kit*` têm `white-space: pre-line` nos textos (`renderer/kit.ts`); nenhum template tinha `\n`
neles. Não há regra geral: outros templates têm `\n` em textos que hoje aparecem numa linha (ex.: `margem` com `\n` e
`<br>` juntos), e mudariam.

**Edição no canvas: qual texto e qual campo.** `textHosts` lista os elementos de texto do clique, do maior ao menor
(sobe por `em`/`strong`/`span`… até o primeiro elemento de bloco, h1/p/botão). Para cada um, `inlineTarget` procura o
campo que guarda aquele texto: igual, com marcação (`editKeepingMarks`: troca só o trecho editado e mantém `**`, `[…](url)`,
`{{ }}`), um parágrafo do campo, ou do site (post, categoria, menu). Se o texto inteiro do maior não é de um campo só
(`<h1>{title} <em>{highlight}</em></h1>`), cada nó filho é uma **parte** com o próprio campo; o elemento inteiro fica
editável e, ao salvar, `editedParts` diz qual parte mudou — pelos nós, se o navegador os manteve, senão pelo que ficou
igual em volta. Edição que pega duas partes não grava (aviso). Se nada disso acha o campo (o "190" de um "190K+", uma
linha de um campo "uma por linha", um de vários botões iguais), a **sonda** (`editor/text-probe.tsx`) desenha a página
fora da tela (`createRoot` + `flushSync`, só até o bloco) trocando as letras e números de cada candidato (`rotate`, mesmo
tamanho e tipo) e fica com o único trecho que muda o texto clicado — primeiro por campo, depois por trecho dentro dele.
Candidatos: campos `text`/`textarea`/`number` do bloco e dos itens das listas, título e resumo dos posts, categorias,
menu, títulos de página, `site.theme` (endereço, e-mail) e `site.name`. Texto com sinais em volta ("+10", "50%") procura o
miolo; frase fixa com campos dentro ("Entre para a comunidade" + nome do site) vira um pedaço por campo (`framed`), e a
edição vale para o pedaço em que cair. `textAt` acha o texto por baixo de uma camada transparente (o link que cobre o card). O DOM volta ao de antes (`snapDom`/`restoreDom`) para
o React atualizar os nós dele; `data-sbe-raw` tira o `text-transform` na leitura (rótulo em maiúsculas grava como foi
escrito). Espaço dentro de `<button>` é inserido à mão (o navegador o trataria como clique).

**Gerenciador de anúncios** (`blocks/ad-manager.ts`, modal `editor/AdsModal.tsx`, desde 12/2026): o botão "Anúncios"
abre o menu do protótipo "Anúncios" (criar em 5 passos, meus anúncios, tipos de espaço). Grava em `theme.adManager`
(JSON `{ v, types, ads }`); **com ele presente, é a única fonte** do que cada `AdBox` mostra — `adsConfig` (rodízio por
posição, `spots`), `adName` e a mídia própria do bloco Anúncio deixam de valer. Sem ele, tudo como antes.
- **Espaço** (`AdBox` → `data-ad-slot`): `"<lugar>|<bloco>:<posição>"`, lugar = `page:<id>`, `categories` (todas as
  categorias são um lugar só) ou `posts`; os de dentro do texto do post são `posts|@postSide` / `posts|@postInline`.
- **Tipo**: `{ id, name, format, slots, seconds? }`, formato `faixa | lateral | quadrado | texto`; um espaço fica em no
  máximo um tipo. **Anúncio**: `grupo` (num tipo, `pagesMode` all/some com `pages` = lugares) ou `avulso` (num `slotId`,
  substitui o que o espaço mostra; publicar um avulso pausa o avulso que já estava no espaço); `active: false` = pausado.
- `slotAds`/`slotMedia`: o avulso ativo do espaço, senão os anúncios ativos do tipo que valem no lugar, em rodízio.
  `postAdHasMedia` decide se o `postContent` desenha os anúncios do texto.
- **Slide (várias imagens num anúncio)**: `extra` (as imagens depois de `src`, até `MAX_AD_SLIDES` = 10 no total) e
  `seconds` (2–60, padrão `AD_SLIDE_SECONDS` = 5). `adSlides(ad)` dá a lista; `slotMedia` solta cada imagem como uma
  mídia do rodízio com `seconds` próprio (anúncio de uma imagem só fica com os segundos do tipo). O `AdBox` põe
  `data-sec` em cada `.sb-ad-item` e, com 2+ mídias, a barrinha `.sb-ad-bar` (um `<i>` por mídia); o `fx-runtime`
  (`FX_VERSION` 25) marca `done` nos traços anteriores e `run` no atual, que enche em `--sb-ad-d` (vídeo: a duração
  dele). A barrinha vale para qualquer espaço com mais de uma mídia, inclusive o rodízio de um tipo. No modal, o passo 2
  envia várias (`multiple`, arrastar várias), com miniaturas, mover/remover e "Segundos de cada imagem"; o Resumo passa
  o slide (`SlideShow`). **GIF**: o upload guarda o GIF como veio (`prepareSiteImage`, com a animação), então anúncio e
  slide aceitam GIF animado; no rodízio o `fx-runtime` (`FX_VERSION` 26, `regif`) troca o `#fragmento` do `src` do GIF
  quando chega a vez dele, para a animação recomeçar do primeiro quadro (vem do cache, sem baixar de novo). GIF acima
  do limite de imagem (8 MB) recebe a dica de converter em MP4.
- **Link e nome de cada imagem do slide** (podem ser anunciantes diferentes): `AdSlide.link`/`AdSlide.name` em cada
  `extra`; a primeira imagem usa `ad.link` e `ad.slideName`. `adSlides` devolve cada uma com o seu link (imagem gravada
  antes, sem `link`, fica com o do anúncio) e `slotMedia` passa o link e o nome de cada mídia ao `AdBox`, que, com
  links diferentes, põe cada imagem no seu `<a>`. No modal, com 2+ imagens, o passo 2 troca "Link ao clicar" por um
  quadro "Imagem N de M" com "Nome desta imagem" e "Link ao clicar nesta imagem" da miniatura escolhida (vão junto ao
  mudar a ordem); a revisão lista os links ("1 (Coop): https://…"). O nome do anúncio continua sendo o do slide todo.
- **Enquadramento no passo 2** (`editor/AdFramer.tsx`): a imagem grande é o espaço no formato; arrastar, zoom (barra,
  roda) e os botões de borda/centro/inteira/preencher gravam o `frame` daquela imagem do slide (`AdSlide.frame`; a
  primeira vai em `ManagedAd.frame`). Mesma conta do `AdPreviewDialog` (`dragAxis` em `ad-crop.ts`, `useMediaSize` em
  `media-size.ts`) e o mesmo `adFrameStyle` do site. Miniaturas, Resumo e "Meus anúncios" mostram já enquadrado.
- **Trocar o formato** é só no passo 1 (cartões): o passo 2 mostra apenas o formato escolhido (o `ShapeSwitch` que
  repetia Quadrado/Retângulo/2 quadrados no passo 2 saiu — confundia quem já tinha escolhido). Trocar no passo 1 mantém
  as imagens; o espaço (`slotId`) continua quando `slotAccepts` aceita o formato novo, senão zera espaço e páginas; o
  tipo sempre zera (é por formato). A forma da coluna da direita (`theme.adsSide`) fica no Inspector ("Anúncios da
  lateral direita"). O quadro do Quadrado tem 50% da largura vazio ou com imagem (`uploadBoxStyle`). Textos de ajuda do
  passo 2 ficam em `Tip`.
- **Passo 4, tipos**: cada espaço do tipo é um botão (`pvFocus`): escolhe o tipo, leva a prévia (`LivePreview`, prop
  `focus`) para a página dele, rola até ele e o faz piscar (`data-axfocus`). Se o espaço não está à vista na página
  (`shownIn`: sem tamanho ou cortado por caixa com overflow — a lateral que não cabe na altura das matérias), a prévia
  mostra um aviso fixo no alto em vez de rolar. O espaço do anúncio (`slotId`, clicado no site ou escolhido no avulso)
  segue para o tipo: ao trocar para "Em todos os espaços de um tipo", o tipo do formato que tem ele (`formatTypeOf`)
  vem marcado; sem tipo (`loose`), ele fica no topo da lista ("Espaço escolhido · sem tipo", ⓘ "Por que ele não está
  na lista?") com "Criar tipo com ele" — `openTypeEdit(..., [slotId])`, e o "+ Criar novo tipo" também já vem com ele
  marcado —, em vez de só oferecer tipos que não passam por ele (a prévia ia para a página de outro tipo).
- **Vários anúncios e editar**: `goCreate(preset)` abre direto na imagem com formato/lugar escolhidos ("+ Novo anúncio de
  …" em "Meus anúncios", "Criar outro no mesmo lugar"/"de {formato}" no fim); `openEdit` abre um existente na revisão.
  Clicar num espaço no canvas passa `data-ad-slot` (`initialSlot`) e o modal abre na view `slot` ("Este espaço",
  `presetForSlot`: no tipo do espaço com `pages` = o lugar; sem tipo ou com avulso, avulso no espaço).
- **Lista de espaços** (`editor/ad-slots.ts`, `collectAdSlots`): cada página, a 1ª categoria e o post mais recente são
  desenhados fora da tela (`createRoot` + `flushSync`, modo edit, anúncios ligados) e os `[data-ad-slot]` viram espaços,
  numerados por formato em cada lugar ("Faixa larga 2", "Lateral 1º") com "onde fica"; os dois do texto do post entram
  sempre que o post tem o bloco "Conteúdo do post". O desenho é num palco invisível preso ao `body`, com a largura e a
  moldura da prévia (`AD_PREVIEW_W` = 1280, `container: sbf`, `frameQueries`, `sbFlowFit`), e cada caixa é medida com
  `shownIn`: espaço que existe no bloco mas não aparece (coluna da direita que não chega até ele, quadrado livre que o
  carrossel não mostra) fica com `hidden` e é numerado depois dos que aparecem (`slotNumbers`). O modal só **oferece**
  os que aparecem (formatos do passo 1, páginas e lista do avulso, espaços dos tipos, "Organizar tipos"); os escondidos
  continuam em `all`/`slotById` para os tipos e anúncios que já os usam (o espaço já escolhido de um avulso e os do
  tipo em edição continuam na lista). Sem layout (largura 0), todos contam como aparecendo. Página com "Mostrar mais"
  (`editor/show-more.ts`, `MORE_BUTTON`: `.sb-news-more[data-step]` do feed, `.zy-more[data-step]` do arquivo Zyrion):
  guarda os que aparecem, abre as listas até o fim (`showAllMore`, o mesmo que os cliques do `nav-runtime`), roda o
  `sbFlowFit` de novo e mede outra vez — os que só aparecem assim ganham `more` (oferecidos, numerados depois dos de
  antes, "onde fica" com "· depois de “Mostrar mais”"). Em cada `.sb-news-sidecol`, o último espaço que aparece, se
  for quadrado, ganha `tight`: o retângulo grande (dois quadrados) não cabe nele.
- **Conversão** (`migrateAds`): enquanto o site não tem `adManager`, o modal mostra os anúncios antigos convertidos e a
  primeira gravação salva a conversão — um tipo por (formato, chave antiga), cada mídia do rodízio vira anúncio `grupo`
  (com as páginas dela), e anúncio fixo / mídia própria do espaço / mídia do bloco (fora do portal) viram `avulso`.
- **Retângulo × quadrado na coluna**: a Lateral é sempre o retângulo grande (`formatSpec` → 300 × 600, qualquer
  `adsSide`) e `formatShape(format)` dá a forma que o formato pede (`retangulo`/`quadrado`). No passo 4 do avulso, os
  espaços com `shape` da outra forma ficam num grupo à parte ("Quadrados · viram retângulo") e `chooseSlot` abre o
  `AdShapeDialog` (com `lead`/`notes`/`scope`) antes de escolher; "Trocar" grava a troca no rascunho
  (`Draft.shapes`), não no site. `pendingShapes(d)` filtra as que valem (o espaço do avulso ou `grupoSlots` do tipo,
  só para a forma do formato): a prévia usa `pvSite` com elas e `publish` grava `theme.adsShapes` junto com o
  `adManager` (um Ctrl+Z). No grupo, escolher o tipo (`pickType`, `saveType` voltando ao assistente, `presetForSlot`)
  já preenche `Draft.shapes` com `autoShapes` — os espaços do tipo com a outra forma que `canTurn` (o último quadrado da
  coluna fica de fora) —, e o aviso oferece "Manter quadrados" (`shapes: {}`) ou, mantido, "Trocar para …"; a
  etiqueta do espaço do anúncio na outra forma vira "Seu anúncio · cortado no quadrado".
  `presetForSlot` num espaço da coluna escolhe o formato pela forma dele. Fora disso (passo 3, grupo), clicar num
  espaço da coluna na prévia troca na hora (`setSpotShape`), como no editor. Antes de escolher onde (passo 3; no 4,
  sem espaço do avulso ou tipo), `shapesShown` põe na prévia todos os espaços da coluna da página na forma do formato
  (com a Lateral, quadrados viram retângulos) — escolhido, só `pending`. Os que viram retângulo vão em `merged` e o
  `LivePreview` marca `data-axmerge`: linha tracejada no meio (com o anúncio, uma `mask` abre a fresta na imagem do
  `.sb-ad-item` para ela aparecer) e a etiqueta "No lugar de 2 quadrados". `noRoom` (o
  `tight` com a Lateral, ainda quadrado) tira o espaço da escolha: fora de `shapesShown`, desativado na lista ("O
  retângulo não cabe: é o último quadrado da coluna") e sem clique na prévia.
- Trocar entre "Em todos os espaços de um tipo" e "Em um espaço só" (passo 3) fixa a prévia na página aberta
  (`setPvPage(pv)`) e não apaga o espaço escolhido (`slotId`/`avPage` continuam no rascunho; só valem no avulso), e
  `pickType` mantém a página quando o tipo tem espaço nela: a prévia não muda sozinha de aba.
- Prévia dos passos 3 e 4: o `SiteRenderer` com um `adManager` só com o anúncio em edição nos espaços dele; o
  `LivePreview` marca cada `[data-ad-slot]` com `data-axpv` (`mine`/`possible`/`other`) e o CSS desenha contorno,
  tracejado, listras e etiqueta na escala do zoom. No avulso, clicar num espaço tracejado escolhe ele. O "Mostrar mais"
  da prévia abre as próximas linhas (`showMore` + `sbFlowFit`); ao rolar até o espaço em foco ou escolhido, se ele não
  aparece, `showMoreUntil` clica no "Mostrar mais" que vem depois dele até ele aparecer (ou a lista acabar — aí o aviso).
- **"Mostrar mais" no editor** (`onCanvasClick`): clique sem tecla no botão abre as próximas linhas (`showMore`, só no
  DOM: o `hidden` das linhas, que o React não reescreve enquanto o valor não muda; o botão some com `display:none`) e
  seleciona o botão sem entrar na escrita (o texto se edita com dois cliques).
- "Colocar vídeo" em anúncio (`video-places.ts`) com o gerenciador vira anúncio `grupo` do tipo da posição.
- A regra dos anúncios no texto dos posts continua no `PostAdsPanel` (Organizar tipos → "Regra dos posts", ou clique num
  anúncio de dentro do post), sem as mídias quando há `adManager`.

**De onde vêm os posts** (`Block.posts`: `category` = slug, `skip`): campo do bloco, não das props, para valer em
**qualquer** bloco que lista posts sem mexer em cada um — o `renderBlocks` entrega ao bloco (e aos filhos) um `ctx` com só
esses posts (`renderer/post-source.ts`, `withPostSource`; categoria que não existe é ignorada). Esquema, `repairSite` e
`withNewIds` conhecem o campo; `setBlockPosts` (`tree.ts`) grava. No editor, `postSourceOf` (`SiteEditor`) acha os blocos de
posts pelos links para posts no DOM (ou `posts` já definido) e liga o quadro no topo do `Inspector` e o menu "Posts" da
`QuickBar`, os dois com `PostSourceControls`. Bloco com colunas que puxam cada uma da sua categoria declara
`itemPosts` na definição (`{ list, category, skip }`; hoje `hubSections` e `hubTop`) e marca cada coluna com
`data-sb-item="<índice>"`: com um elemento de uma coluna selecionado, `postSourceOf` edita só aquele item da lista
(`item` no quadro: "· coluna “Esporte”") e tira a categoria do `Block.posts`, que filtrava as colunas todas.

**Paginação** (`Block.posts.paging` = `"more"` | `"pages"`, `per` = posts por página; `renderer/pager.ts`): no site
(modo `view`, fora de miniatura), o `SiteRenderer` desenha o bloco de novo para cada página com `skip + (página − 1) ×
per` (até `PAGER_MAX`), em cópias escondidas logo depois dele com o mesmo `data-block-id` (os estilos do bloco valem
nelas, mas só o original leva os `<style>`) e `data-sb-page`; a barra `nav.sb-paging[data-sb-pager]` vai dentro do
original (a classe `.sb-pager` é a do bloco de arquivo com Anterior/Próxima, não confundir). O `PAGER_JS`, dentro do
`FX_RUNTIME`, descarta as cópias que não trazem post novo, leva a barra para depois da última e liga os botões:
páginas numeradas mostram uma cópia por vez (`sbPagerItems` = `pagerItems`, com "…"); "Carregar mais" revela a próxima e
marca nela com `data-sb-same` o que repete o bloco de cima (título, busca) e os posts já vistos. No editor não há cópias:
a barra aparece estática e o quadro "De onde vêm os posts" mostra quantas páginas dá (`pageCount` sobre os posts da origem).

**Redes sociais** (`blocks/social-networks.ts`): as redes com ícone — marcas com o desenho oficial do Simple Icons
(CC0, `simple-icons@13.21.0`; o Medium da 10.4.0, o símbolo em vez do nome escrito; path 24×24 e cor da marca; `on` = cor do ícone sobre a marca, preto nas claras) e
genéricos de traço do Lucide (site, e-mail, telefone, localização, RSS, link). `findNetwork(nome, url)` acha pelo nome,
apelidos ou endereço; `SocialIcon` (todos os templates) e `NetworkGlyph` usam ela. O bloco `kitSocialIcons`
(`blocks/social-icons.tsx`, CSS `.sb-soc` em `renderer/kit.ts`) tem cinco estilos; no painel Elementos, a categoria
"Redes sociais" mostra o bloco e os prontos (`SOCIAL_PRESETS` em `ElementsPanel`: cada estilo e cada rede), que entram
pelo `onInsertSaved`. Rede nova: acrescente em `SOCIAL_NETWORKS` (o path do `icons/<slug>.svg` do Simple Icons).

**Botões flutuantes** (`kitWhatsapp`, `blocks/whatsapp-float.tsx`, CSS `.sb-wa` em `renderer/kit.ts`, sem depender das
regras de `.sb-float` que as variantes reescrevem): o WhatsApp fixo num canto da tela, `shape` `round` (só o ícone) ou
`pill` (ícone + `label`). Leva a `wa.me/<número>?text=<mensagem>` (`whatsappNumber`: com 10 ou 11 dígitos e sem `+`
entra o 55) ou, sem número, ao `url`. No painel Elementos, a categoria "Botões flutuantes" (`kitFloat`) mostra os dois
prontos (`FLOAT_PRESETS` em `ElementsPanel`; `PRESETS` liga cada categoria aos prontos dela e esconde o bloco sozinho).
`BlockDefinition.floating` faz o editor (`floatingTarget` no `addBlock`/`addCopy`) e a ferramenta `adicionar_bloco`
da IA porem o bloco no fim de `site.footer`, seja onde for solto: aparece em todas as páginas e, no editor, o
`.sb-block` dele fica `position:sticky;bottom:0;height:0` (como o `whatsappFloat`), com o botão `absolute`, preso
embaixo do canvas. No celular (≤ 600px) o tamanho cai para no máximo 54px.

**Página de links (Linktree)** (`kitLinktree`, `blocks/linktree.tsx`, CSS `.lt` em `renderer/linktree.ts`): foto ou capa,
logo, nome, bio, redes (`socials`, em cima/embaixo/os dois) e a coluna de botões (`links`: `label`, `sub`, `url`,
`icon`, `image`, `highlight`, `bg`/`color` só do botão). Todo o visual são props que viram variáveis `--lt-*`; cor que
não for hex/rgb/hsl vira vazio (não entra no `style`). Hover (`hoverFx` + `hoverBg`/`hoverText`/`hoverBorder` +
`hoverMs`) e a entrada animada (`animate`, só com `mode: "view"`) são CSS puro. `linkLayout: "banner"` desenha cada
link com `image` como banner (`aspect-ratio` por `bannerRatio`, texto por cima com `bannerText`); sem imagem, botão.
`font`/`nameFont` guardam a pilha CSS de uma das `LINKTREE_FONTS` (`'Anton', Impact, sans-serif`…): o nome entre aspas
nas props faz o `fontStylesheet` baixar a fonte; fora da lista vira vazio. No `name`, `**palavra**` sai em
`markColor`. `bgPattern` (grade/pontinhos) e `glow` ("Gradiente no topo";
vale por cima da cor, do degradê ou da foto) são pseudo-elementos do `.lt`. `LINKTREE_MODELS`
são os sete modelos
(`style` = visual, `content` = exemplo); os campos `look`, do fundo (`bg*`) e `glow` têm `pin: "style"`: saem da aba Conteúdo e
ficam numa seção própria da aba Estilo, com os controles dela (`editor/StyleFields.tsx`; número com `range` vira barra).
O `derive` do `look` grava o visual do 1º
modelo com o `style` do escolhido por cima (o que só um modelo tinha, como os banners, volta ao padrão)
(a ferramenta `editar_bloco` da IA também aplica o `derive` dos campos que recebe, com o que ela mandou por cima). No
painel Elementos, a categoria "Linktree" (`kitLinktree`) mostra os modelos (`LINKTREE_PRESETS`, miniatura
`linktreeThumb`). `BlockDefinition.page` (`{ slug, title }`) faz o editor (`addAsPage` no `addBlock`/`insertSaved`)
criar uma página nova `bare` com o bloco (`addBlockPage` em `site-ops.ts`, endereço livre a partir de `links`) e abrir
ela; colar continua pondo no lugar. Cada botão e ícone de rede tem `data-sb-field="links.N"`/`"socials.N"`: o clique
abre aquele item no painel, e Delete tira ele da lista.

**Galeria de ícones** (`blocks/link-icons.ts`, campo `kind: "icon"` do `FieldInput`, `IconField` em `fields.tsx`):
as redes de `SOCIAL_NETWORKS` mais ícones gerais de traço do Lucide (`GENERAL_ICONS`: agenda, documento, fotos, loja…),
numa grade com busca por nome e apelidos. Guarda o `id`; vazio = automático (`linkIconFor` acha a rede pelo link);
`none` = sem ícone. Ícone novo: acrescente em `GENERAL_ICONS` (o teste confere que os ids não repetem).

**Ícones de redes do template** (rodapés, barras do topo): o clique num deles mostra na `QuickBar` o mesmo menu "Rede"
do `kitSocialIcons` (sem as cores só dele), mais Duplicar e Excluir. `socialItemAt` (`editor/template-social.ts`) acha a
rede pelo link clicado: a posição dele entre os irmãos numa lista `{ label, url }` do bloco do mesmo tamanho, ou num texto
uma por linha (`nome | link | …`, os de `parseLinks`/`linkLines`), com rede conhecida e o mesmo `aria-label`/`title`
quando o link tem. Trocar a rede troca o nome (o `SocialIcon` desenha por ele) e o link de exemplo (`swapNetworkUrl`);
link próprio fica, com aviso para conferir no botão Link.

**Post criado**: "Criar post" no `PostModal` abre o `PostCreatedDialog` (Copiar link — `siteUrl` = `https://` + domínio
publicado + `postPath`, com seleção do campo se a área de transferência falhar — e Pré-visualizar o post, que é o
`onOpen` do modal).
"Criar post" também **publica o site na hora** (`publishPost` do `SiteEditor` → `doPublish`: salva e publica) e o
`PostCreatedDialog` só mostra o link e o Copiar link depois que a publicação termina. Antes, o link aparecia na hora e
quem abria ou compartilhava antes de publicar via "página não encontrada" (a publicação leva ~15–18 s num portal de
~250 posts). O servidor não manda o andamento: a porcentagem anda pelo tempo (`editor/publish-time.ts`, ~86% no tempo
esperado, no máximo 95% até a resposta), calibrada pela média das últimas publicações daquele domínio neste navegador
(`localStorage` `sbe-publish-ms:<domínio>`). Não publica sozinho quando há alterações pendentes que não são de posts
(entradas do histórico sem o rótulo `Post ·`): aí o aviso mostra "Publicar agora" dizendo quantas vão junto. Site sem
endereço ou com `askPassword` (VPS do usuário): comportamento antigo, link com o aviso de publicar.

"Salvar post" (post aberto ou post solto da página) também publica sozinho, pelo mesmo `publishPost` (num efeito,
depois da renderização, para o salvar antes de publicar já levar a alteração); o rodapé do `PostModal` mostra
"Publicando… X%" (`PublishingLabel`/`usePublishProgress` do `PostCreatedDialog`), "✓ No ar." ou o erro com "Tentar de
novo". Enquanto uma imagem do modal sobe (contador `sending`), o botão de salvar fica "Enviando imagem…": antes, salvar
no meio do envio gravava o post sem a imagem.

Publicar no editor (`doPublish` do `SiteEditor`) é **uma de cada vez**: pedida no meio de outra, roda uma vez depois
dela (pedidos seguidos viram uma só), e o "Publicando… X%" (`publishClock`) aparece no botão "Revisar e publicar" e
na barra "Divulgar" — que segura Copiar matéria, Copiar link e WhatsApp até terminar. Antes de salvar, espera as
imagens que ainda estão subindo (`uploadsRef`, contado no `onUploadImage`). Ao terminar, tira da lista de pendentes só
as alterações que já estavam salvas quando a publicação começou (`logRef`): o que mudou durante ela continua pendente.
No servidor, `runPublish` passa pela fila por site de `lib/site-builder/publish-queue.ts`: duas publicações do mesmo
site corriam e a que leu o site antes podia terminar depois, trocando a pasta no ar por uma sem o post novo.

**Publicação mais leve** (`sharedAssets` do `exportSiteToStatic`, ligado no `runPublish`): o CSS base do site
(`siteBaseCss`: fontes enviadas, `siteCss` dos blocos e o visual do template, ~150 KB) e o `FX_RUNTIME` (~60 KB) iam
inteiros em cada página. Agora vão em `_sb/site-<hash>.css` (ligado no `<head>`, depois do estilo do `body`, com
`data-sb-css`) e `_sb/fx-<hash>.js`; o `SiteRenderer` com `externalCss` não emite o `<style>`. Num portal de ~280
posts a geração do HTML ficou ~1/3 mais rápida e os arquivos gravados caíram de ~70 MB para ~27 MB. O HTML de cada
página é o mesmo de antes tirando essas duas partes (`static/shared-assets.test.ts` confere em todos os templates).
A navegação sem recarregar (`NAV_RUNTIME`) recarrega a página inteira quando o `link[data-sb-css]` da página nova é
outro (o site foi publicado de novo com outro CSS). O log "HTML estático gerado" traz `msBuscas` (vídeos e métricas,
agora em paralelo) e `msHtml`.

**Divulgar** (`editor/PostShareBar.tsx`): com o canvas num post, a barra abaixo do zoom copia a matéria no formato do
WhatsApp (`*título*`, subtítulo, link — `postShareText` em `blocks/post-share.ts`; o padrão das redações, sem o
primeiro parágrafo; post sem o campo Subtítulo usa a primeira linha do texto se ela for `### `), o link, a capa (vira PNG
num canvas para o `ClipboardItem`; se o navegador recusar ou o CORS barrar, mostra "Abrir a capa") e abre
`wa.me/?text=`. Avisa post em rascunho, site sem domínio e alterações não publicadas (`log` do editor; "Revisar e
publicar" abre o `ReviewDialog`). O primeiro parágrafo (`postLead`, usado no resumo da prévia do link) vem dos
blocos "Post" e "Texto", pulando subtítulos e mídias; sem texto, o resumo.

**Prévia do link** (Open Graph): `shareTags` em `static/exportStatic.tsx` põe `og:*`/`twitter:card` em toda página.
Post: título, `postSummary` (resumo ou primeiro parágrafo), `postShareImage` (capa sem o `#sbf`, ou miniatura do
YouTube) e `article:published_time`; páginas e categorias: o título, a descrição do site e `theme.shareImage` ("Imagem
ao compartilhar o link" em Google (SEO)). O `runPublish` passa `siteUrl` (`og:url`) e `shareImage`
(`lib/site-builder/share-image.ts`): imagem do nosso bucket vira `PUBLIC_URL/api/site-builder/share-image?k=<chave>&f=<x,y>`,
rota pública que lê a chave direto do Storj (só `site-builder/…` de imagem — nunca uma URL de fora), recorta 1200×630
como `object-fit: cover` no ponto do recorte e devolve JPEG com cache de um ano (a chave é única por envio). As capas
ficam em WebP, que o WhatsApp nem sempre mostra. Posts publicados antes só ganham as tags ao republicar.

**Economia, agenda e horóscopo automáticos** (`hubWidgets`, `auto: "yes"`, o padrão desde 12/2026 — bloco antigo com campos manuais gravados ganha `auto: "no"` ao abrir o editor, `editor/widgets-mode.ts`; todas as chamadas levam User-Agent de navegador, sem ele ESPN e Yahoo respondem 403 em alguns ambientes; gráfico do dia do Ibovespa por `interval=5m`; agenda dia a dia na ESPN, que não aceita período no futebol, até 4 jogos; "Leia a previsão completa" → Personare ou `horoLinkUrl`; o runtime recarrega a cada 60 s): APIs públicas sem chave — Ibovespa do Yahoo Finance
(`/v8/finance/chart/%5EBVSP`, exige User-Agent de navegador) + dólar/euro comerciais da AwesomeAPI (card no modelo dos portais:
pontos, %, "Moedas | Compra", "atualizado …" e "fonte: …"; sem o Yahoo, o dólar vira o destaque), placar da ESPN (`?dates=` de Brasília, até 3 ligas;
escudos por `espnLogo`, 64px pelo `combiner` do CDN; 3 jogos e o resto em "Mais jogos", um `<details>` que mostra os
`.sb-hub-game-x` por `:has()`, sem JS) e freehoroscopeapi.com (inglês) traduzido pelo MyMemory (se o tradutor recusar,
sai o inglês e ele fica em pausa 30 min). O card do horóscopo **não mostra "fonte: …"** (só a economia mostra): a API não manda `source` e o rodapé vazio some pelo CSS (`.sb-hub-foot:empty`). A grade de signos (`data-sign`) só funciona no site publicado: o
`widgetsScript` pede a rota com o signo clicado. Modo manual: `splitMatch` separa o jogo digitado. A leitura é pura em `blocks/hub-widgets.ts`; a busca com cache (5 min, 2 min, 1 dia por signo) em
`frontend/src/lib/site-builder/widgets.ts`, servida pela rota pública `app/api/site-builder/widgets` (CORS aberto). O editor
grava em `feed` pelo `onLoadWidgets` (a cada 10 min ou ao mudar signo/ligas); a publicação usa `withFreshWidgets`; o site
publicado atualiza ao abrir com o `widgetsScript` (`renderer/widgets-runtime.ts`), só nas páginas com `data-sb-widgets`.
Sem o automático, valem os campos digitados (`showWhen` no `auto`).

**Vídeos em alta** (`hubVideos`, Portal): `auto` ("yes"/"no", campo `switch`) escolhe entre os links colados (`items`) e
os últimos vídeos do canal (`channel` + `kind` videos/shorts/lives + `count`), guardados em `feed` como o "Vídeos curtos".
A regra pura fica em `blocks/hub-videos.ts` (`hubVideoList`, `hubFeedStale`, `videoThumb` — capa vazia de link do YouTube vira
`youtubeThumb`). O editor busca pelo `onLoadVideos` (o mesmo do botão "Vídeos") e a publicação por `withFreshHubVideos`
(`frontend/src/lib/site-builder/hub-videos.ts`). O switch, o canal, "Mais detalhes" e a lista manual têm `pin: true`: o `Inspector` os mostra no topo (`.sbe-pinned`), com o bloco ou um item dele selecionado, e tira da seção Conteúdo. "Mais detalhes" é um campo `modal` (`itemFields` + `guide`, renderizado
pelo `FieldInput` com `values`/`onProp`). Automático por página: `editor/hub-videos-places.ts`, na aba Automático do botão
"Vídeos".

**Vídeo automático em qualquer bloco de vídeo** (`blocks/auto-videos.ts`): o bloco declara `autoVideo` no `defineBlock`
— `{ url, cover? }` (um vídeo: a prop do link recebe o mais recente do canal, `cover` a capa dele) ou `{ list, item, max }`
(lista: até `count` vídeos, cada um montado por `item`). O `defineBlock` estende o schema com `AUTO_VIDEO_SHAPE` (as
mesmas props do "Vídeos em alta": `auto`, `channel`, `count`, `feed`, `kind`), põe no topo os campos fixos (switch,
canal e o modal "Mais detalhes", `autoVideoFields`), esconde o campo manual e o da capa com o automático ligado
(`showWhen`, se o campo ainda não tem um) e troca as props no render (`withAutoVideos`, que passa pelo schema de novo para
os itens da lista ganharem os padrões). Sem vídeo guardado do mesmo canal e tipo, vale o manual. `hasAutoVideos(type)`
(`blocks/registry.ts`) junta o `hubVideos` e os blocos com `autoVideo`: é o que o editor (efeito que busca pelo
`onLoadVideos`), a publicação (`withFreshHubVideos`) e a aba Automático do botão "Vídeos" (`hubVideosPlaces`) percorrem;
guardam até `AUTO_FEED_MAX` (12). Na Igreja (`cvHero`, `cvExplore`) o manual é o vídeo de boas-vindas do tema: o bloco só
tem `videoUrl` para o automático. Bloco de vídeo novo: declare `autoVideo` e ponha o tipo em `VIDEO_BLOCKS` do
`auto-videos.test.ts` (o teste renderiza cada um no template e confere o vídeo do canal). TikTok e Instagram não entram no
automático (precisam de conexão com a conta, como no "Vídeos curtos"): ficam no link colado à mão.

**Novo post** (`editor/PostModal.tsx` + regras em `editor/post-draft.ts`): o modal é um navegador do site. A prévia
(`SiteRenderer` em modo `edit`, igual ao canvas, `frameQueries`, sem `FxRuntime`) começa na página aberta no editor
(`currentPath`); os cliques nela não navegam o editor: aba do menu troca a página da prévia (o seletor de aba
acompanha) e link de post abre aquele post para edição. Fora de um post, cria um post novo (`applyDraft`, `cat:<id>`;
imagem = capa, vídeo e texto no corpo; `layout` = modelo na Manchete). Dentro de um post, edita o próprio post
(`postToForm` / `applyPostForm`): o corpo feito só de `text`, `heading` e um `postItem` de vídeo vira um texto
(`bodyToText`) e volta a ser blocos ao salvar (`textToBody`); corpo com outros blocos deixa o texto para o editor. Site
sem categorias: as abas são as páginas e o post é um `postItem` no fim delas (`applyContent` / `removeContent`). Cada
salvar chama `onApply` (vai para o `edit` do editor) e o modal continua aberto. O texto é o editor visual
`editor/RichTextField.tsx`, que guarda o mini-markdown pela conversão de `editor/rich-text.ts`. Mídia no meio do
texto: os botões Imagem/Vídeo inserem `![legenda](endereço)` num parágrafo próprio (`MEDIA_LINE`); no editor é um
`<figure data-media contenteditable=false>` (`mediaHtml`), no site o `TextMedia` (vídeo com controles, embed do
YouTube/Instagram/TikTok, imagem e `figcaption`). No corpo do post, bloco `image` sem link ↔ linha de mídia.

**Colar na descrição**: `pastedHtmlToMarkdown` (`editor/rich-text.ts`) passa o HTML da área de transferência pelo mesmo
conversor — ficam links, negrito, itálico, sublinhado, títulos, listas e parágrafos; `<style>`/`<script>` e links `javascript:`
saem, e o `<b style="font-weight:normal">` que o Google Docs põe em volta de tudo não vira negrito.

**Partes que se repetem** (`sharedParts`/`sharedNote` em `editor/tree.ts`): cabeçalho, rodapé, `postLayout` e `categoryLayout`.
A aba Páginas → **Modelos** lista cada uma com o alcance e abre no canvas (`openPart` no `SiteEditor`); o `Inspector` mostra o
aviso "Faz parte do …" quando o bloco selecionado está numa delas.

**Aba Texto** (`editor/TextPanel.tsx`, modelos em `editor/text-presets.ts`): o bloco `textBox` (`blocks/text-box.tsx`, CSS
`.sb-tb` em `renderer/styles.ts`) entra solto (`Block.place`) por `placeText`: no bloco selecionado, se está à vista, senão no
do meio da tela; página vazia, como bloco no fluxo. A letra vem toda do estilo do bloco (os filhos herdam com `!important`,
então os títulos do template não mudam a cara dela); nas combinações, o segundo texto (`text2`) tem tamanho em em (`ratio`)
e a fonte em `elStyles["1.2"]`, e assim a quina (`startPlaceResize`) só muda o `fontSize` do bloco. Em tela estreita a letra
não passa de 11% da largura. Sem cor no modelo, vale a do bloco se tiver contraste (≥ 3) com o fundo **do bloco**; senão
a do primeiro texto dele, ou preto/branco. Não olha a foto embaixo do ponteiro: no celular o texto sai de cima dela.
Se nem assim ela aparece no fundo que ele tem no celular (destaque com o fundo numa camada de dentro), `props.narrow`
guarda outra para a tela estreita; escolher uma cor (`updateBlockStyle`) tira essa. `writeNext` abre a escrita assim que ele aparece no canvas. Fonte nova num modelo precisa estar em
`SITE_FONTS`. O envio de fonte é o mesmo do painel "Fonte" (`editor/font-upload.ts`).

**Painel "Fonte"** (`editor/FontPanel.tsx`): aba do painel esquerdo sem botão na coluna de ícones, aberta por `openFonts`
(`SiteEditor`) a partir da barra flutuante, da Tipografia (`"item"`) ou do tema (`"site"`); fechar volta à aba de antes. O catálogo é
`renderer/font-catalog.ts` (nome, pesos e tipo, por popularidade); `ALL_FONTS` = as de base (`SITE_FONTS`, primeiro, para o endereço do
CSS dos sites prontos não mudar) + catálogo. O site só baixa as citadas no JSON (`quotedFonts`, uma passada só). Estilos, busca,
recomendadas e recentes (`localStorage`) em `editor/font-styles.ts`. As amostras (`editor/font-preview.ts`) pedem ao Google só as
letras mostradas (`text=`), 12 famílias por vez e só das linhas à vista, e entram com **apelido** (`amostra …`): com o nome real,
tomariam o lugar da fonte do canvas. Família nova no catálogo precisa ter o alfabeto latino e o peso 400.

**Onde entra um elemento novo**: `insertTarget` (`SiteEditor`) decide para clique (Elementos, Meus elementos, Ctrl+V):
depois do bloco selecionado; sem seleção, o `clickTarget` (gravado no `pointerdown` do canvas); senão, o fim da página.
Arrastar do painel (`ELEMENT_DRAG_TYPE`; o elemento vai por `onDrag`, porque o `dataTransfer` só se lê no `drop`) usa
`insertTargetAt(x, y, "drop")` e mostra `.sbe-dropline`. A regra do ponto é pura, em `editor/insert-point.ts`
(`pointTarget`; ao soltar na divisa com o cabeçalho ou o rodapé, `keepOnPage` mantém o elemento na página); a cópia entra com `insertBlockCopyAt` (`tree.ts`).

**Categorias de Meus elementos**: cada elemento salvo leva `category` no JSON do armazenamento
(`site-builder/elements/<conta>/…`, rota `api/site-builder/elements`; sem tabela): o id de uma categoria pronta do painel
(`ELEMENT_GROUPS` em `editor/element-groups.ts`, ex. `kitHero`), o nome de uma criada pela pessoa, ou nada para "Meus
elementos". O `SaveElementModal` escolhe (ou cria) a categoria ao salvar e ao editar (lápis no card, `PATCH` com
`category`); `resolveCategory` faz o nome digitado cair numa pronta ou numa já criada. As criadas não têm registro próprio:
`customCategories` as tira dos elementos salvos, então são da conta e somem quando ficam vazias. No `ElementsPanel`, os
elementos aparecem na categoria escolhida (nas prontas, junto dos blocos do catálogo) e as criadas viram abas.

**Elementos padrão e Excluídos**: o admin master (`isMasterAdmin` no usuário real, `getRealUser`) salva com `scope:
"global"` em `site-builder/elements-global/…` (`globalElementKey`/`isGlobalElementKey` em
`lib/site-builder/element-library.ts`). O `GET` devolve, para todos, os da conta mais os padrão (`scope: "global"`); só ao
master manda `master: true` e `trash`. Só ele faz `POST`/`PATCH`/`DELETE` nos padrão (os demais recebem 403). `DELETE`
do master não apaga: grava `deletedAt` no JSON (vale também para os elementos da conta dele) e o item sai de `items`
para `trash`; `PATCH` com `restore: true` tira o `deletedAt`; `DELETE` com `permanent: true` num que já tem `deletedAt`
chama `removeFile` (sem `deletedAt` é recusado). Os demais usuários seguem excluindo na hora. Os padrão ficam em cache
na rota pelo tamanho e data do arquivo (`globalCache`), para o painel de todo mundo não baixar tudo a cada abertura. No
editor: `ElementLibrary.overview()` (`canShare`, `items`, `trash`), `restore`, `removeForever` e `save(…, scope)`; o
`SaveElementModal` recebe `loadOptions` (categorias + `canShare`) e mostra **Para quem**; a dupla confirmação é o
`again` do `ConfirmRequest` (`ConfirmDialog` troca a pergunta sem fechar e deixa o foco no Cancelar).

**Copiar e colar (Ctrl+C / Ctrl+V)**: `selectionBlock` (`SiteEditor`) transforma a seleção em bloco: o inteiro ou, com
itens, o recorte do `cropBlock` (o mesmo de "Salvar em Meus elementos"). `editor/clipboard.ts` guarda em `localStorage`
(`sbe:clipboard`), sem tocar na área de transferência do sistema, então cola em qualquer página, em outro site e depois de
recarregar. O Ctrl+V insere com `insertBlockCopy` (ids novos) depois do bloco selecionado ou no fim da página aberta. Botão
Copiar nas barras de ação do `Inspector`.

**Duplicar qualquer coisa (Ctrl+D)**: `duplicateSelection` (`SiteEditor`) é o Ctrl+D, o "Duplicar" da `QuickBar` (um item
ou vários) e o do `Inspector`. Sem item selecionado (ou num item solto), duplica o bloco inteiro (`duplicateWhole`; a cópia de
item solto sai deslocada por `shiftPlace`). Com itens, cada um vira: item de lista do bloco (o próprio ou o item de que faz
parte, pelo `matchItem` + posição entre os irmãos) → `duplicateItemsPatch`; parte de card de lista de posts
(`[data-repeat-list] > *`) → `duplicatePost` e `limit` + 1; link do menu (cabeçalho ou `nav`) → `duplicateMenuItem`;
qualquer outra parte do modelo → **cópia solta** no mesmo bloco: `cutoutBlock` (`editor/duplicate.ts`) clona o bloco com
só aquela parte à mostra (`cropPaths` oculta o resto) e as caixas em volta dela com `display: contents`, então a parte
ocupa a caixa do item solto sem o espaçamento nem a grade de onde estava, com as classes e a herança de fonte e cor; do
`style` do bloco só ficam letra e cor. `looseLook` mede a proporção da foto, a altura mínima de um quadro e tira o
`position: absolute`; `loosePlace` põe a cópia na caixa do original, `DUP_OFFSET` px deslocada. Tudo num passo de desfazer.
Escrevendo num texto do canvas, o Ctrl+D grava o texto e duplica (pela versão nova da função, via `duplicateRef`). Item
solto (que não seja imagem nem ícones) já selecionado: o clique seguinte entra nele, para editar o texto da cópia.

**Vitrine: foto e manchetes passando juntas** (`hubFront`, `leadMode: "rotate"`): as `rotateCount` matérias da área 0
(categoria e "pular" do Destaque, completadas com as outras do site) viram os slides da foto (`data-post` = posição) e
todas entram no `<ul data-sb-follow>`, com `data-off` nas que não estão entre as 3 seguintes. No carrossel em fade
(`data-si-car` + `data-follow`), o `fx-runtime` (`ffollow`) reordena a lista a cada slide (`order` 1–3, o resto
`data-off`). Sem JS, a foto da 1ª e as 3 seguintes. Padrão `photo`: igual a antes (`leadCount` posts na foto, 3 links
parados).

**Sliders e carrosséis (todos os templates, exceto o Portal)**: passam **um item por vez** (sozinhos e nas setas),
o tempo vem de um campo do bloco e **congelam com o mouse em cima** (voltam ao sair). Cada runtime guarda um `hov` e
o `play()` não religa o timer enquanto o mouse está em cima — clicar numa seta ou bolinha troca o slide e continua
congelado. Implementações (`renderer/fx-runtime.ts`, salvo indicado):
- `.sb-af-car`/`.sb-rv-car`/`.sg-car` (depoimentos `.sb-cslider` de ÁreaFlix, Resolvit, Seguidores, SEO Pack, Raiz,
  Motorista; tempo em `data-sec`): a seta fica no `nav-runtime.ts` e anda **um cartão** (`children[1].offsetLeft -
  children[0].offsetLeft`, arredondado à posição); o autoplay é um `setTimeout` que se refaz a cada seta/bolinha. As
  bolinhas são **uma por posição** (`round(max / passo) + 1`; as que sobram ganham `display:none`). O `.sb-cslider` do
  Portal (sem essas classes) continua andando ~80% da tela.
- `[data-sb-slider]` (Motorista e Patrimonial), `[data-si-car]` (`SiCar`, slide e fade; `data-delay` + `data-speed`),
  `[data-zy-slider]`/`[data-zy-car]` (Zyrion: `sliderSeconds`/`seconds` viram `data-delay`) e `[data-mr-media]` (Raiz).
- `SiCar` não usa mais `pause={false}` nem `advance="page"` em nenhum template; Corte e Gatilhos mantêm a opção
  "Pausar ao passar o mouse" (padrão sim).
Ao mexer num runtime, suba `FX_VERSION` / `__sbNav` (o editor reinjeta o script pela versão).

**Hover no editor** (`renderer/force-hover.ts`): no canvas (`mode: "edit"`), todo CSS passa por `canvasCss`
(`preview-css.ts`), que além das `@media` da moldura copia cada regra com `:hover` trocando por `.sb-hv` (fora as de
`:not(:hover)`; at-rules ficam iguais). O `SiteEditor` (`forceHover`, chamado em `paintSelectionBox`) põe `.sb-hv` nos
ancestrais do item selecionado até o canvas — o próprio item não, para o painel editar o estilo normal dele. Assim o
botão que só aparece no hover do cartão, o resumo do `reveal` e os submenus continuam à mostra quando o ponteiro sai do
canvas. CSS próprio de bloco em `<style>` precisa usar `canvasCss(css, ctx)` para entrar nisso.

**Item de lista no painel** (`narrowItems` em `editor/Inspector.tsx`): quando o texto clicado casa com vários itens da
mesma lista (o "Assinar" de todos os cartões), fica o item que mais cobre o texto clicado e, se empatar, o texto dos
contêineres em volta (`FocusHint.context`, do mais próximo ao bloco). Só conta o texto que distingue os itens; uma
caixa com a lista inteira cobre todos e continua mostrando todos.

**Carrosséis no editor** (`sbFx(raiz, { edit: true })`, chamado pelo `SiteEditor` via `startEditFx(canvas)` num
`useLayoutEffect` que desliga e religa a cada mudança de site, página, aparelho ou `frameKey`): o canvas ganha `.sb-js`
(o visual do site com JS: setas e bolinhas do `SiCar`, faixa sem barra de rolagem) e `.sb-ed`. Roda só o que deixa
ver as outras telas — setas/bolinhas/miniaturas de `[data-sb-slider]`, `[data-si-car]`, Zyrion, `[data-mr-media]`,
galeria `[data-vv-gal]`, as setas de `.sb-shorts`/`.sb-cslider` (no site ficam no `nav-runtime.ts`; a lógica é a mesma
`SCROLL_NAV_JS`, `renderer/scroll-nav.ts`), abas `[data-cv-tabs]`/`[data-sv-tabs]`, "carregar mais" do Seguidores,
páginas `[data-mr-pages]` e o seletor de unidade do Frescor. Fica de fora: autoplay (`reduce`), entrada/parallax/mouse
(`fxCss(..., edit)` também não gera o CSS de entrada), anúncios, contador, arrastar, clones do laço (no editor a volta
vai direto ao primeiro; clone no DOM do React apareceria em Camadas), o que troca texto (datas, ano, contagem
regressiva) e o que navega. O slide fica em `data-sb-at` no próprio carrossel, então religar volta onde estava, e o
desligamento no modo `edit` não desfaz o que está na tela (sem piscar). Cada carrossel ligado ganha `data-sb-nav`,
`__sbNav(passo)` e `__sbAt()`: com o mouse em cima, o editor mostra `‹ 2/5 ›` (`.sbe-carnav`) no canto — o único jeito
de passar os que não têm setas (destaque do Zyrion, `SiCar` com `arrows="none"`). `transitionend` e `scroll` dentro
do canvas redesenham a moldura da seleção. CSS que não vale no editor usa `.sb-js:not(.sb-ed)` (telas do funil do Raiz,
que no editor ficam todas à mostra; botão atrasado; animações sem fim do Semente Viva e do Frescor).

**Uma seção por bloco**: cada faixa visual da página é um bloco (no editor, clicar numa não pode selecionar a de baixo junto).
Bloco antigo que juntava duas seções empilhadas é separado em `editor/split-sections.ts` (`SPLITS`: tipo e props de cada
parte e o filho da raiz que inicia a segunda, para renumerar `elStyles`/`fx`/`groups`). O `SiteEditor` aplica
`splitStackedBlocks` uma vez ao abrir, no mesmo `edit` do `withAdBlocks`; o renderer continua desenhando o formato antigo,
então o site publicado só muda na próxima publicação. Primeiro caso: `hubSections` (Portal) → `hubRolou` + `hubSections`
com `rolou: "no"`.

**Página inicial**: a home é a página com `slug` vazio (não um id fixo; `page-home` é só o id dos templates).
`setHomePage` (`editor/site-ops.ts`) troca a home: a escolhida fica com `slug ""` e publicada, a de antes ganha
`uniqueSlug` pelo título e `relinkSite` leva os links do endereço antigo para `/`. Na UI é o botão **Definir como
página inicial** em Páginas → Configurações da página; na IA, `editar_pagina` com `inicial: true`. `updatePage`
nunca muda o slug da home atual.

**Ordem das listas do painel Páginas** (arrastando): `useDragList` (`editor/drag-list.tsx`) reordena qualquer lista de
linhas (`data-drag-row`): com o mouse, a linha inteira (menos campos de texto e o menu ⋯); no toque, pelo puxador
`[data-drag-grip]` (`touch-action: none`). As outras abrem espaço (`rowShift`), o destino sai do centro da linha
(`dropIndex`) e o clique que termina o arrasto é engolido. Categorias: `moveItem` em `site.categories`. Páginas: a lista
mistura páginas e `menuOnlyItems`, então a ordem fica em `theme.pagesOrder` (JSON de `p:<id>` / `m:<endereço>`,
`editor/panel-order.ts`); `setPagesOrder` também ordena `site.pages`. Itens sem lugar na ordem guardada vão para o fim.

**Página nova**: `addPage` (`editor/site-ops.ts`, usado pela "Nova página" e pela IA `criar_pagina`) cria a página
**publicada**. Antes nascia rascunho e o `exportSiteToStatic` (que só leva páginas publicadas) deixava o site no ar sem ela
— a pessoa criava a página, publicava e ela "sumia". Rascunho continua na Situação da página, com aviso no painel.

**Duplicar página**: `duplicatePage` (`editor/site-ops.ts`) põe a cópia logo depois da original — blocos com ids novos
(`withNewIds`) mas **com as âncoras** (numa página nova elas não se repetem), título "… (cópia)", `uniqueSlug` a partir de
`<slug>-copia` e rascunho; a home duplicada vira página comum. Botão "Duplicar página" nas configurações da página; na IA,
`duplicar_pagina`.

**Menu do site**: o cabeçalho genérico tem `topBar` (`auto` | `menu` | `own` | `off`) para a faixa de links do topo (estilo
Portal). `auto` usa o menu do site quando o template preenche `topLinks` (só o Portal), então item novo do menu aparece na
faixa, no menu do celular e no rodapé; `own` volta para a lista `topLinks`. O rodapé genérico mostra também os submenus
(`children` e as categorias de um item `dynamic: "categories"`), com a classe `sb-footer-sub`.

**Vídeos em pé no editor**: clicar no `.sb-short-play` (ou Ctrl/Cmd + clique num `.sb-short[data-reel]`) abre o `ReelPopup`
(`editor/ReelPopup.tsx`), com a mesma escolha de player do `nav-runtime` do site.

**Métricas ("Mais lidos" automático)**: `renderer/metrics.ts` lista as métricas (`METRICS`, hoje só `views`) e os
períodos; o ranking chega aos blocos como `SiteMetrics` (`SiteRenderer` prop `metrics` → `ctx.metrics`) e
`rankedPosts` (`blocks/metric-list.tsx`) ordena e completa com os mais recentes. Usam isso o bloco `metricList`
("Lista automática") e a coluna "Mais lidas" do `newsFeed` (`popularMetric`/`popularPeriod`). Cada lista leva
`data-sb-metric`, `data-days`, `data-limit`, `data-cat` e um `<template data-sb-metric-item>` com o molde do item
(`data-m-link`, `data-m-title`, `data-m-n`, `data-m-cat`, `data-m-img`). No Atlas: tabela `builder_post_views` (site,
post, dia → visualizações; migration `frontend/drizzle/0017_builder_post_views.sql`), `lib/site-builder/metrics.ts`
(conta com dedupe por IP/30 min e limite por IP; ranking; índice dos posts publicados em memória por 5 min) e a rota
pública `app/api/site-builder/metrics` (CORS aberto: `POST` conta, `GET` devolve o ranking com cache). Na publicação,
`exportSiteToStatic(site, { metrics, live })` gera o HTML já ordenado e põe o `metricsScript` nas páginas de post (conta a
visita, uma por sessão, sem cookie) e nas que têm lista (refaz a ordem ao vivo). `live` vem de `PUBLIC_URL`; sem ele o site
sai só com o ranking do momento. **Métrica nova** ("mais comentados"…): acrescente em `METRICS`, faça a consulta em `topIds`
(Atlas) e ela aparece nos blocos. Ao mudar a lista no HTML, `li:last-child` deixa de pegar o último item por causa do
`<template>`: use `:last-of-type`.

**Anúncios dentro do texto do post**: o bloco `postContent` põe o 300×250 ao lado do 1º parágrafo e faixas no meio
do texto (`inTextAdSlots`: no máximo `count`, a cada `every` parágrafos, nunca depois do último parágrafo do post —
texto curto recebe menos; não logo depois de um título `## ` nem no meio de uma lista). Os parágrafos contam também
dentro de um bloco de texto: post com o texto todo num bloco só recebe os anúncios entre os parágrafos dele. Nesse
caso o `postContent` passa `inTextAds` (depois de qual parágrafo) e `inTextLabel` ao bloco `text` só na hora de
desenhar (não se grava); o texto continua um bloco só, e a edição no canvas grava o texto inteiro.
A regra vem de `postAdsRule`: `post.ads` (regra própria) → `theme.postAds` (JSON, todos os posts) → props do bloco
(padrão do template). Configura-se no modal de Anúncios, aba "Dentro dos posts" (`editor/PostAdsPanel.tsx`), com
prévia de um post. As mídias são próprias, separadas das das páginas: chaves `postSide` e `postInline` no
`theme.adsConfig` (`POST_AD_KEYS`, `postAdMedia`, `withAdConfig`); sem mídia, o espaço não aparece no site.

**Telas da prévia** (`(site-preview)/criador-de-sites/components/PreviewStage.tsx`): botões Computador, Tablet e Celular na barra.
No tablet e no celular o site abre num iframe da largura do aparelho (`?tela=celular&largura=412`; o editor de templates já manda a
tela do canvas), então as `@media` valem como na tela de verdade. Dentro do iframe a página vem sem a barra (`isEmbedded`: `?embed=1`
ou `Sec-Fetch-Dest: iframe`, para os links do site continuarem lá dentro). O modo celular do DevTools do Chrome **não serve para
conferir vídeo**: ele desenha o player de outro site (Vimeo, YouTube) encolhido, na proporção tela real ÷ tela emulada; no celular
de verdade e no site publicado o player aparece certo.

**Prévias em tela cheia**: `/criador-de-sites/preview/[templateId]` e `/criador-de-sites/aprovacoes/[requestId]/previa` ficam no
grupo `app/(site-preview)/` (fora do `(auth)`, sem menu e barra do painel; o layout só exige login) e os links abrem em nova aba.
O `N8nChatWrapper` esconde o chat nessas rotas.

## Links do menu e do rodapé

O menu do site (`site.menu`) alimenta o cabeçalho e o rodapé. Clicar num link do menu abre "Menu do site" com **aquele** item em
primeiro lugar (`menuActive` no `Inspector`: casa pelo nome, o endereço desempata nomes repetidos) e os outros recolhidos.
O bloco `footer` (`blocks/definitions.tsx`) tem listas próprias: `menuLinks` (coluna do menu; vazia = usa `site.menu`),
`legalLinks` (links de baixo; vazia = páginas `termos-de-uso` e `politica-de-privacidade`), `extraLinks` e `socials`. O botão
**Personalizar os links do rodapé** copia `site.menu` para `menuLinks`; a partir daí clicar num link do rodapé abre o item da
lista (nome + endereço), pelo `matchItem` de sempre. Links externos de `menuLinks`/`legalLinks` abrem em nova aba.
Sem `menuLinks`/`legalLinks` o HTML do rodapé é o mesmo de antes.

A aba Páginas → **Menu** mostra as listas que o site usa de verdade (`editor/menu-places.ts`, `menuPlaces`): só `site.menu`
quando cabeçalho e rodapé seguem o menu; com `topBar: "own"` no cabeçalho ou `menuLinks` no rodapé, um grupo por lugar
(editando `topLinks`/`menuLinks` do bloco) com "Usar o menu do site aqui". Só olha os blocos genéricos `header` e `footer`.

**Submenu**: `MenuItem.children` (um nível; `dynamic: "categories"` = as categorias). No painel, `LinkListEditor` com
`subs={MENU_SUBS}` mostra `SubLinkList` em cada item: "+ Subitem", "→ Subitem de “anterior”" (o item entra no fim dos
`children` do item de cima; só sem subitens próprios) e, em cada subitem, ↑ ↓, "← Item principal" (volta logo depois do pai)
e Remover. Nos cabeçalhos dos templates que leem `site.menu` (Raiz, Seguidores, Zyrion, Semente Viva, Holofote, Vereda Viva,
Frescor; Comunidade Viva só na gaveta) o item com subitens vira `.sb-dd` com `DropCaret` + `DropMenu` (`blocks/helpers.tsx`,
subitens por `menuSubs`); o CSS base é `DD_CSS` (`renderer/dropdown.ts`, dentro do `siteCss`: abre no `:hover`/`:focus-within`)
e cada variante chama `ddStacked(escopo)` na regra do menu do celular/gaveta (lista aberta, sem caixa). Sem subitens o HTML do
menu é o de antes. O genérico (`.sb-nav-sub`) e o Diário (`.dd-sub`) já tinham os seus. Teste: `blocks/submenu.test.ts`.

**Arrastar no editor do menu** (17/12/2026, como no menu do WordPress): cada caixa de item e de subitem tem o puxador
`.sbe-menu-grip` (canto de cima, à direita; no toque também, `touch-action: none`). `useMenuDrag` (`ContentPanel.tsx`) acha a
caixa sob o ponteiro (`data-menu-list`/`data-menu-i`/`data-menu-k`) e a faixa com `dropZone` (`editor/menu-drag.ts`): em
cima de um item, antes; embaixo, depois; no meio de um item que aceita subitens (`data-menu-nest`), **dentro** — vira o
último subitem dele. Num subitem, metade de cima/de baixo. Ao soltar, `applyMenuDrop` monta o menu novo: subitem solto entre
os itens principais volta a ser item principal (`subs.from`), de um submenu para outro também; um nível só (item com
subitens não entra num submenu) e o automático "Categorias" não entra nem recebe — nesses casos não muda nada. Mostra:
caixa arrastada apagada, linha roxa antes/depois ou contorno tracejado "vira subitem", e a etiqueta que segue o ponteiro
("Economia → subitem de “Política”"). Perto da borda do painel ele rola sozinho; Esc cancela; vira uma edição só no
histórico (Ctrl+Z desfaz). Listas de links sem submenu (as próprias dos blocos) usam o mesmo puxador só para a ordem. Os
botões ↑ ↓, "→ Subitem de…" e "← Item principal" continuam (teclado). Teste: `editor/menu-drag.test.ts`.

**Botão "Link" da barra em qualquer item**: o `SiteEditor` procura, nesta ordem, (1) o campo de link que o `matchItem`
acha; (2) pela posição, um `<a>` no meio de outros `<a>` (ícones sociais) ↔ a única lista do bloco com campo `url` e o mesmo
número de itens; (3) o link próprio do item, `Block.links` (caminho `nth-child` → endereço, `setElementLink`). O renderer põe
`data-sb-links` no bloco e a exportação inclui o `LINKS_RUNTIME` (`renderer/links-runtime.ts`) só nas páginas que têm: num
`<a>` troca o `href`, nos outros o item vira clicável. `safeLink`/`cleanLinks` (`model/links.ts`) recusam `javascript:`/`data:`.

## Modo claro e escuro

"Página inteira" → **Modo claro e escuro** (`model/color-mode.ts`). O template é desenhado no modo dele (o *base*, medido no canvas por `measureColorBase` e guardado em `theme.colorBase`); o outro (*alt*) é uma camada de CSS ligada por `data-sb-mode="alt"` num ancestral de `.sb` — o `<html>` no site publicado, a moldura na janela de edição. Tudo fica no tema (sem coluna nova): `colorMode` (`""` só o base, `"alt"` só o outro, `"both"` os dois com botão), `colorBase`, `altColors` (JSON hex→hex: troca de uma cor do site no outro modo) e `altEls` (JSON `idDoBloco|caminho` → `{color, bg, border, flat}`).

- **Camada (`altCss`)**: percorre o CSS (inclusive `@media`/`@supports`/`@container`; `@keyframes`/`@font-face` ficam de fora) e, de cada regra, copia só as declarações que pintam (`PAINT`: cor, fundo, bordas, contorno, `fill`/`stroke`… — sombra não), com seletor `[data-sb-mode=alt] <seletor>:not([data-sb-keep],[data-sb-keep] *)` (antes do pseudo-elemento). Declaração sem cor para trocar vai igual: com um atributo a mais em todas, a ordem e o peso das regras se mantêm e a cópia de uma regra mais fraca não passa por cima de uma mais forte. Variáveis só quando guardam cor ou degradê (não sombra, fonte, medida); a área com foto volta às variáveis do template (`[alt] S [data-sb-keep]{--x:original}`).
- **Cor (`flipRgb`)**: inverte a luz mantendo o tom, menos quanto mais viva a cor (o destaque fica reconhecível), e **empurra para o modo de destino**: indo para o escuro, o que já era escuro fica (faixa escura com letra branca continua igual) e o claro escurece; cor de letra (`color`, `-webkit-text-fill-color`, variável com nome de letra — `varRole`) ganha contraste mínimo, e letra que já era clara fica. Variável sem pista no nome só inverte. Troca do cliente (`altColors`) vence.
- **Onde entra**: `canvasCss` (com `ctx.alt`, de `altOptionsOf`) soma a camada a todo CSS do renderer e dos blocos; `siteBaseCss` leva a do arquivo compartilhado; o estilo inline do bloco ganha regra com `!important` (`inlineAltCss`); `colorModeCss` traz as variáveis inline da raiz, `altEls`, `color-scheme` e o botão. Miniaturas não levam.
- **Áreas com foto** (`markKeepZones` / `KEEP_JS` no script do site): caixa com fundo `url()` (ou no `::before`/`::after`) de pelo menos 120×60, ou com `<img>`/`<video>` absoluto cobrindo 80% dela, ganha `data-sb-keep` e fica com as cores do template; a cor de letra herdada no modo base é guardada em `--sb-keep-c` (lida desligando o atributo por um instante).
- **Site publicado**: `colorModeHead` no `<head>` põe o modo antes de pintar (em "both": `localStorage["sb-color"]` ou `prefers-color-scheme`); `colorModeRuntime` no fim do corpo marca as áreas com foto, liga o botão `[data-sb-color-toggle]` (lembra a escolha) e segue a mudança do sistema enquanto o visitante não escolheu. O fundo do `body` também ganha a cor do outro modo.
- **Edição (`editor/ColorModeEditor.tsx`)**: janela própria com a prévia já no outro modo (`.sbe-cm-frame`, não `.sbe-frame`, para os ouvintes do canvas não reagirem) e aviso de que só vale naquele modo. "Cores do site" = as cores do CSS do template (`paintColors`, sem as da camada) cujo resultado aparece na prévia, pesadas por área de fundo, letras e bordas; trocar uma grava em `altColors` para todas as originais que dão nela. Clicar num item grava `altEls` (Letras vale para o que tem dentro; Fundo sobre degradê tira o degradê com `flat`). "Comparar" tira o atributo. Textos, imagens e layout só no editor normal, que mostra sempre o modo base.
- **Limites**: cores inline de dentro dos blocos (gráficos, ícones de rede social) não trocam; contraste entre letra e fundo não é medido (ex.: letra escura sobre botão amarelo vira clara) — o cliente ajusta pelo item; logo escuro em PNG transparente continua escuro.

## Cores do item no painel

Várias seções do `Inspector` podem ficar abertas (`editor/section-state.ts`: `setSection`, `usePickedSections`, e
`resetSections` quando a seleção muda). **Todas começam recolhidas**, nas três abas e nos quadros lilás do topo (`Section` com
`pinned`); o estado guarda só o que a pessoa mudou. Dentro de "Conteúdo do item" e de "Conteúdo", cada campo é uma linha
recolhida com o resumo do valor (`editor/fold.tsx`: `Fold`, `FieldFold` e `fieldPreview`; liga/desliga e botão de modal ficam
soltos). Selecionar um item não tira o foco do canvas (Delete, setas e Ctrl+C valem para ele); abrir a linha de um campo de
texto é que leva o cursor para ele (`focus`; no toque não, para não abrir o teclado). Campo novo solto numa dessas seções:
embrulhe em `FieldFold`/`Fold`. Número ou medida na aba Estilo usa `PropField` (`editor/prop-field.tsx`: nome ou ícone dentro do
campo, régua embaixo, × para voltar ao automático), em grade `.sbe-props`. "Alinhar" usa os `ALIGNS` da `QuickBar`
(`onAlign`, espaço do item).

O painel esquerdo é a coluna de ícones (`.sbe-rail`, `RAIL_W` = 72 px, some no celular) + `.sbe-leftmain`. No layout com
painéis ao lado (`railShown`) só o `.sbe-leftmain` recolhe (`.sbe-left.with-rail.collapsed` = 72 px, com animação da
largura); ele começa recolhido em toda abertura e `pickLeftTab` abre a aba ou, na aba já aberta, recolhe (como no Canva).
A largura guardada em `sbe:panels` é só a do `.sbe-leftmain`. No `ElementsPanel`, as abas são Prontos e Meus elementos (a lixeira do master fica
no fim desta) e cada categoria é um `Category` que abre e fecha (`OPEN_AT_FIRST` nos prontos; buscando, todas abertas).

Seção **Cores** para qualquer bloco/item selecionado: mostra de cara o fundo e a cor do texto
que o canvas está **realmente** mostrando, inclusive a cor vinda do CSS do template (antes o painel só mostrava o que o usuário
definira à mão). `SiteEditor` lê do DOM com `readLiveColors` (`editor/live-colors.ts`, passa por `getLiveColors`): o fundo é o do
elemento; se for transparente, o do filho que o cobre (até 4 níveis) ou o do elemento de fora; `parseCssColor` entende o
`rgb()`, `rgba()` e `color(srgb …)` (como o navegador devolve `color-mix`). Escolher uma cor grava no estilo do item (mesmas
chaves `background`/`color` de "Caixa" e "Tipografia"); **Voltar ao padrão** limpa e volta a valer a do modelo.

**Painel do item no jeito do Elementor** (`editor/Inspector.tsx` + controles em `editor/inspector-controls.tsx`):

- **Conteúdo** termina no Link (só quando nenhum campo do item já é o link), em **Ícone** (⊘ sem ícone / enviar imagem /
  biblioteca), em Posição do ícone (Antes/Depois) e Espaçamento, e no "ID do botão" quando o item é um botão (`isButton`:
  tem "botão" no nome, ou é um link com fundo próprio ou de dentro, ou com imagem de fundo).
- **Estilo**: uma seção com o nome do item (Posição, Tipografia ✎ e Sombra do texto ✎ em `PopButton`, abas Normal/Ao
  passar o mouse em `StateTabs`, Sombra da caixa ✎, Tipo de borda, Raio, Preenchimento, Opacidade e desfoque ✎).
- **Avançado**: Layout (Margem, tamanho, posição, camada, ID do item ou âncora do bloco), Efeitos de movimento,
  Transformar (`scale`/`rotate`), Máscara (`clipPath`) e Responsivo (`hideOn`). **Hexágono vazado** (`HEX_RING`, `model/style.ts`) é um
  polígono `evenodd`; o `maskCss` dá à foto a proporção do hexágono regular (some com a máscara; proporção ou altura das
  alças valem mais) e, na máscara do bloco Imagem, recorta a foto. Também em Elementos → Imagens (`IMAGE_PRESETS`, entra
  solto pelo `placeShaped`) e na Moldura de imagem (`hexring`).
- Cor: `ColorField` (tema, bloco, item e campo `color`), sempre **uma linha**: nome, ↺, "+" colorido e **um** quadradinho com a cor atual — `ColorPickerButton variant="both"`, os dois abrem o mesmo seletor. Sem paleta solta no painel; as cores do site ficam embaixo do seletor, só quando há `resolve` (cor do tema e campo de bloco não recebem `var(--sb-…)`). Margem e preenchimento
  usam `SidesField` (4 lados, unidade, cadeado).
- A biblioteca de ícones fica em `model/icon-set.ts`, gerada de Lucide + Simple Icons (marcas com o prefixo `marca-`). O
  estilo guarda `icon: "i:<nome>"` ou a URL da imagem, e `iconCss` desenha o ícone num `::before`/`::after`: máscara na
  `currentColor`, ou `background` para imagem enviada.
- As coleções do Font Awesome Free 6 (`editor/icon-packs/`, geradas de `react-icons/fa6`, CC BY 4.0, 2.048 desenhos, perto de
  1,5 MB) só são baixadas quando a biblioteca abre (`loadIconPacks`). O item guarda o traço inteiro
  (`icon: "fa:<largura>|<traço>"`, `isIconPath`), então o site publicado não depende delas; `isStyleEntry` deixa só esse
  valor passar do limite de 600 caracteres.
- **Trocar o ícone do template** (`editor/icon-el.ts`): `iconPos: "in"` faz o `iconCss` desenhar no próprio item (SVG, `<img>`
  pequena ou caixinha pintada por `mask`/`background`) e esconder o desenho antigo, sem mudar o tamanho. `iconLook` lê a
  cor (quando o SVG tem `fill` próprio) e o giro do ícone, que são gravados junto na primeira troca. `iconToSwap` acha o
  ícone de dentro do link ou botão selecionado. `iconNear` dá 10 px de folga ao clique (`pointed`, em `SiteEditor`, usado no
  clique, no arrasto e no passar do mouse); em cima das letras continua sendo o texto. Um SVG nunca conta como caixa
  invisível (`clearGroup`): a parte vazada do desenho também seleciona o ícone.
- `hideCss` esconde o item no site publicado (`.sb:not(.sb-edit)`) e só o deixa apagado no editor, onde a raiz ganha a
  classe `sb-edit`.
- **Listas com "Ver mais"** (`editor/show-more.ts`): o canvas recolhe os mesmos cartões que o site (`data-sg-hide` ou
  `hidden`), então o bloco **não** deve abrir a lista por estar em `mode === "edit"`. Selecionar o botão, ou um cartão
  recolhido pelas Camadas, abre a lista (`showMore`, `revealFor`; só no DOM do canvas). Lista nova desse tipo entra em `LISTS`.
- `elId`, `hideOn`, `icon` e `iconPos` são `GLOBAL_STYLE_KEYS` (`editor/tree.ts`): vão para o estilo geral mesmo com
  "Só neste aparelho".
- IDs de item chegam ao HTML por `data-sb-ids` no bloco (`elementIds` em `renderer/ids-runtime.ts`). A exportação
  inclui o `IDS_RUNTIME`, que aplica os IDs e rola até o `#hash`.
- Ficaram de fora as opções pagas/de fora do Elementor (estrela), Atributos e CSS personalizado.

**Setinhas da seleção** (`.sbe-movebar`, fora do canvas para o clique não virar arrasto): `moveScope` decide o que andam —
o bloco (`stepBlock`) ou um elemento **grande** (pelo menos 80% da largura do bloco) com os irmãos (sobe até um nível com
irmãos, como o arrasto). Item menor ou com vizinho lado a lado (colunas, grade) fica sem setas: trocar o CSS `order` ali
embaralhava a montagem do bloco (ex.: o "Mostrar mais" do feed trocando de lugar com a coluna lateral). No item,
`stepOrder` (`editor/move-step.ts`, pula ocultos) dá a ordem nova e `setElementOrders` grava o `order`, virando o pai uma
coluna flex quando ele não é flex/grid. Alt+setas fazem o mesmo. `paintMoveBar` roda no `paintSelection`.
As setas sempre andam pela página: item na ponta do bloco (sem vizinho para trocar) leva o **bloco inteiro** para a
seção vizinha. `stepBlock` (`editor/tree.ts`) passa o bloco para depois do próximo vizinho que **aparece** (`blockShown`:
sem `hidden`, sem `place` e com caixa no canvas — trocar com um oculto ou vazio não mudava nada na tela) e, na ponta de
um contêiner, sai dele (antes/depois do contêiner). Só no começo/fim da raiz (página, layout) avisa. O Subir/Descer do
painel usa o mesmo caminho. "Aparece" é `hasSize` (largura e altura > 1px), também para os irmãos do item: uma caixa
vazia de altura zero ao lado da grade do `categoryGrid` (`.sb-align-center`) virava vizinha e a seta trocava com ela
sem mudar nada. Irmão do item só conta se está no fluxo (`inFlow`: sem `position: absolute/fixed` — as bolinhas de
um carrossel ou um enfeite por cima não mudam de lugar com o `order`) e com conteúdo (`neighbor`: texto, mídia, ícone,
campo ou imagem de fundo — bolinhas de slider e espaçadores vazios não contam). "Lado a lado" (sem setas) exige que o
irmão esteja na mesma altura **e** ao lado; um título com margem negativa encostando na grade não conta. Quando o pai é comum e vira coluna flex,
`keepInColumn` mede os filhos já em coluna e grava junto da ordem o que mantém cada um como era: `width: 100%` (ou
`calc(100% - padding)`) para o que encolheu (largura automática com `margin: auto` — o mapa ficava estreito) e
`alignSelf` (na lista de `BLOCK_STYLE_KEYS`) para o que esticou (botão em linha). Escrita no canvas aberta (`inlineEdit`) esconde as setas; trocar a seleção para outro bloco sem tirar o
foco do texto (Camadas, teclado) termina a escrita, e o fim dela redesenha a seleção. Teste no navegador:
`[data-layer-id]` nas linhas das Camadas seleciona um bloco.

**Clique no vazio tira a seleção**, também fora do canvas (barras laterais, barra do Atlas): ouvinte de `pointerdown` no
`document` no `SiteEditor`, com a regra em `editor/empty-click.ts` (`isEmptyClick`): nunca em controles, textos, mídia, áreas
que agem sobre a seleção (barra flutuante, setas, seletor de cor, modais, menus), alças de redimensionar nem na barra de
rolagem; dentro do canvas quem decide é o próprio editor.

**Caixa que só embrulha outra** (`outerBox` no `SiteEditor`): no clique, hover e arrasto, uma caixa sem texto próprio com um
filho só é a mesma coisa que a de fora (ex.: `sb-subbar` > `sb-container` > link do Portal) — fica a de fora, até o limite
do bloco. Conteúdo (`CONTENT_TAGS`: texto, link, mídia, campo) nunca junta. `pressOnBackground` usa
`pickElement(…, false)`, para a seleção por área continuar começando no fundo exato. `throughEmpty` faz o
caminho inverso para caixas "fantasma": uma caixa ou link sem texto, com um filho só desenhado fora dela (menos da metade
sobre a caixa — ex.: o link do logo do Portal à esquerda com a imagem no centro), passa o clique para o filho; ícone
dentro de botão continua o botão.

**Card em dois cliques** (`pickElement` no `SiteEditor`): `<a>`/`<button>` é um item só no 1º clique (o card de notícia
é um `<a>` em volta da imagem e do texto); com ele, ou algo de dentro dele, selecionado (`selectedItemEl`), o clique, o
hover e o arrasto pegam o elemento sob o ponteiro. Seleção por área e `pressOnBackground` continuam vendo o card.

**Forma, ícone e item girado no arrasto** (`SiteEditor` + `editor/free-move.ts`):

- `paintedShape`: contêiner com fundo ou borda próprios (`paintsOwnBox`, que lê o estilo calculado; `isClearColor` entende
  `rgba(…, 0)` e `/ 0`) e menor que 80% do bloco é uma forma — `pressOnBackground` não começa a seleção por área nele, e
  arrastar move (o card roxo do `pgSplit`). O fundo do bloco e as caixas transparentes continuam sendo espaço vazio.
- `svgRoot`: traço ou grupo de dentro de um SVG vira o `<svg>` de fora (o "ícone" das Camadas) no clique, no hover e no
  arrasto. A área de pegar é o desenho inteiro, não a linha fina.
- `measureTranslateBasis` / `translateBasis`: o `translate` vale no espaço do pai. Ao começar o arrasto (o de grupo mede
  no 1º item), empurra o item 100 px em x e em y, mede o centro e usa a conversão inversa — dentro de um pai girado (a
  seta do `pgSplit`, com `rotate(320deg)`) ou escalado o item segue o ponteiro 1:1. Medida degenerada cai em `÷ zoom`.
- Itens que andam juntos (`startGroupMove`, `shiftMembers`: arrasto, setas e alinhar) usam **cada um a sua conversão**
  (`measureSiteShift`), nunca a do primeiro: um texto que cresceu pela quina tem `zoom` próprio, e o mesmo `translate`
  anda outra distância nele. O deslocamento sai em centésimos (`fineTranslate`) para não abrir diferença a cada passo.
  Palavra em linha que vira `inline-block` ao mover pode quebrar a linha em outro ponto: `toInlineBlock` mede o pulo.
- `inSelectedFrame`: com um item selecionado, apertar dentro da moldura dele num contêiner que está atrás (o canto da
  moldura de um item girado) arrasta o selecionado, e o clique ali não troca a seleção nem acende o hover. Item por
  cima continua sendo pego sozinho.

**Cor e fonte valem para o bloco inteiro** (`inheritedCss` em `model/style.ts`): a cor do texto e a fonte de um bloco ou
item vão para todos os filhos (`… :where(*)`), e o fundo do bloco também para as caixas de cima do conteúdo
(`>:where(:not(style,script,.sb-free))`, `background-color` para cor lisa). O `:where` deixa a regra com o peso de um
atributo: um item com cor própria (seletor por caminho em `elementStylesCss`) continua com a dele. Bloco dentro de
contêiner com cor própria perde para a do contêiner (mesmo peso, e o `<style>` do pai vem depois) — como já acontecia
com a fonte.

## Acesso

Por enquanto o recurso é **só do admin**: item `adminOnly` na sidebar (`navigation.ts`), `layout.tsx` e páginas
com 404 para não-admin, e toda server action recusa quem não é admin. A regra fica em `lib/site-builder/access.ts`
(usuário real, ignorando impersonação). Para liberar a todos, mude essa regra e o `adminOnly` do item de menu.

## Fluxo e UI

**Largura do computador no canvas**: o aparelho "Computador" do editor tem a largura da janela do navegador (`screenW`, mínimo 1280, máximo 2560, acompanha o redimensionar), e não 1280 fixo — a prévia e o site abertos na mesma tela usam essa largura, e com 1280 fixo um título com largura em % ou um item arrastado (`translate` em px) ficava diferente na prévia numa tela de 1920. Tablet (820) e celular (390) continuam fixos. A janela de cores do outro modo usa a mesma largura.

UI portada do protótipo "UI editor de sites" (neutros quentes, lima `#d6f34a` nas ações, roxo na seleção).
Telas em `frontend/src/app/(auth)/criador-de-sites/`:

1. `/criador-de-sites` — **Meus sites**: cartões com miniatura estática (`StaticThumb`), status vindo de `builder_publications`. Filtro **Todos · No ar · Não publicados** (com contagem) em `components/SiteFilter.tsx`, guardado na URL (`?status=no-ar|nao-publicado`); "Não publicados" reúne rascunho, falha e suspenso.
2. `/criador-de-sites/novo` — **Templates**: busca, filtros por `tags` do template, destaque + grade (miniaturas `StaticThumb`, paradas).

   **Miniaturas (`components/StaticThumb.tsx`)**: estáticas. Cada cartão mostra o topo do site reduzido à largura do
   cartão (`FitSite`), **sem rolagem, sem efeitos e sem montagem por visibilidade**: tudo vem no HTML da página, como um
   site sem JavaScript (o `SiteRenderer` vai com `skipFxRuntime` e `thumbnail`, então nenhum script liga `sbFx`,
   `sbMargem` ou `sbUniverso`; sem eles o Margem aparece como hero estático e o Universo como lista). A classe
   `sb-thumb-static` (`globals.css`) zera as animações e transições do CSS do site.

   **Desempenho das duas telas** (medido: as 29 miniaturas ao vivo eram ~2,6 MB de HTML, 80% CSS repetido por cartão, e o
   React ainda serializa o mesmo HTML dentro da página): (1) **`/novo` usa imagens WebP pré-geradas** (`frontend/public/template-thumbs/<id>.webp`, ~23 KB
   cada, `loading="lazy"`, cache imutável por `?v=hash` via `headers()` do `next.config.js`) em vez de renderizar os sites;
   `templateThumb(id)` (`lib/site-builder/template-thumbs.ts`) só devolve a imagem enquanto o hash do manifesto
   (`template-thumbs.json`) bater com `thumbnailHash(site)`, senão a galeria volta à miniatura ao vivo (também para template
   editado pelo master). **Mudou um template ou o visual do renderer? Rode `bun scripts/template-thumbs.mjs`** (precisa de Chrome e
   rede; refaz só o que mudou, `--all` refaz tudo) e commite as imagens e o manifesto; `template-thumbs.test.ts` falha se
   esquecer. (2) Em miniatura o `SiteRenderer` emite o CSS base e o da variante em `<style href precedence>`, que o React
   deduplica: o CSS vai uma vez por página, não por cartão (sites publicados e o editor não mudam). (3) Os cartões usam
   `content-visibility: auto` (o navegador não pinta o que está fora da tela, sem tirar nada do DOM). (4) `peekTemplate`
   lê o template sem clonar o site inteiro.

   **Templates editados pelo modo Dev** (16/12/2026; cada template publicado perdia a imagem e voltava a ir inteiro no
   HTML da galeria, ~140 KB por cartão mais a cópia que o React serializa e hidrata: quanto mais templates publicados,
   mais a galeria demorava a abrir e os cliques a responder): a miniatura é `LiveThumb`, um `<iframe loading="lazy"
   sandbox="allow-same-origin">` (sem scripts) para `/api/site-builder/templates/<id>/thumb?v=<thumbnailHash>`, que devolve
   a página da miniatura (`renderThumbnailDocument`, `@repo/site-builder/static`; HTML em cache por versão do site, e
   cache imutável no navegador com o `v` certo). A galeria só leva a tag; o navegador baixa a miniatura quando o cartão
   chega perto da tela. As versões publicadas ficam em cache no processo (`getTemplateOverrides`): cada abertura só lê
   data e tamanho (`updated_at`, `pg_column_size`) e relê o conteúdo do que mudou. Os rascunhos não são mais lidos na
   galeria (`getTemplateDraftInfo` diz quais existem). Abrir um site de cliente ou a prévia lê só a linha daquele template
   (`getTemplateOverride`, `getTemplateDraft`) — antes lia e validava as versões de todos; e abrir o editor do template
   (`readTemplateDraftState`) só traz a versão publicada se o rascunho não servir.

   **"Meus sites" (`/criador-de-sites`)**: os sites são de cada usuário, então ficam ao vivo, mas (1) a consulta da página não
   traz o `content` (só `content->'theme'->>'bg'` para a cor do cartão); (2) cada miniatura é `SiteThumb`, um componente em
   `<Suspense>` que espera `loadThumbSites` (`lib/site-builder/thumb-sites.ts`, uma consulta só, nunca rejeita), então a
   página sai primeiro e as miniaturas entram por streaming; (3) `skipFonts` no `SiteRenderer` tira o `<link>` do Google Fonts
   (stylesheet no corpo bloqueia a renderização) e as fontes enviadas; (4) 3 blocos por cartão (`THUMB_BLOCKS`). Para não baixar o que ninguém vê, as
   telas passam o site por `thumbnailSite()` (`renderer/thumbnail.ts`): só a página inicial, com o cabeçalho e os 4
   primeiros blocos, sem rodapé. Com `thumbnail`, vídeos de fundo (`atlas`, `ads`, `universo`) não têm `src` nem
   autoplay, e iframes ficam sem `src` (`frameProps`). Os links que abrem o editor (cartão, "Editar site", "Editar template",
   "Abrir no editor") são `EditorLink` (`criador-de-sites/components/EditorLink.tsx`): `prefetch={false}` ao aparecer na tela,
   `router.prefetch` quando o mouse passa, o dedo toca ou o teclado foca (traz o `loading.tsx` "Carregando o site…", então o
   clique troca de tela na hora) e spinner no lugar do ícone enquanto a navegação está pendente (`useLinkStatus`). O site
   original do "Restaurar original" (até 1,25 MB nos templates de marketing) não vai junto ao abrir o editor: o `SiteEditor`
   recebe `loadOriginal` e busca no clique (`original-actions.ts`: `loadSiteOriginal`, com as regras de acesso da página, e
   `loadTemplateOriginal` no modo Dev). `startSiteFx`
   (`@repo/site-builder/fx`) continua exportado, mas a galeria não o usa.
   **Editar templates à mão (modo Dev `</>`; dois lados, Clientes e WordPress — ver "Cópias para sites importados do WordPress"):** quem pode é o **admin master** (`contatosimintermediacoes@gmail.com`, desde que
   também seja `isAdmin`; `lib/permissions/master.ts`) e **quem ele liberar**, pessoa por pessoa, pela permissão **"Editar templates
   (modo Dev)"** (área `admin_templates`, Administração → Usuários → Equipe). Ela é `MASTER_ONLY_AREAS`: só o master concede
   (`normalizeGrant(…, { master })`), fica fora de "Todas as áreas" e do perfil Administrador, e **nem outro admin completo a tem**
   (`levelFor`). Quem edita sem ser master não mexe nela de outra pessoa (`updateTeamUserAction` preserva as linhas). Quem a tem
   entra no Criador de Sites (`getBuilderUser` e o menu do layout) para usar a galeria e o editor do template.
   Em `/novo` essas pessoas veem a chave **Modo Dev `</>`** (`TemplateGallery`, escolha lembrada no navegador, começa desligada):
   ligada, aparece o aviso de que são templates de demonstração, **clicar na imagem do cartão abre a edição do template (não cria um site e não vai para "Meus sites"; "Usar este template" some)** e cada cartão ganha **Editar template**, o selo **Editado** e
   **Descartar edições**; desligada, a galeria é a do cliente. O editor do template
   (`/criador-de-sites/templates/[templateId]`, `requireTemplateEditor`) abre o editor normal sem publicação, com a Atlas IA,
   "Restaurar original" = template do código, uma **faixa fixa "MODO DEV"** (prop `banner` do `SiteEditor`; sempre aberta — tem uma linha só, recolher não ganhava espaço) e, **toda vez que a
   página abre**, um **modal de entrada** (`TemplateEditorClient`, estado nunca guardado) que só fecha em "Entendi, entrar no
   modo Dev" ou "Voltar à galeria".

   **Rascunho x versão fixa** (`builder_template_overrides`): o editor **salva sozinho em rascunho** (`draft_content`,
   `saveTemplateDraft`; nunca toca em `content`), que só quem edita templates vê. Os botões da faixa fecham o ciclo:
   **Publicar no template** (`publishTemplateDraft`: copia o rascunho para `content`, a versão fixa, e limpa o rascunho, em
   transação) e **Descartar rascunho** (`discardTemplateDraft`). **Descartar edições** na galeria (`resetTemplateOverride`)
   apaga a versão fixa e o rascunho e volta ao template do código. Só `content` chega ao cliente: galeria, prévia, `createSite`
   ("Usar este template") e o "Restaurar original" do editor de sites passam por `getEffectiveTemplate`/`getTemplateOverrides`
   (`lib/site-builder/templates.ts`); `getTemplateDrafts` (consulta separada, tolerante a falha) é só do modo Dev e alimenta o
   selo **Rascunho** (ao lado de **Publicado**) nos cartões. A **prévia** (`/criador-de-sites/preview/[id]`) mostra o **rascunho** a quem edita templates, com um aviso e o link "Ver a versão que os clientes veem" (`?v=publicada`); o botão "Pré-visualizar rascunho" da faixa do editor abre essa prévia. Clientes só veem a versão publicada. Migration: **`frontend/drizzle/0016_template_drafts.sql`** (cria a
   tabela se faltar e acrescenta as colunas de rascunho; substitui a 0014; a pasta `frontend/drizzle` está no `.gitignore`).
   Sem a 0016, "Usar este template" continua com o template do código e salvar rascunho avisa que não foi possível.
   Sites já criados não mudam (cada um tem a própria cópia). Se a tabela não existir ou a versão guardada for inválida, o
   template do código vale e o erro só vai para o log — a galeria nunca cai. Migration (histórico, substituída pela 0016): `frontend/drizzle/0014_template_overrides.sql`
   (a pasta `frontend/drizzle` está no `.gitignore`: o arquivo não vai no commit, então passe-o a quem aplica).

   **Várias pessoas no mesmo template** (`model/site-merge.ts`): o editor manda o site inteiro, então sem regra quem salvava
   por último apagava o que os outros tinham feito (e na edição seguinte dos outros a alteração dele sumia: "volta para o
   estado de antes"). A versão do rascunho é `draft_updated_at` em ms (`draftRev`; `""` sem rascunho). A página lê o site e a
   versão numa consulta só (`readTemplateDraftState`) e passa `initialRev` ao `SiteEditor`; cada salvamento manda a `rev` em
   que se baseou (`saveTemplateDraft`, em transação com `FOR UPDATE`): outra pessoa salvou depois → nada é gravado e volta
   `conflito: { rev, site }`. O editor junta (`rebase` → `mergeSites(base, meu, deles)`, de 3 vias: objetos chave por chave,
   listas com `id` item por item, o resto vale o deste editor; excluído de um lado e alterado do outro fica) e salva de novo.
   `onPull` (rota `templates/[id]/latest`) busca a versão nova ao abrir (a página pode vir do cache do Voltar), ao voltar para
   a aba e a cada 3 s, e cada pessoa vê o que as outras fazem (blocos, itens, cores) poucos segundos depois de salvo. A busca
   não aplica nada com o mouse apertado (`pressing`, no meio de um arrasto) nem com texto sendo escrito no canvas
   (`inlineEdit`): fica para a próxima. O aviso "Chegaram alterações de outra pessoa" sai no máximo uma vez por minuto.
   Cuidados do editor: um salvamento por vez (`saveRun`); `rev`
   e `savedRef` mudam sempre juntos; o desfazer/refazer recebe as junções que vieram depois do estado (`catchUp`); edição
   feita em cima do site de antes de uma junção (envio de imagem que terminou depois) é reconhecida por `madeBefore` e
   juntada de novo; a cópia do navegador guarda a base (`readDraftBase`) e "Recuperar" junta em vez de sobrescrever. Editor
   aberto antes desta regra (sem `rev`) grava como antes. Sites de clientes não passam `initialRev` (salvam como sempre).

   **Nunca perder o trabalho no modo Dev** (16/12/2026, depois de uma tarde de edições "não salvas"): a página do editor lê o
   rascunho só por `readTemplateDraftState` e **não engole erro** — antes, se a leitura falhasse, o editor abria no template do
   código sem `rev` e o primeiro salvamento automático gravava o original por cima do rascunho; agora cai na página de erro.
   `TemplateEditorClient` passa `forceAutoSave` (automático sempre ligado, sem a chave; o `localStorage` dos sites não vale
   aqui) e `onExit`. A faixa mostra a situação real do último salvamento (hora vinda da `rev`, "Salvando no rascunho…" enquanto
   há pendência — `onUnsavedChange` avisa o pendente com `forceAutoSave` — e **NÃO SALVO** em vermelho com o erro). Publicar e
   descartar vão por rotas de endereço fixo (`POST /api/site-builder/templates/[id]/publish` e `/discard`), como o salvar.
   Sair pelo X com rascunho não publicado abre "Publicar e sair / Sair sem publicar / Continuar editando". Cada salvamento
   deixa no log do servidor `[templates] rascunho salvo: <id> por <e-mail> (<bytes>, rev <ms>)`.

   **Posts de várias pessoas no mesmo site** (`model/posts-merge.ts`, sites de clientes com subcontas): o salvamento manda
   `PostsSync` (`conhecidos` = posts de `savedRef`, `alterados`); o servidor só apaga post que estava em `conhecidos` e não veio,
   e devolve em `mesclar` os posts dos outros. Ao receber `mesclar`, o editor troca `savedRef` **e `siteRef`** na hora (como
   o `rebase`): o próximo salvamento da fila (`saveRun`: o automático seguido do "Salvar post" que publica, ou do Ctrl+S) roda
   antes de o React redesenhar, e com o `siteRef` antigo o post novo de outra pessoa ia como "excluído por este editor" —
   saía do site segundos depois de publicado (evento `mantido` seguido de `excluido` da mesma pessoa em `builder_post_events`,
   oalertacapital.com, 15/12/2026) e voltava num salvamento seguinte como `criado`.
   Segunda trava: o editor manda também `excluidos`, os posts que a **pessoa** excluiu (`deletedRef`, preenchido só por
   `edit`, desfazer e refazer — `trackPosts`/`postIdsDiff` — e não pelas junções com os outros; o que voltou ao estado por
   Descartar/Recuperar sai da lista). Com `excluidos`, `mergePosts` só apaga esses: post conhecido que não veio por outro
   motivo fica no lugar em que estava no banco e volta ao editor em `mesclar` (que o põe de volta na posição de
   `savedRef`). Editor sem `excluidos` (aberto antes do deploy) segue a regra antiga.

   **Salvar e publicar por rotas de endereço fixo**: o editor de sites salva por `POST /api/site-builder/sites/[siteId]/save`
   e publica por `POST /api/site-builder/sites/[siteId]/publish` (`republishSite`, corpo `{ password? }`), via
   `postEditorJson`. Server action muda de id a cada deploy: o editor aberto antes de uma atualização recebia "Failed to
   find Server Action" ao publicar e o post ficava salvo, mas fora do ar ("página não encontrada" no link).

   **Salvamento automático, retentativa e inatividade** (vale para sites e templates): o selo de salvamento da barra de cima
   é o `SaveControl` (`editor/SaveControl.tsx`): abre a chave **Salvar automaticamente** (padrão ligado; desligada fica em
   `localStorage["sbe-autosave"] = "off"`, por navegador). Desligada, o efeito de autosave não roda, aparece o botão
   **Salvar** (Ctrl+S continua), o selo mostra "Não salvo", o `beforeunload` avisa e o não salvo vai para a cópia do navegador
   (`saveDraft` com a base, a mesma do salvamento que falha; o banner de recuperar oferece de volta). Quem embrulha o editor
   recebe `onUnsavedChange` (há alteração esperando o Salvar) e `controlRef` (`EditorControl`: `save()` e `forget()`): a faixa
   do modo Dev salva antes de "Publicar no template" e de "Pré-visualizar rascunho" (a aba da prévia abre no clique e recebe o
   endereço depois de salvar, senão vira pop-up bloqueado), e "Descartar rascunho" chama `forget()` antes de recarregar (sem o
   aviso de sair nem a cópia). Salvamento que falhou com o automático ligado tenta de novo no evento `online`, ao voltar para
   a aba e a cada 20 s. Com o automático ligado, esconder a aba (`visibilitychange`) salva na hora e o **X** do topo
   (`exitTo`) espera a fila de salvamentos (`save()`) antes de sair; se falhar, um `confirm` pergunta (a cópia do navegador
   fica). Com o automático desligado o X navega como antes e o `beforeunload` avisa. A sessão é `strategy: "database"` do Auth.js (30 dias, renovada a cada dia de uso): horas com a aba
   aberta não derrubam o login; se cair, a rota responde 401 e a cópia do navegador guarda tudo.
   **Inatividade** (`editor/IdleDialog.tsx`, `IDLE_MS` = 15 min): mouse, teclado, toque e rolagem marcam `lastActive`; o relógio
   confere a cada 30 s, ao voltar para a aba e no primeiro movimento (o computador que dormiu não roda o relógio). Ao abrir, o
   aviso termina a escrita do texto em andamento, salva o pendente (automático ligado) e chama `pullNow` (até 8 tentativas se a
   busca estiver ocupada); mostra os dois resultados e fecha em "Continuar editando".
   **Cursores ao vivo** (como no Figma; sites e templates): quem edita o mesmo site ou template ao mesmo tempo vê o cursor dos
   outros, com cor sorteada (sem repetir na sala) e nome — admins do Atlas (`isAdmin`, o mesmo nível do master) aparecem como
   **"Anônimo"**; clientes e equipe, com o nome. Dois cursores a menos de 26 px fazem uma palma 👏 (de novo só depois de se
   afastarem). **Só o admin master liga**: card **Cursores ao vivo** em Administração (`/admin`, `LiveCursorsModal`,
   `live-cursors-actions.ts`, checagem `isMasterAdmin(getRealUser())`) com Desligado / Todos / Só alguns (busca de pessoas; no
   "Só alguns" o master participa sempre). A configuração fica na tabela `builder_live_cursors` (uma linha, `id = 'global'`;
   migration `0023_builder_live_cursors.sql`); sem a tabela ou com erro, fica desligado. Transporte: `GET
   /api/site-builder/presence?room=template:<id>|site:<uuid>` é um canal SSE por editor aberto (sessão + acesso à sala:
   `getTemplateEditor` ou `resolveSiteActor`), que manda `hello` (id e chave), `on`/`off`, `join`, `leave` e `move`; a posição vai
   por `POST` com a chave (sem banco, ~14/s no máximo). As salas ficam na memória do processo (`lib/site-builder/presence-hub.ts`,
   um container só); mudar a configuração liga e desliga na hora quem está com o editor aberto, e o canal reconecta a cada 30 min
   para reconferir o acesso. No editor, `presence` (`PresenceConfig`) liga o `LiveCursors` (`editor/LiveCursors.tsx`): o cursor vai
   preso ao bloco embaixo dele (`data-block-id` + fração da largura/altura), então cai no mesmo ponto com telas e zooms
   diferentes; só aparece para quem está na mesma página, acompanha a rolagem e fica escondido fora do canvas.
   **Quem está no editor, Ir até e Seguir:** além do cursor, cada editor manda o que vê (`PresenceView`: o centro da área
   visível do canvas, preso ao bloco como o cursor — `viewAt` —, e o item selecionado `{ b, e, n }`) por `POST { v }`, no
   máximo ~7/s (`VIEW_MS`), ao rolar, mudar a janela, a página, o aparelho, o zoom ou a seleção; com a aba escondida vale o
   último. O hub guarda (`look`, `sanitizeView`) e repassa `{ t: "view" }`; quem entra depois recebe a `view` de cada um no
   `on`/`join`. O `LiveCursors` desenha a moldura do item selecionado de cada pessoa (`.sbe-peer-sel`, só na mesma página
   e aparelho) e avisa a lista (`onPeers` → `PeerInfo`) quando alguém entra, sai ou troca de página ou item. A `PeopleMenu`
   (barra de cima, `editor/PeopleMenu.tsx`) mostra as pessoas: cada bolinha é um botão que liga/desliga o **Seguir** daquela
   pessoa (como no Figma; sem página conhecida, abre a lista), e a setinha (ou o "+N") abre a lista; **Ir até** (`focus`) e **Seguir** (`follow`) usam o mesmo
   alvo: outra página ou aparelho → `onGo` (`goTo` + `setDevice`) uma vez e espera o canvas redesenhar; depois rola o
   canvas para o ponto ficar no centro (Ir até de uma vez, com o cursor dela se estiver na página; Seguir aos poucos a
   cada quadro). **Seguir acompanha o cursor** da pessoa enquanto ele está no site (página e aparelho que ela vê): o
   cursor anda livre até `FOLLOW_ZONE` (15% da tela para cada lado do centro) e, passou disso, a minha tela rola junto
   (`beyond`) — também com zoom, então dá para chegar perto e ir atrás dela. Cursor fora do site (nos painéis): o centro
   da tela dela (`view`). No meio de um zoom meu (`.sbe-zooming`) não mexe. Seguir para com a roda sem Ctrl
   (`wheel`), `pointerdown`, um dedo (`touchstart`) no canvas, Esc, o X da faixa (`FollowBadge`, sticky no topo do
   canvas) ou a pessoa saindo — o zoom (Ctrl + roda, pinça) não para; enquanto segue, a borda do canvas fica na cor dela.
   **O que a outra pessoa está fazendo, ao vivo** (16/12/2026): a `PresenceView` leva também `a` (`PresenceActivity`:
   `{ k: "typing", b, e, t, del? }` enquanto ela escreve num texto do canvas — o `LiveCursors` percebe sozinho pelo
   `focusin`/`input`/`focusout` do texto editável e manda o texto do campo e o cursor, ver abaixo; `del` quando o texto
   encolheu — ou `{ k: "image", b, e }` com o enquadramento aberto ou uma imagem subindo, que o `SiteEditor` passa em
   `activity`) e `r` (a última versão que ela salvou, `savedRev`). Quem vê desenha `.sbe-peer-act`: moldura tracejada no
   item e o balão "Ana está escrevendo… / está apagando… / está trocando a imagem", com o texto aparecendo letra por letra
   (`activityLabel`, fim do texto com cursor piscando), só na mesma página e aparelho. O hub confere tudo em `sanitizeView`
   e deixa passar sem o intervalo mínimo quando `a` ou `r` mudam (a última letra e o "parou de escrever" nunca se
   perdem). **Templates:** `r` novo → `onPeerSaved` → `pullNow` na hora (a mudança chega ~2 s depois de a pessoa sair do
   texto: 1,5 s do salvamento automático + a busca), e a junção (`rebase`) passa os caminhos que mudaram
   (`changed`) para piscar o bloco de cada um (`.sbe-peer-flash`, "Ana alterou", na cor de quem salvou aquela versão;
   2,6 s). **Sites de clientes** não têm a busca (`onPull`): lá aparece o balão do que a pessoa está fazendo, mas o
   conteúdo novo só chega ao reabrir o editor.

   **O texto dela aparece no lugar, com o cursor dela** (como no Google Docs; 16/12/2026): enquanto ela escreve, `a.t`
   leva o texto **inteiro** do campo (`textContent`, até `TYPING_TEXT_MAX`/`ACTIVITY_TEXT_MAX` = 4000; maior não vai, e
   os outros veem só o balão "está escrevendo…") e `a.o` a posição do cursor de texto (também quando ele anda sem digitar,
   pelo `selectionchange`). Quem vê troca, no próprio canvas, o valor dos **nós de texto que já estão lá** (`LiveText`,
   `writeLiveText`): o texto dela no primeiro nó, os outros vazios — **não insere nenhum elemento** na página (os caminhos
   `nth-child` de `elStyles`, da árvore de camadas e da edição não mudam). O cursor é desenhado por cima, na camada das
   molduras (`.sbe-peer-caret`, barra piscando na cor dela com o nome), em `caretRect` (o ponto `o` do texto). Um
   `MutationObserver` no campo percebe quando o React mexe nele (chegou a versão salva, bloco redesenhado): aí sai na
   hora, e na limpeza (`clearLiveText`) só volta ao valor original o nó que o React não atualizou. Parou de escrever: o
   texto dela fica até a versão salva chegar, no máximo 15 s (`LIVE_TEXT_HOLD_MS`; nos sites de clientes, que não buscam,
   volta ao salvo depois disso). Nunca no campo que eu estou editando: clicar nele (`pointerdown`) tira o texto dela antes
   (o editor procura o campo pelo texto da tela, e o que eu salvo não pode levar o texto não salvo dela), e ele não volta
   por 1,5 s. Um campo, uma pessoa: se duas escrevem no mesmo, o segundo fica só com a moldura. Validado no harness com
   três pessoas (duas escrevendo ao mesmo tempo em blocos diferentes; apagar, andar com as setas e escrever no meio).

   **Cópias para sites importados do WordPress:** cada template da lista tem uma cópia com id `wp-<original>` e nome "… (WordPress)"
   (`wordpressTemplates` em `packages/site-builder/src/templates/index.ts`; `listWordpressTemplates`, `isWordpressTemplate`,
   `wordpressSourceId`). Ficam **fora** de `listTemplates` e só aparecem, na aba "Importados do WordPress" de `/novo`, para o
   **admins master dos templates** (`canUseWordpressTemplates` em `lib/site-builder/access.ts` = `isTemplateMaster`, em
   `lib/permissions/master.ts`: o master e os e-mails de `TEMPLATE_MASTER_EMAILS`, lista do Lucas de 16/12/2026 — Fernando
   Manin, Breno (brenohslima2), Aran e nerdsolucoes.ac). Quem está na lista entra no Criador de Sites e no modo Dev com os dois
   lados mesmo sem a permissão "Editar templates" (`mayUseBuilder`, `getTemplateEditor`, menu do layout, `devAvailable` de
   `/novo` e a prévia do rascunho), mas não ganha os outros poderes do master (conceder permissões, créditos de IA, cursores,
   sites de clientes). Quem só tem "Editar templates" fica com os templates dos clientes. A checagem é do servidor: `createSite` e a prévia recusam o id `wp-…` para
   os demais, e a exclusividade (compra e admin) não aceita cópias.
   **Dois lados do modo Dev:** com o modo Dev ligado, a galeria troca as abas por uma chave de dois lados (`DevSideSwitch`,
   lembrada em `localStorage["sb-dev-side"]`): **Templates dos clientes** e **Templates do WordPress** (só aparece para o
   admin master dos templates). Editar uma cópia `wp-…` exige `mayEditTemplate` (`lib/site-builder/wordpress-access.ts`: não é `wp-…` ou `isTemplateMaster`)
   na página do editor, em todas as ações de `template-actions.ts` (`editorFor`), em `sync-media` e na sala dos cursores; quem
   tem "Editar templates" sem estar na lista edita só os dos clientes. A faixa do editor mostra o lado (`.sbe-devside`).
   Começam iguais ao original (a miniatura reaproveita a dele) e passam a ter vida própria: o modo Dev grava em `builder_template_overrides`
   com o id `wp-…`, sem mexer no original. Nenhuma tabela nova.

   **Sites de clientes (admins do master):** quem tem a permissão `admin_templates` vê, em Administração (`/admin`), o card **Sites de clientes**
   (`ClientSitesModal`): pesquisa qualquer cliente por nome ou e-mail e lista os sites dele — **No ar**, **Em edição** (no ar, mas
   editado depois da última publicação), **Não publicado** e **Falhou ao publicar** (`client-actions.ts`, `clientSiteStatus`). Nível
   *visualizar* só lista; nível *editar* também abre o site (`Abrir`) e age **como o dono, menos excluir**: `resolveSiteActor`
   (`lib/site-builder/delegation.ts`) decide quem pode agir sobre o site e é usado por `saveSite`, `publishSite`, `unpublishSite`,
   `republishSite` e pela página do editor; `deleteSite`, a cobrança/checkout de publicação e a página `/publicar` continuam só do
   dono. **Validação das alterações (como um PR):** o master escolhe como cada admin dele é validado — **ao liberar/editar o admin em Administração → Usuários → Equipe e acessos**
   (bloco "Validação das alterações em sites de clientes", que aparece quando "Editar templates" está marcado; `validation` em
   `TeamUserInput`, gravado por `saveValidation` em `team-actions.ts`) e também no modal "Sites de clientes"
   (`builder_admin_validation`; sem linha = **automática**, o padrão): *automática* (vale na hora), *com o cliente* (o dono do site revisa)
   ou *com o Lucas*. Falha fechada: se a tabela não existe, vale a validação do master. Nos modos com revisão, o que o admin salva vira
   uma **proposta** (`builder_change_requests`: `draft` → `pending` → `approved` ou `changes_requested`; uma aberta por site e autor) e
   o site real **não muda**; publicar também fica para depois de aprovada. No editor, a faixa (`ReviewBanner`) mostra o estado e tem
   **Enviar para validação** (mensagem opcional); o revisor recebe aviso no sino e por e-mail (`notifyUser`). O revisor (o dono, ou só o
   master na validação com o Lucas — `canReview`) vê o painel **"N alterações esperando a sua validação"** em "Meus sites"
   (`PendingChanges`) e abre `/criador-de-sites/aprovacoes/[id]`: lista **o que mudou** (`diffSites`, em
   `packages/site-builder/src/model/diff.ts`, agrupado por página/post/cabeçalho/rodapé/tema/menu), botões para a **pré-visualização**
   (`/previa`, com `?v=atual` para ver o site de hoje) e a **conversa** (`builder_change_comments`) com **Aprovar e aplicar no site**,
   **Pedir ajustes** (comentário obrigatório) e **Só comentar**; o admin autor também comenta. Aprovar copia a proposta para o site e
   devolve ao admin as outras propostas abertas do mesmo site (partiram do conteúdo antigo). Migrations: **`0017_site_delegation.sql`**
   (já aplicada) e **`0018_change_review.sql`** (modo por admin, status novos e comentários; remove a regra global da 0017). Ambas
   estão no `.gitignore` (`frontend/drizzle`).
3. `/criador-de-sites/novo/[templateId]` — **Configurar** (nome + endereço) e **progresso**. `createSite` cria o
   registro e `publishSite` publica no endereço escolhido; "Definir depois" só cria. Os passos de progresso são
   cronometrados enquanto a publicação (uma chamada só) roda.
4. `/criador-de-sites/[siteId]` — **Editor**; "Revisar e publicar" salva e chama `republishSite` (mesmo endereço/servidor
   da última publicação). Sem publicação ainda, o modal leva para `/[siteId]/publicar`, que continua existindo.

O editor (`packages/site-builder/src/editor/`) tem camadas (árvore de blocos), aba Páginas (páginas, posts, categorias, menu),
aba IA (Atlas IA, veja abaixo), canvas com desktop/tablet/celular + zoom, desfazer/refazer, autosave (1,5 s) e inspetor à direita
(conteúdo do bloco, tipografia, caixa; sem seleção, o tema). Lista de alterações do modal fica em `localStorage` por site.

- `Block.style` (allowlist em `model/style.ts`, validada no `siteSchema`) e `Block.hidden` valem para **qualquer** bloco e
  são aplicados no contêiner do bloco; o que o bloco desenha por dentro continua definido pelo próprio bloco.
- **Tudo na tela tem de ser editável.** Texto e imagem de um bloco vêm de uma prop com campo em `fields` (o painel acha o campo pelo texto/`src` do item clicado: `matchItem`, que ignora a marcação `**negrito**`/`[link](url)`). O que não vem de prop vem do conteúdo do site e tem outro caminho: (1) **posts e categorias** dos cards, destaques e listas — o painel "Conteúdo do item" resolve o post/categoria pelo link do item ou do contêiner (`editor/site-items.ts`, `resolveSiteItem`) e mostra título, capa, resumo, categoria e data do post (ou o nome da categoria) para editar ali mesmo; (2) **itens do menu** — seção "Menu do site"; (3) **tema** — "Página inteira". (1b) **corpo do post** que o bloco do layout desenha sem camada própria (Diário, Holofote): o painel acha o bloco de texto do post aberto pelo trecho clicado e edita a prop dele (`postBlockHit` em `Inspector.tsx`; `onBlockProp`); um trecho dentro de um título com destaque acha o campo pelo texto do elemento pai (`parentText`), e contadores compostos ("10K+") pelos pedaços (número, prefixo, sufixo). Nos itens que têm campo próprio e também apontam para um post/categoria (botão que leva a uma categoria), os campos do bloco vêm primeiro e os do post/categoria depois. Não escreva texto visível direto no `render`: crie uma prop com padrão (`str("…")`) e o campo correspondente (o HTML dos sites já criados não muda). Texto só de leitor de tela (`aria-label`) e glifos (‹ › ← →) podem ficar no código.
- **Cores do template** (`renderer/variant-tokens.ts`, `VARIANT_TOKENS`): cada variante lista as chaves de `site.theme` que o CSS dela lê (`safe(theme.dark, "#141414")`…), com rótulo, padrão e tipo (`color`, `image`, `text`). "Página inteira" mostra todas em "Cores do modelo" e a IA muda pela ferramenta `editar_tema` (parâmetro `modelo`). Ao criar uma variante nova ou ler uma chave nova do tema, registre-a ali (o teste `variant-tokens.test.ts` confere que o CSS lê cada chave listada). Nome e foto do autor do Zyrion (`zyAuthor`, `zyAvatar`) entram por esse caminho.
- **Imagem do cartão na barra** (`QuickMedia.card`): com uma caixa ou texto selecionado, o `SiteEditor` procura a imagem que o item mostra — primeiro a imagem de fundo do próprio elemento (`url(…)` do atributo `style`, inclusive em variável como `--ct-img`) pelo `mediaTarget`; depois `cardMediaTarget` (`editor/quick-target.ts`): o único item de lista que o clique acha, se ele tiver um só campo `image` (vazio = "Adicionar imagem"), ou o post que os links de dentro do cartão apontam (capa do post). A barra também leva `ideal` (tamanho do lugar da imagem no canvas ÷ zoom; o ⓘ do `ImageField` mostra `idealPx`: o dobro, até 2000 px de largura) e `frame` — o `frame` do estilo da `<img>` ou do elemento com a imagem de fundo (caminho próprio, `pathWithin`). Imagem de fundo grava `"zoom x y w|h"`: o lado que enche o lugar, medido com a proporção da imagem (`imageAspect`) e a do lugar; `frameCss` vira `background-size`/`background-position` em vez de `object-*`. Zoom de `FRAME_ZOOM_MIN` (0,5: a imagem inteira, menor que o lugar) a `FRAME_ZOOM_MAX`. Caixa sem campo que a mostre — ou cuja foto visível não é a do campo (o `background` do estilo do item ou o CSS do template cobre o `url()` do atributo `style`; compara com o `background-image` calculado) — cai no último caso: a barra troca ou põe a foto no `background` do estilo do próprio item (`updateElementStyle`, ou `updateBlockStyle` na raiz do bloco), montado por `backgroundWithImage` a partir do `background-image`/`background-color` calculados: a `url()` que aparece dá lugar à nova (`center / cover no-repeat`), os degradês e a cor ficam; sem foto, a nova vai embaixo do degradê. O `Inspector` recebe a mesma `QuickMedia` (`itemMedia`) e a mostra no topo de "Conteúdo do item" ("Imagem deste item", com `FrameControls`), a não ser que o primeiro item achado pelo clique já seja essa imagem — o texto do clique sozinho acharia os textos do item ou a foto de trás, e a imagem da própria caixa nem aparecia.
- **Item de lista pelo que ele mostra** (`FocusHint.inner`): endereços de imagem, vídeo e link dentro do item clicado; `narrowItems` os usa logo depois do texto dele, antes dos contêineres em volta (cartões só com "Ver mais" de texto).
- **Opacidade e desfoque** (`opacity`, `filter`, `backdropFilter` em `BLOCK_STYLE_KEYS`): `VisibilityControls` (`editor/EffectsControls.tsx`) no botão **Opacidade** da barra flutuante e no topo da seção Efeitos do painel; desfoque e vidro fosco gravam `blur(Npx)`. O `backdropFilter` sai também com `-webkit-backdrop-filter` (regra de elemento e estilo inline do bloco) para o Safari antes do 18.
- **Cor ao passar o mouse** (`hoverBackground`, `hoverColor`, `hoverBorderColor` em `BLOCK_STYLE_KEYS`): vale para o bloco (`style`) e para cada elemento (`elStyles`); não vão para o `style` inline, viram uma regra `:hover` com `!important` (`hoverCss` em `model/style.ts`). Painel: "Caixa".
- **Degradê em qualquer cor** (`editor/gradient.ts` + `paintDecls`/`gradientPaintCss` em `model/style.ts`): o valor
  guardado é o próprio `linear-gradient(…)`/`radial-gradient(…)` (várias paradas, `#rrggbbaa` para transparência) em
  `color`, `background`, `borderColor` e nos três `hover*` — do bloco, de `elStyles` e de `theme.allText`/`page.colors.text`.
  O seletor (`ColorPickerButton gradient`, aba "Gradiente") lê de volta com `parseGradient` (null = valor que ele não
  sabe editar). `background` em degradê é CSS comum. **Texto** em degradê vira camadas de `background-image` com
  `background-clip:text,border-box` (a última camada, transparente, segura a cor de fundo do template) no item e nas
  tags de texto de dentro (`TEXT_TAGS`; `div`/`section` ficam fora para não apagar imagem de fundo); no invólucro do
  bloco só nas tags de dentro. O preenchimento é `var(--sb-tfill, transparent)`: cor lisa escolhida (`solidText`)
  põe `--sb-tfill` e vence um degradê de fora; o escopo do degradê zera com `--sb-tfill:initial` — assim a cor lisa
  nunca mexe no `-webkit-text-fill-color` e o texto em degradê dos próprios templates continua. **Borda** em degradê
  com `background` vira anel (fundo em `padding-box` + degradê em `border-box`, `border-color:transparent`, cantos
  arredondados); sem fundo, `border-image` (cantos retos) — por isso o editor (`borderColorPatch`) copia o fundo que o
  item mostra (`LiveColors`, só `backgroundFrom: "self"`) junto com a borda em degradê. `hoverCss(sel, hover, base)`
  junta hover e base e refaz as camadas no `:hover`. Fora: cores do tema, sombra, ícones SVG e campos de cor do bloco.
- `Block.fx` (`model/fx.ts`) guarda efeitos por item: chave `""` = o bloco, senão o caminho `nth-child` do elemento (mesmo de `elStyles`).
  Entrada ao rolar (`fadeIn*`, `zoomIn`, `rotateIn`, `slideInUp` + atraso; `slideInUp` desliza 100% da altura de baixo **sem fade**, como o Elementor), hover (`pop`, `push`, `grow`, `shrink`, `lift`, `shadow`, `brighten`, `dim`, `rotate`, `hang` — afunda 8px em .3s e balança 4↔8px a cada 1,5s enquanto o mouse está em cima, com `@keyframes sb-fx-hang-sink`/`sb-fx-hang` em `styles.ts`; `reveal` — "Revelar texto", o cartão de post do Elementor: `revealCss` esconde (`max-height:0; opacity:0`) o texto de apoio de dentro — `REVEAL_DETAIL`: `p`, listas, botões, classes `*btn*`/`*sum*`/`*excerpt*`/`*desc*`, nunca título nem mídia — e abre no `:hover`/`:focus-within`, com a mídia em `brightness(.55)`; tudo dentro de `@media (hover:hover)`, então no celular o texto fica sempre à mostra; duração `hoverMs` 50–2000 ms, padrão 300), parallax (−10..10), `mouse` (seguir o mouse, −10..10; negativo vai ao contrário, com suavização), contador, `each` (aplica a cada filho) e `stagger` (com `each`, soma N ms de atraso a cada filho seguinte, até 12 — entrada em sequência).
  O CSS é gerado por `fxCss`; entrada/parallax/mouse/contador dependem do script `renderer/fx-runtime.ts` (inline no HTML publicado, `FxRuntime` na prévia). Parallax e mouse somam no `translate` (`--sb-py`, `--sb-mx`/`--sb-my`). Ao mudar o script, suba `FX_VERSION`: a prévia troca a versão carregada sem recarregar.
  O estado inicial da entrada só vale com `.sb-js`, que o script põe na raiz — no editor (`mode="edit"`) e sem JS o conteúdo aparece parado.
- Ícones do editor são um subconjunto do lucide em `editor/icons.tsx` (gerado; sem dependência nova).
- `SiteRenderer` aceita `narrow` para forçar o layout estreito no preview de celular/tablet (a media query não enxerga o quadro).
- **Ajustes por aparelho** (`Block.byDevice`, `model/device.ts`): `{ desktop|tablet|mobile: { style?, elStyles? } }`, as
  mesmas chaves e caminhos de `style`/`elStyles`, só na faixa do aparelho (`DEVICE_MEDIA`: celular ≤ 767px, tablet
  768–1024px, computador ≥ 1025px, sem sobreposição). O renderer põe `deviceStylesCss` (`blockStyleCss` do invólucro,
  com `height` → `min-height`, + `elementStylesCss` dos itens, dentro de `@media`) depois do estilo geral, então vence
  ali; no editor o `previewCss` troca a `@media` pela `@container` da moldura. Validação (`blockSchema`), reparo
  (`repair.ts`), permissões por função (`mergeByDevice` em `access.ts`, as mesmas regras do estilo) e cópia
  (`withNewIds`, `splitBlock` e recortes com `mapDevicePaths`) levam o campo junto. No editor, o botão **Só neste
  aparelho** (`deviceOnly`) chama `setStyleScope(device)` (`editor/tree.ts`): `updateBlockStyle` e
  `updateElementStyle` — por onde passam painel, barra, alças, arrasto e ocultar item — gravam no aparelho
  (`patchDeviceStyle`), e `scopedStyle` lê o estilo como está nele (arrasto, item oculto). O painel recebe
  `styleOnDevice(selected, device)`; ocultar/excluir bloco vira `display:none` só no aparelho; o aviso "Ajustado só
  no …" (`.sbe-devnote`) tira os ajustes com `withoutDeviceStyle` + `setBlockByDevice`. A IA roda em
  `withGeneralStyle` (sempre o geral). Mudanças de conteúdo (props, listas, blocos novos) valem em todas as telas.

## Modo manutenção

Switch "Manutenção" no topo do editor (só `SiteEditorClient`, via prop `maintenance`; o editor de templates não passa).
Estado no próprio site: `theme.maintenance` (`"on"`) e `theme.maintenanceText` (vazio = mensagem do template,
`maintenanceDefaultText(templateId)` em `packages/site-builder/src/maintenance.ts`, uma por template). A página é
`maintenancePageHtml` (fundo branco, azul `#2563eb`, `siteLogo` — logo do cabeçalho compartilhado ou do cabeçalho da
home —, ícone SVG e a mensagem escapada), a mesma na prévia do modal (`editor/MaintenanceDialog.tsx`) e no servidor.
Servidor: `setSiteMaintenance` (`publish-actions.ts`, mesma permissão de "tirar do ar") chama `applyMaintenance`
(`lib/site-builder/maintenance.ts`), que troca só o bloco do domínio no Caddyfile como a suspensão
(`buildMaintenanceScript`: página em `<webRoot>/__atlas_manutencao__/<dominio>/index.html`, HTML em base64;
`buildRestoreSiteScript` volta o bloco do site sem reenviar arquivos) e depois grava as duas chaves do tema com
`jsonb_set` (não sobrescreve o que o editor salvou no meio). `runPublish` reaplica a manutenção depois do deploy
quando está ligada. VPS do usuário sem chave do Atlas devolve `needPassword` e o modal pede a senha SSH; hospedagem
suspensa recusa. No editor o estado entra fora do desfazer (`applyMaintenanceState`): quem manda é o servidor.

## Formatos de imagem: HEIC e GIF

Toda imagem enviada passa por `processUploadedImage` (`frontend/src/lib/image-process.ts`): o site (`prepareSiteImage` em
`lib/storj.ts`, WebP até 1600px), a foto de perfil e os anexos HEIC do chat da IA (`api/site-builder/ai/chat`, viram
JPEG). Ela aplica a rotação do EXIF (foto JPEG do celular em pé sai em pé) e lê **HEIC/HEIF** (iPhone, Mac) pelo
`heic-decode` (libheif em WebAssembly; o `sharp` pré-compilado só lê AVIF): os pixels saem já girados pelo `irot`/`imir`
e vão direto ao `sharp`, sem JPEG no meio (mantém a transparência; 12 MP ≈ 0,8 s, 48 MP ≈ 2,4 s e +190 MB). HEIF cortado
(`isTruncatedHeif`, pela tabela `iloc`) é recusado com mensagem própria, em vez de sair com partes cinza. O pacote fica
em `serverExternalPackages`. **GIF** é gravado como veio (`.gif`; o WebP guardaria só o 1º quadro). A detecção é pelos
primeiros bytes (`imageFileKind` em `lib/site-builder/image-format.ts`). Fixtures em `frontend/src/lib/__fixtures__/heic`.
No editor, `imageFormatError` aceita HEIC, `isHeicFile` reconhece pela extensão quando o tipo vem vazio (Windows), o
`ImageField` de anúncio envia antes de abrir a prévia do corte (o navegador, fora o Safari, não mostra HEIC) e o chat da
IA sobe a foto ao anexar para usar a convertida como miniatura (e reaproveita no envio).
GIF onde se aceita vídeo: `isGifFile` (`blocks/youtube.ts`) — `videoPlatform`/`linkVideo` aceitam link de GIF ("GIF animado",
capa = o GIF), `placeVideo` põe o GIF como capa do post e imagem do cartão dos Vídeos curtos, o cartão dos Vídeos curtos e o
destaque dos Vídeos em alta mostram o GIF sem botão de play, e o modal Vídeos tem "Enviar arquivo (MP4, WebM ou GIF)".

## Ajustar imagem antes de enviar (Novo post)

O `PostModal` embrulha o `onUploadImage` que passa à capa, ao `MediaField` e ao `RichTextField`: imagem escolhida abre
`ImageCropDialog` (proporção de `CROP_ASPECTS`, zoom ≥ 1 e ponto fixo com a mesma conta de `adFrameCrop`/`adFrameStyle`
dos anúncios; `cropPlan` em `editor/image-crop.ts`), que recorta num canvas (lado maior até 2400px; PNG mantém
transparência, o resto JPEG 0,92) e devolve o arquivo; sem nada a cortar vai o original. Cancelar/Esc rejeita com erro
sem mensagem (o campo não mostra nada). GIF, SVG e vídeo sobem direto. Foto que o navegador não abre (HEIC fora do
Safari): `croppableSource` pede `onPreviewImage` — no Atlas, `previewEditorImage` → `POST /api/site-builder/preview-image`,
que converte com `processUploadedImage` e devolve WebP **sem gravar**. Com Esc, o `Modal` só fecha o de cima.
Na capa, `measureCoverSlots` (`editor/cover-slots.tsx`) desenha escondido, em 1280px, o Início, a categoria e o post com
o post já aplicado e a capa `COVER_MARKER` (SVG 3:1), mede cada lugar em que o marcador aparece e agrupa por proporção
(`groupSlots`; 3:1 = cartão "livre", que segue a imagem); a do maior cartão (a página do post não conta) é a inicial.
Site com Manchete (`frontPath`): mede também, na página dela, o maior lugar do marcador com o post **em destaque** e
**na lista** (`CoverCards`); o cartão do modelo do post vem primeiro e é o do recorte, e "Como fica nos cartões" desenha
os dois. Clicar no outro cartão faz o quadro virar ele, com a foto já recortada: arrastar escolhe o **ponto** (`focus`),
que o `PostModal` grava no fim do endereço da capa (`withCoverFocus` → `…#sbf=030,060`, três dígitos por eixo para uma
marca nunca ser pedaço de outra). O `SiteRenderer` vira cada ponto usado em `object-position`/`background-position`
(`coverFocusCss`, seletores `img[src$=…]` e `[style*=…]`), então vale em qualquer template e no site publicado sem
mexer nos cartões; no cartão com a proporção do recorte o ponto não muda nada. O quadro mostra, apagado em volta, o
resto da imagem, e tem alças nas quinas (zoom em volta do ponto fixo; a alça fica a até 18px do quadro quando a quina
da imagem está mais longe).

## Texto longo não quebra o layout

`renderer/styles.ts`: `.sb` tem `overflow-wrap:break-word` e títulos/parágrafos `anywhere` (palavra sem espaço quebra a
linha; menus e botões ficam de fora). Título de post nos cartões (heading com link ou dentro de link, e
`.sb-news-lead-title`) tem `line-clamp` 3 (4 abaixo de 640px), com `:where` para não passar por cima de um `display` do
template; Zyrion tem a regra própria da lista lateral. O Novo post limita o título a 120 caracteres (`POST_TITLE_MAX`)
com contador. Medido em todos os templates com categorias, em 390/820/1280px: nenhuma página vaza para o lado por
causa do texto (antes, 55 de 90 com uma palavra longa).

## Capa dentro do post

O que se põe no post aparece nele (e na prévia do Novo post): a capa (imagem, GIF ou vídeo — `Img` escolhe) vai no topo
pelo bloco "Conteúdo do post" (`metaCover`: `auto` mostra, `no` esconde, `yes` força), a não ser que outro bloco do modelo dos
posts já mostre (`COVER_BLOCKS` em `blocks/post-cover.ts`: `postHeader` e os cabeçalhos dos templates `ddPostHead`,
`hfPostHead`, `zyPostHead`, `sgPost`, `svPostBody`). Em todos, post que começa com vídeo (`postLeadsWithVideo`, os do botão
Vídeos/robô) não repete a miniatura (`showPostCover`), e post sem capa não ganha quadro vazio. Bloco novo de cabeçalho de
post que desenha a capa: registre em `COVER_BLOCKS` e use `showPostCover`. `post-cover.test.ts` confere todos os templates.

**Legenda da capa** (`Post.coverCaption`, até `POST_CAPTION_MAX` = 300): campo do Novo post/editar post (`CoverField`,
só com capa e só em post de categoria; `storedCaption` limpa e descarta sem capa). Os blocos que desenham a capa no
post põem `<CoverCaption post>` logo depois dela (`p.sb-cover-caption`, só quando há legenda — post sem legenda
mantém os mesmos elementos, sem deslocar os caminhos de `elStyles`). Bloco novo que desenha a capa: use os dois.

**Subtítulo do post** (`Post.subtitle`, até `POST_SUBTITLE_MAX` = 300, uma linha): campo "Subtítulo (opcional)" logo
abaixo do Título no Novo post/editar post (`SubtitleField`; `storedSubtitle` junta as linhas, apara e descarta vazio).
Na página do post fica embaixo do título e antes da capa (Título → Subtítulo → Foto → Texto): os cabeçalhos de post
(`SUBTITLE_BLOCKS` em `blocks/post-cover.ts`: `postHeader`, `ddPostHead`, `hfPostHead`, `sgPost`, `svPostBody`,
`zyPostHead`) põem `<PostSubtitle post>` (`p.sb-post-sub`, só quando há subtítulo, como a legenda) logo depois do
`h1`; o Holofote usa o subtítulo no lugar do resumo em `.hf-pline`. Layout de post sem nenhum desses blocos
(Marketplace) mostra o subtítulo no topo do "Conteúdo do post" (`headerShowsSubtitle`). O subtítulo escrito dentro do
texto (`###`) continua funcionando e fica abaixo da foto. No canvas, o duplo clique edita (`inlineTarget` → patch
`subtitle`) e o clique simples mostra a dobra "Subtítulo (embaixo do título)" do post em Conteúdo do item; a IA usa
`editar_post` → `subtitulo`; "Copiar matéria" (`postShareText`) inclui o subtítulo. Bloco novo de cabeçalho de post:
registre em `SUBTITLE_BLOCKS` e use `PostSubtitle`. `post-subtitle.test.ts` confere todos os templates.

## Editor em telas menores (responsivo)

O `SiteEditor` mede a própria largura (`ResizeObserver` no `.sbe`) e escolhe o layout (`layoutFor`), que vira classe no
`.sbe`: `sbe-dock` (≥ 1000 px: painéis ao lado, redimensionáveis, escolha de aberto/fechado lembrada em `sbe-panels`),
`sbe-overlay` (640–999 px: painéis viram gavetas por cima do canvas, uma de cada vez, com `.sbe-scrim`; `togglePanel` não
grava a escolha) e `sbe-phone` (< 640 px, `PHONE_MAX_W` em `editor/Modal.tsx`: gavetas na largura toda e a barra
`.sbe-phonenav` embaixo com as abas do painel esquerdo + "Editar"; o canvas começa no dispositivo celular). Com gaveta aberta
o `.sbe` ganha `sbe-drawer-open`, que esconde as barras fixas do canvas (QuickBar, movebar, mediabox, framebar). Escolher
camada/elemento/mídia chama `revealCanvas`. No celular o `Modal` com `area` ocupa a tela inteira e os outros viram folha de
baixo (`@media (max-width:639px)` no fim de `editor/styles.ts`); os modais grandes (`.sbe-postdialog`) se ajustam pela
`@container (max-width:760px)` deles — grids nesses modais precisam de `grid-auto-rows:max-content` (filhos com
`min-height:0` encolhem a linha). Para conferir, um harness com o editor e o template Portal (sem banco) e screenshots do
Chrome headless em 390/820/1280/1440 px.

## Pacote

| Entry                       | Uso                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `@repo/site-builder`        | modelo (`Site`, `Page`, `Post`…), `siteSchema`, registry de blocos, `SiteRenderer`, templates, `resolveRoute`/`slugify` |
| `@repo/site-builder/editor` | `SiteEditor` (client component, `"use client"`)                                                                         |
| `@repo/site-builder/static` | `exportSiteToStatic(site)` → arquivos HTML; **só no servidor**                                                          |

- Um site inteiro é um JSON (`Site`): páginas, posts, categorias, menu, header/footer, layouts de post e
  de categoria e tema. Conteúdo = árvore de **blocos** (`Block { id, type, props, children? }`).
- Para criar um bloco: `defineBlock(schemaZod, { fields, render, ... })` em `src/blocks/definitions.tsx` e
  adicione à lista `blockDefinitions`. `fields` alimenta o painel de propriedades do editor automaticamente.
- Rotas (estilo WordPress): `/category/:slug`, depois página (`/:slug`, home = slug vazio), depois post (`/:slug`).
  Páginas, posts e o prefixo `category` dividem o mesmo espaço de URLs (`isSlugTaken`).
- Template = dado em `src/templates/<id>/`, registrado em `src/templates/index.ts`. `getTemplate` devolve cópia profunda.
  Lista atual: `outro-lado-internet` (página de vendas de e-book, escura e verde; ver abaixo), `controle-patrimonial` e `controle-motorista` (landings de sistema, ver abaixo), `blog-viagens` (genérico, imagens Unsplash), `margem` (portfólio de estúdio de marcas com túnel de projetos em 3D; ver abaixo), `magma` (portfólio 3D de web designer: poço de cards, sala com personagem e lava; ver abaixo), `central-marketing` (portal de marketing escuro com verde neon, migrado do centraldomarketing.com; ver abaixo), `marketplace` (vitrine de produtos digitais, migrada do marketplace.centraldomarketing.com; ver abaixo), `seguidores-em-alta` (blog de marketing claro, migrado do seguidoresemalta.com; ver abaixo), `sim-intermediacoes` (site institucional escuro e roxo da SIM, 6 páginas; ver abaixo), `pagatg` (landing escura em roxo e ciano de vendas no Telegram, migrada do pagatg.com; ver abaixo), `habilidades-comunicacao` (página de vendas de e-book em roxo e magenta; ver abaixo), `seopack` (landing roxa de pacote de ferramentas SEO; ver abaixo), `universo-lucas-acre` (hub de links em cartas; ver abaixo) e `portal-noticias` (portal estilo G1: variante `portal` em
  `renderer/portal.ts` + blocos `newsFront`/`newsFeed`/`shortVideos`, header com `topLinks`/`featuredLabel`, e página `/portal/` (vitrine) com blocos `hub*` em `blocks/portal-hub.tsx`; páginas de seção `/esporte/`, `/entretenimento/`, `/receitas/`, `/lifestyle/`, `/tv/` que trocam a cor da marca via bloco `skinBar` (CSS `:has(.sb-skin[data-skin])` em `portal.ts`); textos legais reaproveitados do blog). `spyhacker` fica em `adminTemplates`: só contas `isAdmin` veem na galeria, na prévia e na criação (`listAdminTemplates` + `isAdminTemplate`), e
  `getTemplate` ainda o resolve — sites criados com ele usam o original para "restaurar" no editor.
- Variante `spyhacker` (`theme.variant = "spyhacker"`, CSS em `renderer/spyhacker.ts`, escopo `.sb-sh`): medidas copiadas
  do 007spyhacker.com (Elementor) para cabeçalho/menu, `/categorias/`, `/category/:slug`, posts e rodapé. Os dados do
  template (categorias, capas, datas, títulos, resumos) vêm da API do WordPress do site original. Blocos com props para isso:
  `categoryGrid.items` (ordem/rótulo dos cards), `featuredPost.showImage`/`buttonLabel`, `postList.cardStyle`/`includeCurrent`,
  `postShare` e `postNav`. No celular o menu vira gaveta lateral (checkbox `#sb-burger` + label `.sb-burger-backdrop`
  para fechar), com fundo em `header.menuBg` (só `#rrggbb`, vira a var `--sb-menu-bg`). Sites sem a variante não mudam.
  "Selecionar categoria" sem botão próprio (`postExplorer` magazine, `categorySearch`, `sidebarBanner`) abre a página da
  categoria ao escolher, em qualquer template: `data-href` na opção + `selNav` no `fx-runtime` (no editor não navega).
- Variante `central` (`theme.variant = "central"`, CSS em `renderer/central.ts`, escopo `.sb-ct`, tokens extras `title` e `line`): medidas do centraldomarketing.com (Elementor). Cabeçalho com menu em gaveta lateral de 350px abaixo de 1024px (checkbox `#sb-burger`, botão "X"), breakpoints do original (tablet ≤ 1024, celular ≤ 767; no preview estreito do editor as regras valem via `.sb-narrow`), botões em pílula, cartões, banners de título, posts (Poppins) e rodapé. Blocos próprios em `blocks/central.tsx`: `ctHero` (botão de play pulsando que abre o vídeo em popup — ver abaixo), `logoMarquee` (carrossel de logos em CSS puro — `@keyframes` + `cqw`, duplica a lista para o loop, funciona no HTML publicado sem JS; `motion` `step` = um logo por vez, parado 1/3 do tempo e deslizando 2/3, como o Swiper do original, com `@keyframes sb-ct-step<n>` gerado por `logoStepKeyframes(n)`; `continuous` = rolagem linear; no editor fica parado e sem duplicatas), `ctSplit` (disposições `feature`/`spotlight`/`story`, selo com ícone/texto acima/número/estrelas/legenda/ícone embaixo, lista com ícones, depoimentos; em `feature` a foto fica no alto à direita e o selo embaixo à esquerda, saindo 32px para fora e 64px abaixo da foto — o efeito de camadas do original, com medidas próprias no tablet e no celular), `featureGrid` (estilos `simple`/`icon`/`numbered`/`product`; em `icon`, cartão com imagem ganha `has-img` e véu escuro, e o hover deixa o cartão verde com círculo escuro e ícone branco, como o original), `ctBanner` (`title`/`cta`/`error`; em `title` o retângulo do título é vidro fosco: véu `rgba(0,0,0,.19)` + `backdrop-filter: blur(10px)`, como o original) e `ctFooter` (colunas livres: um link por linha, `Texto | endereço`). Ícones de traço escolhidos por nome (`CENTRAL_ICON_OPTIONS`). Extensões opcionais de blocos existentes: `heading.eyebrow`, `postHeader.backgroundImage` (vira `--ct-img`), `postList.cardStyle` `grid`/`archive` (`PostCard variant`) e título + data no estilo WordPress dentro de `postContent` quando a variante é `central`. Fontes _Red Hat Text_ e _Content_ entram em `SITE_FONTS`; `Content` só tem os pesos 400/700 (`FONT_WEIGHTS` em `fonts.ts`, pedir peso inexistente derruba o CSS do Google Fonts). Sites sem a variante não mudam. Medidas acertadas com o original em 2026-12-14: cartão de nicho com imagem ganha uma camada de vidro (`::after`, `backdrop-filter: blur(5px)`) sobre a textura; selos com véu `#121212` a 80%; logo sem nome ao lado (`logoText` vazio, a imagem já traz o nome) fica com 68px de altura no cabeçalho e 84px no rodapé (`.sb-logo:not(:has(strong))`; com nome, continua 44/64px); texto sem link do rodapé (e-mail) não quebra; no celular o hero põe o texto antes dos avatares, painel de 650px, chips de 45px, botão acima do play; página de links (`.sb-bare`) com as medidas do "link na bio" do original (coluna de 280px, logo 115px, ícones brancos de 25px, botões 280×54 com raio 20px). Ícones novos: `chatMoney` (conversa com cifrão) e `objects` (grupo de objetos).
- Template `central-marketing` (`templates/central-marketing/`, "Central do Marketing — Portal de Marketing"; antes chamava "Pulso Digital", com conteúdo fictício): **cópia do centraldomarketing.com** (WordPress + Elementor do Breno, que está migrando para o Atlas), levantada em 2026-12-14. Marca, textos, links, depoimentos, vídeos (9 do canal + Vimeo do hero), as 16 categorias (sem "Sem categoria") e os **44 posts** com o corpo original vêm de lá. Marca e endereços em `brand.ts`; posts em `posts-data.ts` (gerado da API do WP no formato compacto do Marketing Raiz: "t" com **negrito**/*itálico*/[link](url)/linhas "• "/"### ", "h2"/"h3", "i" = alt + arquivo; não edite à mão), montados por `posts.ts`; Termos e Política originais em `legal.ts`. **Imagens**: as 378 do site (páginas, fundos, logos, capas e as de dentro dos posts) foram baixadas e convertidas para WebP com as proporções originais (até 2000 px nos fundos, 1600 nas páginas, 1200 nos posts) em `frontend/public/central-marketing/` (`<ano>-<mês>-<nome>.webp`), servidas de `https://atlashosting.com.br/central-marketing/` (`images.ts`, `media(arquivo)`): nada aponta para o WordPress, que vai sair do ar. Elas só respondem depois do deploy do frontend. Ficaram de fora 5 imagens do Google Docs que já davam 403 no original. Links internos antigos dos posts que redirecionavam ou davam 404 apontam para o post certo. Teste: `central-marketing.test.ts` (`bun test packages/site-builder`): confere 44 posts/16 categorias, que nenhuma imagem vem do WordPress, que todo arquivo citado existe na pasta e que os links internos dos posts existem.
- Variante `marketplace` (`theme.variant = "marketplace"`, CSS em `renderer/marketplace.ts`, escopo `.sb-mk`, tokens extras `title`, `soft`, `line`, `pink`, `active`): medidas do marketplace.centraldomarketing.com (Elementor). Cabeçalho **sticky** com `top: var(--sb-sticky-top, 0px)` — no editor `--sb-sticky-top` não é definido (vale 0): o `.sbe-canvas` não tem padding em cima (o espaço acima da página é um `::before`), porque o sticky gruda dentro do padding do contêiner que rola e deixava uma fresta de 16px acima de todo cabeçalho fixo, que não existe no site publicado; todo elemento sticky no topo de um tema novo deve usar a mesma variável; abaixo de 1024px o menu vira gaveta à direita (50% da largura, fundo `#242424`, véu `rgba(0,0,0,.8)`, entra deslizando) com a logo no topo — o `header` expõe a logo como `--sb-logo` para isso. Item de menu da página atual em `--mk-active` (o `header` marca `aria-current="page"` usando `RenderContext.path`). Botões com o gradiente 150° `accent → #f9075e` e hover `push` (no hover o gradiente fica mais rosa: `accent 0% → #f9075e 60%`); cartões com borda `line` que fica `accent` no hover; pílula do cartão, título/“Ver mais” do card de produto em `accent` no hover; ícone dos tipos de produto (`featureGrid` ícone) fica `#d80000` no hover — tudo como o CSS do original. Breakpoints 1024/767 com as regras repetidas sob `.sb-narrow`. Blocos próprios em `blocks/marketplace.tsx`: `mkHero` (`hero`: foto com faixa em gradiente inclinada −3°, `imageHover` opcional que entra no lugar da foto com cross-fade de 0,3 s quando o mouse está sobre a própria foto (`.sb-mk-hero-alt:hover`, não a mídia inteira, que tem 110px vazios à direita) — renderizada por último na mídia para não deslocar caminhos de estilo/efeito —, textura, 2 botões, 2 enfeites; o texto fica em `.sb-mk-hero-copy`, então título/texto/botões são sempre os filhos 1/2/3; `error`: cartão do 404 com arte apagada), `mkCards` (cartões altos com foto de fundo, etiqueta, título, texto e pílula com avatar; link externo abre em nova aba), `mkRank` (ranking 01, 02… com miniatura redonda e selo emoji), `mkBanner` (título entre duas fotos; título vazio = nome da categoria/post) e `mkVideo` (capa com play pulsando que abre o vídeo no popup `data-sb-video`). Blocos genéricos (CSS base em `styles.ts`): `textMarquee` (letreiro de texto em CSS puro: lista duplicada + `@keyframes`, tamanhos por tela via container query; no editor parado e sem a cópia) e `siteEmbed` (`iframe` só de `http(s)`, altura e link "abrir em nova aba" — muitos sites recusam iframe). Extensões opcionais de blocos existentes: `image.url` (imagem com link), `categoryGrid.labelStyle` (`head`/`caption`/`tag`) e `showCount` (conta os posts publicados), `postList.cardStyle` `product` (`PostCard variant="product"`, link opcional pelo `buttonLabel`). Fonte _Sora_ em `SITE_FONTS`. Sites sem a variante não mudam.
- Template `marketplace` (`templates/marketplace/`): home (hero, TOP Produtos, Mais quentes, categorias com contagem, letreiro, tipos de produto, vídeo, parceiros, Powered by), `/produtos/`, `/categorias/`, `/blogs/`, `/pesquisa/`, 404, política e termos; 16 produtos (posts) em 8 categorias, cada um com o `siteEmbed` do site do produto, como no original. Textos, produtos, categorias e links vêm do original; marca, cores e contatos só em `brand.ts`; textos legais do original parametrizados pela marca em `legal.ts`; **todas as imagens** em `images.ts`: as originais (WebP) servidas de `frontend/public/marketplace/` (`MEDIA_BASE` = `https://atlashosting.com.br/marketplace/`; aparecem no site depois do deploy do frontend). Degradê de cada cartão do `mkCards` em `shade`/`shadeMobile` (só dados, sem campo no editor); ajustes por aparelho (celular e tablet, 768–1024) medidos no original e guardados em `byDevice` ou nas funções `tablet()`/`mobile()` do CSS. Lista de arquivos: `plans/marketplace-imagens.md`. O modelo tem uma categoria por post: produtos com várias ficaram na usada pela página da categoria. Inventário e decisões: `plans/marketplace-inventario.md`. Teste: `marketplace.test.ts`.
- Variante `margem` (`theme.variant = "margem"`, CSS em `renderer/margem.ts`, escopo `.sb-mg`, tokens extras `line` e `green`; terracota = `accent`): estúdio de marcas off-white e tipográfico (Geist, que entrou em `SITE_FONTS`). Medidas da especificação em `vw` viram `cqw` (cada seção é `container-type: inline-size`), então o canvas do editor mostra as proporções do site publicado. Blocos em `blocks/margem.tsx`, cada um com `data-mg="<tipo>"`: `mgNav` (wordmark + pílulas; sticky de altura zero por cima do conteúdo, some ao rolar para baixo e volta com véu), `mgTunnel` (hero + túnel de projetos: paredes `wall` com proporção por foto, `cases` em destaque, frase do fim; pin de `screens` telas), `mgManifesto` (texto com `[n]` = foto pequena no lugar da palavra, notas na margem ligadas por fios à linha da palavra `at`, bolinhas da equipe), `mgMethod` (tira de filme 3:4 + régua; quadro `grid` = marca desenhada sobre a grade de construção, cores em props), `mgIndex` (tabela com filtros em CSS puro — rádios + `:has`, até 8, contagem por filtro calculada no render — e foto que segue o cursor), `mgQuote` (depoimento com fotos em profundidade: posição, largura, `depth` 0..1 → desfoque/opacidade/parallax) e `mgFooter` (três colunas + wordmark de borda a borda). A frase do hero (`lines`) sai como texto contínuo com `<br>` entre as linhas (não um `<span>` por linha), para o editor selecionar o título inteiro. O wordmark "margem" é SVG em código (`MargemWordmark`, viewBox 500×107 = proporção 0,214); todo bloco com logo aceita uma imagem no lugar.
  **Clique no editor:** o bloco pode dizer de qual campo é um elemento com `data-sb-field="chave"` ou `"lista.N"` (N a partir de 0; vários separados por espaço), gerado só com `ctx.mode === "edit"` pelo helper `field()` de `blocks/margem.tsx`. `hintOf` (SiteEditor) lê o atributo em `FocusHint.field` e `matchItem` (Inspector) abre esses campos antes de casar por texto/`src`; serve para o que não tem texto nem `src` (wordmark em SVG) e para a mesma foto repetida em itens. No Margem, no editor, o hero deixa o mouse passar (`.mg-tunnel.is-edit`) para a colagem e as fotos flutuantes do depoimento serem clicáveis, e cada linha do índice mostra a miniatura da foto (`.mg-ix.is-edit`).
  **Runtime `renderer/margem-runtime.ts`** (`MARGEM_RUNTIME`, `window.sbMargem()`, versão `MG_VERSION` — suba ao mudar o script): sem dependências. Túnel em WebGL puro (planos com textura em potência de 2 + mipmap, névoa linear, profundidade de campo por viés de mipmap, desenha só quando algo muda), "timeline com scrub" própria (trechos sequenciais avaliados no tempo do scroll, suavizados 0,14/quadro), pin por `position: sticky` (classe `mg-live` na seção), scroll suave da roda do mouse com âncoras (só quando a página rola a janela), tira do método, fios das notas (`stroke-dashoffset`), foto do índice, parallax do depoimento e subida do wordmark. Vai inline no HTML publicado só nas páginas com `data-mg` (`exportStatic`); na prévia o `FxRuntime` injeta quando acha `[data-mg]`. Quando o site rola dentro de um contêiner (prévia do template, no `main` do app), mede a área visível e as barras sticky acima do site e grava `--mg-vh`/`--mg-top` na raiz: as seções presas usam essas variáveis no lugar de `100svh`/`top: 0`. Nas miniaturas (galeria de `/novo` com `AutoScroll`, "Meus sites"), o site reduzido por `transform: scale` rola por animação de `transform`, sem evento de scroll: o runtime detecta a escala (`getBoundingClientRect().width ÷ offsetWidth`), usa a caixa recortada (`overflow: hidden`) como tela (`--mg-vh` = altura ÷ escala), lê as posições a cada quadro enquanto a caixa aparece, simula os pins com `translate` (classe `mg-thumb`, sem sticky), encurta túnel e método (6 e 1,6 telas) e usa canvas/texturas menores. Não roda no editor (`mode="edit"` não monta o `FxRuntime`); o desmonte não destrói o contexto WebGL, porque o StrictMode do `next dev` monta, desmonta e monta de novo; sem JS ou sem WebGL os blocos ficam na versão estática (túnel = hero com colagem + cases empilhados; método com os quadros lado a lado). `prefers-reduced-motion`: sem scroll suave, cursor, suavização e entradas; o túnel continua no scroll. As fotos das paredes precisam de CORS (o Unsplash manda) porque viram textura.
- Template `margem` (`templates/margem/`): página única (hero/túnel, estúdio, método, índice, depoimento; rodapé com contato) + 404. Marca, números, cores, contatos e redes em `brand.ts` (favicon SVG gerado lá); fotos em `images.ts` (IDs Unsplash + proporção; registro com autor em `plans/margem-imagens.md`); cases, linhas do índice, peças das paredes (`PECAS`), método e fotos do depoimento em `projects.ts`. Clientes fictícios. Teste: `margem.test.ts`.
- Variante e template `magma` (`theme.variant = "magma"`, CSS em `renderer/magma.ts`, escopo `.sb-mm`; `blocks/magma.tsx`, um bloco só `mmPortfolio` com `data-mm="portfolio"`; `templates/magma/`): **port do pacote Magma** (Vite + Three.js 0.187 + Lenis, recebido em `magma.zip`), com o JS original reaproveitado quase linha a linha. **Runtime:** `packages/site-builder/runtime/magma/` são os arquivos de `src/gl` e `src/motion` do original com edições mínimas: `dados.js` lê os projetos, o avatar e os rótulos do JSON `<script class="mm-dados">` que o bloco escreve (`<` escapado); as imagens passam por `imagem(projeto, 'card'|'card-p'|'capa'|'1'|'2')`; os tokens são lidos da raiz `.sb-mm`, e não do `:root`; as classes do `<html>` ganharam o prefixo `mm-` (`mm-js`, `mm-luz-acesa`, `mm-trava`, `mm-mira`, `mm-reduzido`, `mm-site`), para não vazarem no app. A única mudança no visual é o piso `max(fwidth(d) * 1.2, 1e-4)` no antisserrilhado do card (`gl/poco.js`): no miolo `fwidth` dá 0, `smoothstep(0, 0, d)` é indefinido em GLSL e o swiftshader (e possivelmente alguma GPU) descartava o miolo dos cards; o chão do original já usava o mesmo piso. `bun run build:magma` (em `packages/site-builder`; script `scripts/magma-runtime.mjs`) empacota `runtime/magma/entrada.js` com esbuild (IIFE, minificado) em `frontend/public/magma/runtime-<hash>.js` e reescreve `renderer/magma-runtime.ts` (`MAGMA_RUNTIME_FILE`). Arquivos antigos não são apagados pelo script: sites já publicados apontam para eles. Mudou algo em `runtime/magma/`? Rode o script e faça commit do arquivo novo. O `exportStatic` acrescenta `<script src="https://atlashosting.com.br/magma/runtime-<hash>.js" defer>` às páginas com `data-mm="portfolio"`; na prévia o `FxRuntime` injeta `/magma/<arquivo>` (mesma origem). **Assets** em `frontend/public/magma/` (servidos em `https://atlashosting.com.br/magma/`, constante `MAGMA_ASSETS`): `projetos/<id>/{capa,card,card-p,1,2}.webp` dos 30 projetos, `modelo/caio.glb` e `caio-celular.glb` (Microsoft Rocketbox, MIT: `LICENCA-ROCKETBOX.txt`), `marca.svg`, `poster.webp` (1440 × 900) e `poster-celular.webp` (390 × 844 @2x). As capas viram textura WebGL e o `.glb` vem por fetch, então `next.config.js` manda `Access-Control-Allow-Origin: *` em `/magma/:path*` (o runtime com hash vai com cache imutável). Os pôsteres são a cena renderizada sem a interface (Chromium headless com swiftshader, `.barra/.trilho/.pe/.pular/.etiqueta` escondidos, 4 s depois de a luz acender): refaça quando mudarem as capas de fábrica. **Fontes:** Geist (já em `SITE_FONTS`) e Zodiak itálica pela CSS da Fontshare (`api.fontshare.com/v2/css?f[]=zodiak@2`); o arquivo da Zodiak não é redistribuído. **CSS:** a folha original passou por um scoper (postcss): todo seletor sob `.sb-mm`, `:root`/`body` viram `.sb-mm`, as classes do `html` viram `html.mm-*`; `--texto-2/3` e `--linha` saem de `color-mix` com `--texto`, para acompanharem a cor do texto do tema. Tokens do tema → variáveis em `magmaVars`: `accent` → `--brasa` (as cores da cena saem dela, em `gl/cores.js`), `warm` → `--brasa-quente`, `ink` → `--brasa-tinta`, `deep` → `--fundo`, `bg` → `--grafite`, `panel` → `--painel`, `fg` → `--texto`, `bar` → `--barra-acesa`. **Editor e miniaturas:** a cena não roda (`mode="edit"` ou `ctx.thumbnail`); o bloco desenha `Still`: o pôster com a barra, o título, os textos laterais e o canto de baixo em HTML por cima (medidas em `cqw` do quadro 1440/900; `.sb-narrow` troca para o pôster em pé), seguido das janelas "Todos os projetos", "Menu" e "Contato" abertas; os campos são clicáveis por `data-sb-field`. A regra geral `main{padding-top:96px}` é anulada na página do portfólio. **Conteúdo de fábrica:** "Caio", os 30 projetos (`templates/magma/projects.ts`), bio, serviços, agenda, `oi@magma.exemplo` e as redes (home do Behance/Instagram/LinkedIn) são fictícios. Diagnósticos do biome em `blocks/magma.tsx` (`href="#"`, ids fixos, `h2` vazio que o runtime preenche) vêm do DOM original de que o runtime depende. Teste: `templates/magma/magma.test.ts`.
  **Modo Dev em conversa** (`SiteTemplate.editor = "chat"`; o Magma usa, e a cópia `wp-magma` herda): "Editar template" abre `ChatEditor` (`editor/ChatEditor.tsx`, exportado por `@repo/site-builder/editor`) no lugar do `SiteEditor`. À esquerda o `AiPanel` do editor (mesma rota `/api/site-builder/ai/chat`, mesmas ferramentas; o contexto aponta o único bloco da página inicial); à direita um iframe com a prévia do rascunho em `?embed=1` (sem as barras), onde o site roda isolado do app (o runtime do Magma controla a rolagem da janela e as classes do `<html>`). O rascunho é gravado quando o pedido termina (não a cada passo, para não recarregar a cena no meio) e o iframe recarrega; "Desfazer" guarda até 20 versões, uma por pedido; conflito de `rev` (outra pessoa salvou) não sobrescreve e pede para recarregar. A faixa do modo Dev é a mesma do editor de blocos (publicar, descartar, prévia) com "Editor de blocos" (`?blocos=1`) e "Sair"; no editor de blocos de um template com conversa aparece "Editar por conversa". Sites de clientes criados do Magma continuam no editor de blocos.
- Variante `patrimonial` (`theme.variant = "patrimonial"`, CSS em `renderer/patrimonial.ts`, escopo `.sb-cp`, tokens extras `dark`, `panel`, `soft`; `card` é o branco): medidas do controlepatrimonial.simintermediacoes.com (Elementor + RomeTheme Kit), breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `cp*` em `blocks/patrimonial.tsx`. O contador (`data-sb-count`) e o carrossel (`data-sb-slider`: autoplay, loop, pausa no hover, pontos, arrastar) são ligados em `fx-runtime.ts`; o FAQ usa `<details name>` nativo (um aberto por vez, sem JS).
- Template `controle-patrimonial` (`templates/controle-patrimonial/`): cópia da única rota do original (`/`) + 404; textos, links e imagens do original (imagens ainda hospedadas lá, como no `spyhacker`). O script Moonify do original (minerador no navegador) **não** foi copiado. Teste: `controle-patrimonial.test.ts`.
- Variante `outrolado` (`theme.variant = "outrolado"`, CSS em `renderer/outrolado.ts`, escopo `.sb-ol`, tokens extras `dark` — fim do degradê do botão de compra — e `line` — borda do cartão de oferta; o verde é `accent`): página de vendas do e-book "O Outro Lado da Internet" (lp.centraldomarketing.com, Elementor, modelo Canvas), medidas conferidas no site renderizado com Playwright em 1440/1366/1024/820/390. Fontes fixas da variante em `OUTROLADO_EXTRA_FONTS` (Cherry Cream Soda — só peso 400 —, Anybody, Montserrat, Roboto; `FONT_WEIGHTS` ganhou Cherry Cream Soda/Anybody/Montserrat com 800). Breakpoints 1024/767 repetidos sob `.sb-narrow` **mais uma faixa de laptop `@media (max-width:1366px) and (min-width:1025px)`, que só existe nesta variante** (o original tem esse breakpoint do Elementor; o builder não). Blocos `ol*` em `blocks/outrolado.tsx`: `olHero`, `olDanger`, `olCuriosity` (carrossel = **`SiCar` do `sim-lib`**, com CSS próprio em `.sb-ol .ol-car`, porque o runtime `[data-si-car]` depende das classes `si-car-*`; 4/2/1 por tela, tablet só abaixo de 1024px como o Swiper do original), `olVideo`, `olOffer`, `olFaq` (`<details name>`) e `olFooter`. **Fundo e altura mínima por tela** são props do bloco (`bg`/`bgTablet`/`bgMobile`/`bgPosition`, `minHeight`/`minHeightTablet`/`minHeightMobile`) que viram as variáveis `--ol-bg*`/`--ol-h*`. Capa do vídeo: `[data-ol-video]` no `fx-runtime.ts` (**`FX_VERSION` = 12**) troca o link pelo iframe com `autoplay=1`; sem JS o link abre o Vimeo.
- Efeito de entrada genérico `pulse` ("Pulsar", `model/fx.ts`, `@keyframes sb-fx-pulse` em `styles.ts`): sem estado inicial escondido, só anima `scale` 1 → 1,05 → 1 em 1 s quando o item recebe `.sb-in`; respeita `prefers-reduced-motion`. A Atlas IA o recebe sozinha (`tools.ts` lê `ENTER_EFFECTS`).
- Extensões genéricas de efeitos (`model/fx.ts`, `@keyframes` em `styles.ts`): **`Fx.loop`** — com `enter: "pulse"`, o item pulsa sem parar (escala 1 → 1,1 em 0,7 s, `alternate infinite`, como o `.pulse` redefinido pelo widget HTML do Elementor) desde o carregamento, sem esperar `.sb-in`; sem `.sb-js` (editor/sem JS) fica parado e `prefers-reduced-motion` desliga (keyframe `sb-fx-pulse-loop`). Inspetor: interruptor "Pulsar sem parar" ao escolher a entrada "Pulsar"; IA: parâmetro `repetir` da ferramenta `efeitos`. **Hover `pulse`** ("Pulsar sem parar" no inspetor — o rótulo "Pulsar" já era do `pop`): `elementor-animation-pulse`, escala 1 → 1,1 → 0,9 em 1 s, infinita enquanto o mouse está em cima (`sb-fx-hover-pulse`; sem movimento reduzido). Nenhum runtime mudou (`FX_VERSION` segue em 14, `__sbNav` em 6). Blocos `ebook*` ganharam opções (todas opcionais; o HTML dos templates antigos não muda): `ebookOffer` → `airy` (cartão arejado: preço antigo leve em 32px, linhas soltas, largura máx. 444px), `titleColor`, `cashSize`; `ebookFaq` → `titleSize`, `padTop`/`padBottom` (0 = padrão); `ebookFooter` → `veilColor`/`veilOpacity` (véu radial transparente → cor), `fontFamily`, `textMargin`. Atenção: o sorter de classes do Biome (`useSortedClasses`, `biome check --write`) **come o espaço inicial** de strings dentro de template literals de `className` (`` `a${x ? " b" : ""}` `` vira `ab`) — monte classes com um helper `cls(...)` (como em `ebook.tsx` e `gatilhos.tsx`).
- Template `outro-lado-internet` (`templates/outro-lado-internet/`, "O Outro Lado da Internet — E-book"): cópia da única rota do original (`/`, âncoras `pt1` e `pt2`); textos, links e imagens do original (imagens ainda hospedadas lá). Diferenças do original: os 6 popups ("QUERO CONTRIBUIR, SOU PATRIOTA!", de outra campanha, sem gatilho na página) **não** foram migrados; o cartão de oferta tem fundo branco próprio (`cardBg`; no original o painel branco está desenhado no fundo da seção); erros de digitação corrigidos (possivel, precauçōes, "como funciona os reais perigos", instantâneamente); ícones da seção de riscos são SVG de traço próprios (o original usa Font Awesome sólido); margens negativas do Elementor entre títulos/botões (compensam o espaçamento padrão dos widgets) não foram reproduzidas — o espaçamento é explícito; título do FAQ e acordeão com borda `#D5D8DC` e título 700 (medido). Não há cabeçalho, e a página não é `bare` porque o rodapé é o `site.footer`. Teste: `outro-lado-internet.test.ts`.
- Variante `motorista` (`theme.variant = "motorista"`, CSS em `renderer/motorista.ts`, escopo `.sb-cm`, tokens extras `dark`, `panel`, `soft`, `title`, `yellow`; o azul é `accent`): medidas do motorista.simintermediacoes.com (Elementor + Astra + Themesflat Addons), breakpoints 1024/767 repetidos sob `.sb-narrow`. Fontes: Rajdhani (títulos; entrou em `SITE_FONTS` com pesos 300–700), Open Sans, Archivo (`fontAccent`: tabela de preços) e Lato fixa da variante (`MOTORISTA_EXTRA_FONTS`). Blocos `cm*` em `blocks/motorista.tsx` (cada um documenta no comentário a ordem dos filhos, da qual dependem os caminhos de `Block.fx`): `cmHeader` (logo + barra azul com imagem e camada), `cmHero`, `cmCtaBar` (barra branca sobreposta −50px, entrada `slideInUp`), `cmCarousel` (N por tela por breakpoint via **container query** — `@container` em `.cm-carousel`, então o canvas do editor mostra 4/2/1 conforme o quadro —, laço, autoplay, pausa no hover, bolinhas quadradas; usa o `data-sb-slider` do `cp*`, cujo seletor do `fx-runtime.ts` foi ampliado para `.cp-slider-track,.cm-track` e `.cp-dot,.cm-dot`), `cmSectionTitle` (centralizado ou com linhas; `hideOnMobile`), `cmFeatureRing` (6 vantagens em volta da imagem; `offset` por item desenha o arco; hover `hang` na imagem), `cmPillars`, `cmPlatform`, `cmVideo`, `cmTriptych` (`hideOnMobile`; o título fica **abaixo** da foto, a camada de 50% só escurece a foto no hover — medido no CSS do Themesflat `tf-imagebox` estilo 1), `cmTestimonials` (caixa `#242424`; **reaproveita** `.sb-cslider.sg-car`: setas no `nav-runtime.ts`, passar sozinho/pausa/bolinhas no `fx-runtime.ts`; 3/2/1 por tela por container query), `cmPricing` (planos com faixa "Popular" no estilo do `.elementor-ribbon`), `cmFaq` (`<details name>` + `::details-content` de 400ms; ícone +/− **depois** do texto, medido no original), `cmFooter` e `cmNotFound`. Todos os links passam por `href`/`safeUrl`; fundos por `cssUrl`. A prop "esconder no celular" não existe no modelo (`Block.hidden` é global): `cmSectionTitle` e `cmTriptych` têm `hideOnMobile`.
- Template `controle-motorista` (`templates/controle-motorista/`): cópia da única rota do original (`/`, âncoras `#d1` = preços e `#d2` = vídeo) + 404; textos, links e imagens do original (imagens ainda hospedadas lá, como no `controle-patrimonial`). Erros de digitação corrigidos: "garagalos", "horario", "juntamente como o registro", "se comportamento", "onde está os gargalos". O botão "ADQUIRIR SISTEMA" (link `#` no original) aponta para `#d1`. Entradas `fadeInUp` com `enterMs: 1250` (o do `fx.ts` desloca 40px, o do Elementor 100% — diferença documentada, o global não foi alterado), `slideInUp` na barra branca e hover `push` nos CTAs (o do `fx.ts` usa `ease`, o do Elementor `linear`). Teste: `controle-motorista.test.ts`.
- Bloco genérico `scrollTop` ("Botão voltar ao topo", `blocks/scroll-top.tsx`, CSS `.sb-top` em `styles.ts`, JS `[data-sb-top]` no `fx-runtime.ts`): fixo no canto, aparece depois de `threshold` px de rolagem (entra de `bottom:-60px`), clique rola até o topo (1000 ms, `easeInOutExpo`; instantâneo com `prefers-reduced-motion`). Escuta `scroll` em captura, então vale também quando o site rola dentro de um contêiner (prévia). Props: cor, cor do hover, cor da seta, lado, distância da lateral e do fundo, tamanho, raio, limite. No editor fica visível e parado no fluxo (`is-edit`). `FX_VERSION` subiu para 8.
- Variante e template `areaflix` (`renderer/areaflix.ts`, escopo `.sb-af`; `blocks/areaflix.tsx`; `templates/areaflix/`): landing de rota única medida no areaflix.simintermediacoes.com (Elementor). Blocos `afHeader` (sticky, sobrepõe o hero), `afHero`, `afIntro`, `afCtaCards` (texto só no hover), `afBoxes`, `afVideoSplit`, `afPricing` (recursos e valores um por linha), `afTestimonials` (setas via `.sb-cslider` no `NAV_RUNTIME`; passar sozinho e bolinhas em `fx-runtime.ts`), `afFaq` (`details` nativo) e `afFooter`. Paddings em `em`, como no original. Fonte Arial de propósito: o original pede Inter/Heebo, mas o CSS dessas fontes dá 404. Imagens ainda apontam para o WordPress original (copiar para o storage). Teste: `areaflix.test.ts`.
- Variante `seguidores` (`theme.variant = "seguidores"`, CSS em `renderer/seguidores.ts`, escopo `.sb-sg`, tokens extras `lime` (marca-texto), `soft` (lilás de fundo), `title`, `active`, `blue`, `violet`, `summary`; o roxo é `accent`): medidas do seguidoresemalta.com (Elementor). Breakpoints 1024/767 repetidos sob `.sb-narrow`. Fontes: Manrope no tema e Nunito/Roboto/Poppins fixas da variante (`SEGUIDORES_EXTRA_FONTS`). Blocos próprios em `blocks/seguidores.tsx` (prefixo `sg`, exportados como `seguidoresBlocks`): `sgHeader` (sticky de altura zero por cima do conteúdo, `top: var(--sb-sticky-top, 0px)`; transparente → fundo branco após 60 px de rolagem (`is-scrolled`), some ao descer e volta ao subir (`is-hidden`) — o script fica no `fx-runtime.ts` e escuta `scroll` em captura, então vale também quando o site rola dentro de um contêiner; abaixo de 1024 px o menu vira dropdown esticado por checkbox `#sb-burger`, sem JS), `sgHeading` (título com `[[palavra]]` em marca-texto; os outros blocos aceitam a mesma sintaxe nos títulos), `lottie` (genérico: `data-sb-lottie`, repetir, velocidade, proporção; o `fx-runtime` baixa o `lottie_light` 5.12.2 do cdnjs só quando a página tem uma — no editor e sem JS vira um quadro), `sgHero` (texto + foto e 2 Lotties em camadas com margens negativas), `sgPostGrid` (uma grade para todas as listas: cartão simples, lateral, roxo, listagem e arquivo; posts mais recentes, escolhidos por slug — substitui as tags do WordPress —, de uma categoria ou os da página, que respeitam `?q=`/`?category=` como no `postList`; "carregar mais" ou, com `pager: "pages"`, páginas numeradas `.sg-pages` (`data-pager="pages"`, 6 por página na listagem): os cartões acima de N levam `data-sg-hide` e só somem com `.sb-js`, então sem JS aparece tudo; `summaryChars` corta o resumo em N letras com "..." como o The Post Grid; no layout `list` a categoria vem embaixo do título com ícone de pasta), `sgCounters` (usa `data-sb-count` com `data-prefix`/`data-suffix`/`data-sep`), `sgProducts`, `sgSocialCollage`, `sgCommunity`, `sgReviews` (carrossel `.sb-cslider.sg-car`, passar sozinho/bolinhas no `fx-runtime`, fundo fixo ≥ 1025 px; `icon` por depoimento põe o ícone da rede à direita), `sgBlogCards`, `sgTitleBanner`, `sgSearch`, `sgCategoryBar`, `sgCategoryCards`, `sgPost` (página do post com barra lateral sticky), `sgFooter` (CTA roxa sobreposta; listas em `Texto | endereço`) e `sgLinkBio`. Os caminhos de `Block.fx` do template dependem da ordem dos filhos de cada bloco, descrita no comentário de cada um em `seguidores.tsx`. Extensões de runtime: `Fx.enterMs` (duração da entrada em ms; o Elementor usa 1250; sem ele vale o `.8s` de sempre), o contador com prefixo/sufixo/separador e o `exportStatic` filtrando também `.sg-search`/`.sg-side`. Sites sem a variante não mudam. O CSS fica em duas partes: `seguidoresCss` (base, **reaproveitada pelo `raiz`**) e `seguidoresOwnCss` (ajustes de medida só do Seguidores, somado no `SiteRenderer` só para a variante `seguidores`; repete o `tablet()`/`mobile()` da base depois dos ajustes de desktop para a ordem da cascata continuar certa). Ajuste fino do Seguidores vai no `seguidoresOwnCss`, para não mexer no Marketing Raiz.
- Template `seguidores-em-alta` (`templates/seguidores-em-alta/`): home, `/todos-os-posts/` ("Conteúdo"), `/categorias/`, `/blogs/`, `/pesquisa/`, `/links/` (bare), 404, termos e política; 10 posts (corpo completo) em 8 categorias, todos da API do WordPress do original (`post-bodies.ts` e `posts-data.ts` foram gerados dela). Marca, contatos, redes e links externos só em `brand.ts`; textos legais originais parametrizados em `legal.ts`; **todas as imagens** em `images.ts`, servidas pelo Atlas: `MEDIA_BASE = https://atlashosting.com.br/seguidores-em-alta/`, arquivos em `frontend/public/seguidores-em-alta/` (WebP + os 2 JSON Lottie; o `frontend/next.config.js` manda CORS nesse caminho para o Lottie e o editor). O teste garante que nada aponta para o WordPress/LottieFiles e que todo arquivo usado existe. Medidas conferidas contra o original em 1440/820/390 (alturas por seção; detalhes e diferenças aceitas em `plans/seguidoresemalta-inventario.md`). Termos/política são um título + um bloco de texto (`## ` = título, `• ` = lista), e a 404 copia a do tema Hello do original (título grande no topo). Inventário e decisões: `plans/seguidoresemalta-inventario.md`. Teste: `seguidores-em-alta.test.ts`.
- Variante `raiz` (`theme.variant = "raiz"`, CSS em `renderer/raiz.ts`, escopo `.sb-mr`, tokens extras `active`, `blue`, `gold`, `green`, `soft`, `summary`, `title`): medidas do marketingraiz.com (Elementor + The Post Grid), breakpoints 1024/767 repetidos sob `.sb-narrow`. O CSS das páginas internas **reaproveita o do `seguidores`** (`seguidoresCss.replaceAll(".sb-sg", ".sb-mr")`) e as variáveis `--sg-*` são preenchidas por `raizVars`; mudar o CSS do `seguidores` muda este também. Blocos em `blocks/raiz.tsx` (prefixo `mr`): `mrHeader` (não sticky; dropdown de largura total com hover roxo abaixo de 1024px, checkbox `#sb-burger`), `mrHero` (véu na base, 2 cartões do The Post Grid que somem no celular), `mrHighlights` ("Melhores Post's"/"Últimas Novidades" com título de linha azul + banner e redes), `mrPostGrid` (cartões `card`/`side`, barra de busca/categorias opcional e **paginação numerada** `data-mr-pages` — sem JS aparecem todos; no editor o paginador aparece), `mrShowcase` (carrossel de mídia com miniaturas 21:9, autoplay 5 s/500 ms, laço, pausa no hover, setas; mais depoimentos via `.sb-cslider.sg-car`), `mrCategories` (faixa do nome com imagem e botão "Voltar"), `mrFooter`, `mrNotFound` (imagem + mensagem, 5 últimas postagens com foto, 2 botões em gradiente), `mrLinkBio` (página de links: logo redondo, nome, frase, ícones das redes e botões azuis) e os blocos de funil `mrVsl` (botão atrasado `data-mr-delay` que aparece com fade e pulsa; no editor/sem JS já aparece), `mrSteps` e `mrQuiz` (`data-mr-flow`: telas com fade de ~600 ms; a tela "analisando" roda a barra de `start`% somando `step`% a cada `interval` ms e avança 2 s depois de "Concluído!"; sem JS todas as telas empilham) e `mrCapture` (POST para uma URL configurável; sem URL fica desligado). Todo o JS está em `fx-runtime.ts` (vanilla, sem jQuery/Bootstrap; `FX_VERSION` subiu). O `whatsappFloat` ganhou `layout: pill` (+ `color`, `hoverColor`, `mobileLabel`; CSS `.sb-float-pill` em `styles.ts`: pílula com ícone, círculo de 48px com o texto acima até 600px). Fontes extras (Nunito, Roboto, Poppins, Montserrat, Work Sans, Inter) entram por `RAIZ_EXTRA_FONTS`. Sites sem a variante não mudam.
- Template `marketing-raiz` (`templates/marketing-raiz/`): home (hero, destaques, carrossel + depoimentos, listagem paginada de 9), `/categorias/`, `/blogs/`, `/pesquisa/`, `/links/` (bare), 404, termos e política, arquivo de categoria e post (blocos `sg*`), mais **8 páginas de funil** `bare` (`/plano/`, `/entrar-na-sala/`, `/sala/`, `/historia/`, `/liberacao-de-disponibilidade/`, `/solicitacao-pre-aprovada/`, `/quiz-desafio-fraternidade/`, `/ultimo-passo/`). Os **42 posts** (`posts-data.ts`, gerado da API do WordPress) e as 4 categorias são do original; marca/links em `brand.ts`, imagens em `images.ts` (cópias das originais em WebP, servidas de `https://atlashosting.com.br/marketing-raiz/` = `frontend/public/marketing-raiz/`; nome `AAAA-MM-<arquivo>.webp` por `mediaFile()`), legais em `legal.ts`. **Igual ao original em 1440/820/390 px** (medido lado a lado com Playwright: home, categorias, blogs, arquivo de categoria, post, 404, links e páginas legais): slides do carrossel com arte por tela (`image`/`imageTablet`/`imageMobile`; sem `image` o slide some no computador) e faixa de miniaturas que gira sem fim (cópias com `aria-hidden`), resumos cortados por letras (`summaryChars`, 100 no hero e 200 na grade), 9 posts por página, post sem cartão (coluna 820 + lateral 300, capa com raio 20, texto `#324A6D`), páginas legais com título centralizado e texto `#7A7A7A` sem banner. **O CSS das páginas internas depende do `seguidores`** (veja a variante acima): as correções estão todas no fim de `raiz.ts`, mas mudar seletores `sg-*` pode desalinhar o Marketing Raiz. **As páginas de funil reproduzem só as mecânicas e o visual do original, com textos neutros em `funnel.ts`** (quiz de perfil de vendedor → e-book): o produto, a escassez e a narrativa do funil original e as imagens da série Prison Break **não** foram copiados (placeholders SVG: `IMG.funnelBg` e o banner lateral `IMG.sideBanner` da home), e um teste garante isso. Inventário: `plans/marketingraiz-inventario.md`; imagens: `plans/marketingraiz-imagens.md`. Teste: `marketing-raiz.test.ts`.
- Variante `zyrion` (`theme.variant = "zyrion"`, CSS em `renderer/zyrion.ts`, escopo `.sb-zy`, tokens `--zy-*`): portal de notícias claro/preto medido no zyrionbrazil.com (Elementor); contêiner "boxed" de **1280px** (medido; o prompt original chutava 1140), Inter, breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos em `blocks/zyrion.tsx` (`zyHeader`, `zyDivider`, `zyPostList`, `zyFooter`), `zyrion-home.tsx` (`zyHero`, `zyTrending`, `zyCatBoxes`, `zyOverlayGrid`, `zyCards`, `zyCategoryTiles`, `zyCarousel`, contêineres `zySplit`/`zyStack`/`zyBox`, `zyCategoryMenu`, `zyNewsletter`) e `zyrion-pages.tsx` (`zyArchiveHeader`, `zyArchive`, `zySearch`, `zyPostHead`, `zyShare`, `zyBrand`, `zyMore`, `zyNotFound`, `zyCommunity`, `zyLinkBio`); peças comuns (`zyPosts`, `ZyList`, `ZyCard`, props) em `zyrion-lib.tsx`. Todo bloco de lista lê `site.posts` (categoria, quantidade, `offset`); as seções "curadas" (`wrap`) voltam ao começo quando faltam posts. O cabeçalho é sticky pelo bloco (`top: calc(var(--sb-sticky-top) − altura da faixa preta)`: a faixa preta rola para fora, a barra branca fica); busca em tela cheia e hambúrguer são checkboxes (sem JS; o `fx-runtime` só foca o campo e fecha com Esc). O autor é único e vem do tema (`zyAuthor`, `zyAvatar`; sem campo no painel ainda). Runtimes: `fx-runtime.ts` ganhou data do dia (`[data-sb-today]`), slider do destaque (`[data-zy-slider]`: 5 s, 800 ms, loop com clone, arrastar), carrossel (`[data-zy-car]`: `--zy-per` 3/1, offset 100/24px, setas, pausa no hover, **volta ao início em vez de loop infinito**) e Esc da busca; `nav-runtime.ts` ganhou "carregar mais" (`.zy-more[data-step]` revela `.zy-card[hidden]`) e compartilhar por WhatsApp/Telegram. O "carregar mais" não considera o filtro `?q=` do export estático (a busca usa `step: 0`, mostra tudo). Letreiro (`zy-tick-track`, 80 s linear, pausa no hover) é CSS puro.
- Template `zyrion` (`templates/zyrion/`, "Portal Zyrion"): home, 6 páginas de seção (`/mundo/` … `/esportes/`, divisores por subtema como no original), arquivo de categoria, post com sidebar e "Mais novidades", `/pesquisa/`, 404, `/comunidade/`, `/links/` (bare, fundo em fade CSS puro) e 5 páginas legais. **Marca fictícia** ("Nova Pauta", `brand.ts`) e 53 notícias escritas para o template (`posts.ts`); nada do original foi copiado — `zyrion.test.ts` impede títulos e o nome do original de voltar. Imagens (`images.ts`): placeholders Unsplash, SVG para logo/avatar/favicon; anúncios usam Unsplash porque o `adSlot` recusa `data:`. Entradas do original: `fadeInDown` nos divisores, `fadeInUp` em botões/tiles/rodapé, `zoomIn` na busca (usa `Fx.enterMs`: 1250/750/2000 ms). Diferenças do original: sem comentários, newsletter sem backend (URL configurável; sem ela o formulário fica desabilitado), sem autor/arquivo por data, a grade escura não tem item largo na home (o original tem 3 × 2 iguais), seção "Videos" oculta só com o divisor, carrossel sem loop infinito, o anúncio quadrado da coluna não sobe ao topo no celular. Inventário: `plans/zyrion-inventario.md`; imagens do original: `plans/zyrion-imagens.md`. Teste: `zyrion.test.ts`.
  **Responsivo (conferido contra o original em 820 e 390 px):** o Elementor guarda a proporção das miniaturas como *altura ÷ largura* (cartões 0,8 · plain/arquivo 0,66, no celular o arquivo 0,5 · lista do destaque 0,8 no desktop e 1 no tablet/celular); no CSS isso vira `aspect-ratio` = largura ÷ altura (1,25 · 1,515 · 2), e o campo `ratio` do `zyPostList` continua largura ÷ altura. Blocos de grade não gravam `--zy-cols` inline (o inline vence a regra do tablet/celular): o valor do painel vai em `--zy-cols-d` e o CSS faz `--zy-cols: var(--zy-cols-d, N)`. Regras de tablet/celular ficam só em `tablet`/`mobile`/`tabletX`/`mobileX` (assim valem também sob `.sb-narrow`). Cabeçalho: barra de 102 px/66 px (logo 70/50 px de altura mínima), hambúrguer 36 px antes da busca, painel do menu a 10 px abaixo do botão, ícone vira "X" ao abrir. Anúncios em faixa: 728×90 centralizados (sem gutter no celular, rótulo vazio). Comunidade: no tablet mantém 2 colunas e a tabela de preço vai para baixo (`.zy-price-t`); no celular a tabela volta para a coluna e "Outras comunidades" fica em 1 coluna.
- Variante `holofote` (`theme.variant = "holofote"`, CSS em `renderer/holofote.ts`, escopo `.sb-hf`, tokens `--hf-*`): portal de famosos branco/preto/cinza, layout inspirado no hugogloss.uol.com.br (tema próprio com Bootstrap 4); Roboto. Breakpoints do Bootstrap (576/768/992/1200) escritos como `max-width` em quatro faixas (`lg`/`md`/`sm`/`xs` em `holofote.ts`), cada uma repetida sob `.sb-narrow`; **no quadro estreito do editor valem todas as faixas pequenas** (visual de celular — não há como separar tablet de celular). Blocos em `blocks/holofote.tsx` (`hfHeader`, `hfAdStrip`, `hfFeatured`, `hfLatest`, `hfPostList`, contêineres `hfSplit`/`hfStack`, `hfFooter`), `blocks/holofote-pages.tsx` (`hfPostHead`, `hfResume`, `hfPostBody`, `hfReadAlso`, `hfFollow`, `hfTags`, `hfShare`, `hfSidebar`, `hfResultsHead`, `hfNewsletter`, `hfPageTitle`, `hfContactForm`, `hfNotFound`) e peças comuns em `blocks/holofote-lib.tsx` (cartão, item da lista, `HfAd`, datas; reaproveita `zyPosts`/`str`/`int` do `zyrion-lib`). O cabeçalho é sticky pelo próprio bloco (`.sb>.sb-block[data-block-type=hfHeader]` com `top: var(--sb-sticky-top)`); o menu lateral e a busca deslizante são checkboxes (`#sb-burger`, `#hf-search`) e o menu lateral aparece sempre que o hambúrguer aparece (<992px; o original só o tinha no celular). A barra do UOL do original não foi reproduzida. Anúncios reaproveitam o `AdBox`/`adSlot` (tamanhos 728×90, 300×250, 300×600 e 320×50 no celular saem do CSS da variante, não do `adSlot`). Runtimes: `nav-runtime.ts` (**`__sbNav` = 6**) ganhou o modal de compartilhar (`[data-hf-share]` abre o `.hf-modal` do rodapé, preenchido com título/URL do cartão; fecha com ×, clique fora e Esc, com foco preso), o "Veja mais" (`.hf-more[data-step]` revela os próximos cartões já renderizados e some no fim) e o arrastar do menu lateral para a esquerda para fechar; `fx-runtime.ts` (**`FX_VERSION` = 9**) troca a data absoluta de `[data-hf-ago]` por "há N horas/dias"; `exportStatic.tsx` preenche `[data-hf-q]` com o `?q=` (resultados). No editor (`mode="edit"`) o "Veja mais" mostra todos os cartões e o menu/modal ficam fechados.
- Template `holofote` (`templates/holofote/`, "Holofote — Portal de Famosos"): home (destaques 1+4, grade com anúncios intercalados e "Veja mais"), 7 categorias do menu (Música, Filmes, TV, Famosos, Premiações, Buzz, Entrevistas) mais Novelas e Brasil, `categoryLayout` (cabeçalho escuro, destaques com véu no hover, grade + lista com rolagem), `postLayout` (resumo expansível, anúncios no corpo, "Leia também", tags, navegação, barra lateral com 300×600 fixo), `/pesquisa/` e `/tag/` (mesmo layout de resultados), `/sobre/`, `/contato/`, `/privacidade/`, `/termos/` e 404. **Marca fictícia** ("Holofote", `brand.ts`) e 46 notícias com personagens inventados (`posts.ts`); nada do original foi copiado — `holofote.test.ts` impede manchetes, marca, domínio e nomes de celebridades/emissoras reais de voltarem. Imagens (`images.ts`): placeholders Unsplash; logo/favicon em SVG gerado; os anúncios de exemplo ficam em `theme.adsConfig`. Textos legais reaproveitam `templates/zyrion/legal.ts`. Diferenças do original: a busca lista as matérias (o original empilha o texto inteiro), sem `user-select:none` no texto da matéria (atrapalha acessibilidade), sem barra do UOL, "Veja mais" sem AJAX (revela cartões já renderizados), sem paginação numerada nos resultados (mostra todos), tags do post são derivadas (categoria + palavras do título) e abrem `/tag/?q=…` porque o modelo não tem tags, "Atualizado em" é a publicação + 35 min (o modelo não guarda atualização), autor sorteado de uma lista por post (o modelo não tem autor), "Ler resumo" é `<details>` sem animação de altura, formulários de contato/newsletter sem backend (URL configurável; sem ela ficam desligados) e itálico sintetizado (só os pesos normais do Roboto são carregados). Rodapé (`hfFooter`): cada coluna tem `source` — `"categories"` lista `site.categories` (várias colunas assim dividem a lista em ordem, `footColumns`; coluna vazia some), `"links"` usa o texto. Sem `source` (sites gravados antes), a coluna é automática quando todos os links são `/category/…`, para os rodapés publicados com as categorias do modelo acompanharem as do site. Teste: `holofote.test.ts`.
- Variante `diario` (`theme.variant = "diario"`, CSS em `renderer/diario.ts`, escopo `.sb-dd`, tokens `--dd-*`; `accent` = roxo `#5608E0`): blog pessoal branco e roxo, layout e medidas inspirados num tema de blog comercial (demo "MyDiary", Bootstrap 4) — **nenhum CSS, JS, imagem, texto ou marca dele foi copiado**; o CSS é escrito a partir das medidas. Fontes fixas da variante (`DIARIO_EXTRA_FONTS`): Poppins, Playfair Display 900 (logo e nome ao fundo) e Lora (corpo do post; `FONT_ITALIC` pede o itálico real só dela, e `FONT_WEIGHTS` ganhou Playfair Display e Lora, que não têm os pesos 300). Breakpoints do Bootstrap (576/768/992/1200) como `max-width`, repetidos sob `.sb-narrow`. Blocos em `blocks/diario.tsx` (`ddHeader` — faixa da autora `home`/`compact`/`auto` + barra do menu sticky por `top` negativo igual à altura fixa da faixa + mega-menu em CSS puro (`:hover`/`:focus-within`, 4 posts por aba, vindos do site) + busca por checkbox `#dd-search` + gaveta `#sb-burger`; `ddFeatured` mosaico 1+3 → 3+1 no tablet → empilhado no celular; `ddMasonry` com `column-count` 4/3/2/1 (a ordem do HTML é a de leitura; na tela lê-se por coluna), cartões alternados, "carregar mais" que **reaproveita** o contrato `.sg-grid-wrap[data-step]` + `.sg-more` + `[data-sg-hide]` do `fx-runtime`; `ddPhotoStrip` letreiro CSS puro duplicando a lista; `ddFooter`; `ddSubscribe` com **popover nativo** (`popovertarget`: Esc e clique fora fecham, sem JS)), `blocks/diario-pages.tsx` (`ddSplit`, `ddStack`, `ddCategoryHead`, `ddResultsHead`, `ddPageTitle`, `ddPostHead`, `ddPostBody`, `ddPostFoot`, `ddAuthorBox`, `ddSidebar`, `ddAbout`, `ddContactForm`, `ddNotFound`) e `blocks/diario-lib.tsx`. O voltar ao topo é o `scrollTop` genérico. O corpo do post e o sobre usam mini-markdown no bloco `text` (`## subtítulo`, `- item`, `> citação — autor`). `fx-runtime.ts` (**`FX_VERSION` = 17**) ganhou `.dd-share` (monta os links de compartilhar com o endereço absoluto ao passar o mouse/focar) e `form[data-dd-form]` (sem `action`, mostra o sucesso sem enviar nada). A busca reaproveita o filtro `.sb-post-card` e o `[data-hf-q]` do `exportStatic`.
- Template `diario-aberto` (`templates/diario-aberto/`, "Diário Aberto — Blog Pessoal"): home (mosaico, masonry de 15 em 15, faixa de fotos), arquivo de categoria e post com barra lateral, `/pesquisa/`, `/sobre/`, `/contato/`, legais (reaproveitam `zyrion/legal.ts`) e 404; **marca fictícia** ("Diário Aberto", autora Clara Monteiro, `brand.ts`) e 30 posts escritos para o template em 5 categorias (`posts.ts`); imagens Unsplash (`images.ts`, retrato da autora é placeholder); logo em texto Playfair. Diferenças da referência: sem métricas de curtidas/visualizações (eram números fixos), menu numa linha só e de altura fixa, mosaico do celular sem deslocamento, sem loja, sem comentários, sem tela de carregamento, Google+ trocado por WhatsApp, mega-menu sem carrossel, faixa de fotos abre a foto grande/link (sem lightbox), "Último vlog" escondido sem vídeos, primeira letra do título com `float` (o `display:block` do original não é confiável em `::first-letter`). Pendências: imagens no Unsplash, newsletter/contato sem backend (informe a URL de envio), itens **[medir]** do prompt (`plans/diario-prompt.md`) não conferidos lado a lado com a demo. Teste: `diario-aberto.test.ts`.
- Variante `pousada` (`theme.variant = "pousada"`, CSS em `renderer/pousada.ts`, escopo `.sb-vv`, tokens extras `blueDark`, `blue900`, `blueGlow`, `green`, `green900`, `greenLight`, `cardBlue`, `cardGreen`, `expGreen`, `dark`, `sky`; o azul `#2A8ECC` é `accent`): landing de uma página de pousada e camping medida no CSS renderizado de uma pousada real (Next.js + styled-components, `:root{font-size:10px}`, então 1rem = 10px lá e tudo aqui é px), 1440/1024/820/700/390, claro e escuro. **Nenhum texto, foto, marca, contato, URL ou ID do original foi copiado** (`pousada-vereda-viva.test.ts` impede que voltem). Fontes fixas (`POUSADA_EXTRA_FONTS`): Josefin Sans (entrou em `SITE_FONTS`, pesos 400–700) e Fira Sans. Breakpoints do original (1280, 1100, 930, 892, 840, 800/600, 768, 700, 600, 425, 375) repetidos sob `.sb-narrow` (quadro estreito = visual de celular; a faixa 600–800 do cartão horizontal dos quartos não vale no quadro). Blocos em `blocks/pousada.tsx` (prefixo `vv`: `vvNav`, `vvHero`, `vvStory`, `vvRooms`, `vvExperiences`, `vvValues`, `vvVisit`, `vvFooter`, `vvFloat`, `vvPageTitle`, `vvNotFound`) e peças comuns em `blocks/pousada-lib.tsx` (ícones SVG próprios, leitura das configurações globais, `Gallery`). **Configurações globais ficam em `site.theme`** (`bookUrl`, `whatsapp`, `waMessage`, `contactEmail`, `phone`, `mapAddress`, `darkMode`), listadas em `VARIANT_TOKENS.pousada`; para isso `VariantToken` ganhou o tipo `select` (com `options`; o Inspector e `editar_tema` o respeitam). Reserva: URL do item > `bookUrl` > WhatsApp com "Olá! Gostaria de fazer uma reserva." > âncora `#visite` (nunca `#` morto). **Modo escuro**: com `darkMode !== "no"` o CSS ganha `@media (prefers-color-scheme: dark)` dentro de `.sb-vv`; os papéis que mudam (`--vv-page`, `--vv-ink`, `--vv-sky`) são definidos no CSS e não em `style` inline (o inline venceria a media query). O editor **não** tem botão de pré-visualização claro/escuro (não existia o padrão). Menu: `position:sticky` num bloco de altura 0 (sobrepõe o hero, funciona no editor); abaixo de 892px vira botão verde quadrado + gaveta pela direita (`#sb-burger`, com botão de fechar; o `fx-runtime` fecha ao clicar num link e no Esc). **Modal de fotos**: um `popover` nativo por quarto/experiência (Esc, clique fora, foco volta ao botão, funciona sem JS mostrando a 1ª foto); o `fx-runtime` (**`FX_VERSION` = 19**, `[data-vv-gal]`) liga setas, miniaturas em grupos de 4, ← →, e no celular o botão de tela cheia (`cover` ↔ `contain`); no editor aparece aberto só com "Mostrar o modal … no editor". O ano do rodapé (`[data-vv-year]`) é atualizado pelo navegador. **Extensão do `SiCar`**: prop `autoplay` (padrão `true`; com `false` emite `data-autoplay="0"` e o `fx-runtime` não troca sozinho, nos dois modos); sem a prop o HTML dos outros templates é idêntico. O hero usa `transition="fade"`, setas dentro e autoplay de 6 s (prop `seconds`; a referência não tem autoplay). Template `pousada-vereda-viva` (`templates/pousada-vereda-viva/`, "Vereda Viva — Pousada e Camping", tags "Landing" e "Viagens", porque "Turismo" não existe): home, `/privacidade/`, `/termos/` (textos próprios em `legal.ts`, com reservas e dados de hóspedes) e 404; marca fictícia em `brand.ts`, fotos Unsplash em `images.ts` (IDs conferidos), logo/favicon/ilustrações em SVG gerado. Diferenças da referência: marca, textos, fotos e contatos próprios; **um só número de WhatsApp** (a referência usa dois, um com 9 a menos); links mortos removidos (item "Eventos" do menu, Facebook, e-mail e telefone sem valor, "Ver Eventos" sem URL); "Reservar" é `<a href>` focável e entra na gaveta; linha do tempo responsiva por CSS (a referência decide pelo `screen.width` no `onload`) e com fonte única; texto das experiências sem `justify`; `scroll-margin-top` nas âncoras (menu fixo cobria as seções); modal das experiências sem "Reservar"; botão flutuante é o bloco próprio `vvFloat` (e não `whatsappFloat`) para ler o mesmo número do tema; sem botão de tela cheia no hero do celular; `--blue-100` sem o bug do `;` faltando. Itens **[medir]** do prompt (`plans/pousada-prompt.md`) não foram conferidos lado a lado com a referência: largura da gaveta (60%), espaçamento dos links da gaveta, altura da barra no celular (80px), altura da foto do cartão (195px), proporção/ tamanho do modal (450×600), `margin-top` da grade de experiências (usei 60px), largura das ilustrações (240px), cor final de "Venha nos visitar" e breakpoints do rodapé (840/425). Teste: `pousada-vereda-viva.test.ts`.
- Variante `sorveteria` (`theme.variant = "sorveteria"`, CSS em `renderer/sorveteria.ts`, escopo `.sb-fr`, tokens `accent` = azul `#0012FF`, `blueLight`, `blueDark`, `yellow`, `yellowDark`, `yellowSoft`, `cyan`, `red`; `fg` = texto) e template `sorveteria-frescor` (`templates/sorveteria-frescor/`, "Frescor — Sorveteria, Açaí e Pizza", tags "Landing" e "Restaurante"): home (hero em slides, cartões de pedido, "Fale com a gente"), `/historia/` (faixa, texto com fotos, linha do tempo), `/privacidade/`, `/termos/` (`legal.ts`, próprios) e 404. **De onde veio o layout**: o site de uma rede real de sorveterias, açaí e pizzaria (CSS curto lido inteiro; screenshots em 1440, 1024 e 390). **Nenhum nome, logo, mascote, foto, endereço, telefone, link ou texto dele foi copiado**: marca fictícia ("Frescor", `brand.ts`), logotipo em SVG gerado (contorno da fonte Luckiest Guy, OFL, mais um floco de neve), mascote do clube (picolé com rosto) em SVG próprio, fotos Unsplash (`images.ts`), 3 unidades de exemplo ("Rua Exemplo, 100", telefone `5500000000000`); `sorveteria-frescor.test.ts` impede que marca, pessoas, telefones, endereços e URLs da referência voltem. Fontes fixas (`SORVETERIA_EXTRA_FONTS`): Luckiest Guy (só 400, entrou em `SITE_FONTS`) e Outfit (400/600/800/900). Breakpoints (1200, 992, 768, 480) repetidos sob `.sb-narrow`. Blocos em `blocks/sorveteria.tsx` (prefixo `fr`: `frHeader`, `frHero`, `frOrderCards`, `frContact`, `frFooter`, `frHistoryHero`, `frStory`, `frTimeline`, `frNotFound`) e peças comuns em `blocks/sorveteria-lib.tsx`. **Unidades**: lista única `units` do bloco `frFooter` (nome, endereço, bairro, cidade, telefone, dias, abre, fecha, horário por extenso); `getUnits(ctx)` a lê para os cartões (campo "Nº da unidade"), o seletor, as colunas do rodapé e o JSON-LD. **JSON-LD**: um `IceCreamShop` por unidade (nome, telefone, endereço, `openingHoursSpecification`), gerado das props no rodapé; **sem `FAQPage`** (a referência declarava 5 perguntas que não aparecem na página, o que o Google proíbe; só gere `FAQPage` junto de uma seção de perguntas visível). **Status de horário**: `[data-fr-hours]` no rodapé; `FR_STATUS_JS` (em `renderer/sorveteria.ts`, a mesma função que o teste executa) calcula "Aberto agora" / "Abre em X min" (na última hora antes de abrir, pisca) / "Fechado agora" pelo `Intl.DateTimeFormat` no **fuso da loja** (`theme.timezone`, padrão `America/Sao_Paulo`; nome inválido volta ao padrão) e atualiza a cada minuto; horário que fecha depois da meia-noite vale na madrugada do dia seguinte; sem JS ou no editor só aparece o horário por extenso. A referência calculava em Brasília (UTC−3) para uma loja em UTC−5 e mostrava "aberto" duas horas antes de abrir. **Fale com a gente**: `<select>` + um `<a href="https://wa.me/…">` por unidade, mostrado pelo `fx-runtime` (`[data-fr-contact]`) quando a unidade é escolhida; sem JS o seletor some, mas no editor aparece com todos os botões. Mensagem em `theme.waMessage` (`{marca}` e `{unidade}`); a referência tinha dois scripts montando mensagens diferentes. **Hero**: `SiCar` com `transition="fade"`, 800 ms, autoplay de 5 s que não para ao interagir (`pause={false}`), bolinhas em pílula acima da onda; o `<h1>` é visualmente oculto (a referência não tinha `<h1>`); o produto entra com quique e flutua em 3D e a fumaça (opção por slide, ligada na pizza) é CSS, parada no editor e com `prefers-reduced-motion`; "Cor da onda do pé" (vazio = azul) deixa a onda contínua com a seção seguinte. **Cartões**: botão do WhatsApp (verde, com ícone) só quando a URL é `wa.me` ou `api.whatsapp.com` (a referência pintava de verde um link de delivery); botão sem URL não aparece (o "Pedir no iFood" vem sem URL); todas as unidades têm cartão (a referência esquecia a 3ª); com 5 cartões o último ocupa as 2 colunas. **Hover `tilt` (genérico, `model/fx.ts`)**: "Inclinar (3D)" em `HOVER_EFFECTS`, com `tiltMax` (1–20°, padrão 8) e `tiltGlare` (reflexo de até 15%); implementado no `fx-runtime` (**`FX_VERSION` = 21**) sem biblioteca, só com `(hover: hover) and (pointer: fine)` e sem `prefers-reduced-motion`, e **não gera CSS** (templates que não o usam têm `data-fx` e CSS idênticos; só o texto do script inline mudou, como a cada versão). Menu: pílulas, página atual marcada pela rota de verdade (a referência fixava "Nossa História" no celular), "Contato" também no desktop, logo leva a `/`; abaixo de 768px o menu é uma tela cheia azul (`#sb-burger`, fecha no X, no fundo, num link e no Esc, e a página não rola enquanto aberto). Botão flutuante: o `whatsappFloat` existente no rodapé do site (apague para desligar). A linha do tempo da referência usava uma variável de cor inexistente e ficava sem fundo: aqui `yellowSoft` (`#FFF9C4`). Textos corrigidos: "comunidade.." (dois pontos) e o `>` solto abaixo da grade. Itens **[medir]** do prompt (`plans/sorveteria-prompt.md`) não conferidos lado a lado com a referência: largura exata da onda da história (usei uma curva simples própria), proporção das fotos da galeria (1ª em 2/1,2 e as outras quadradas, como no prompt), borda amarela de 4px dos anos, posição das bolinhas no celular (72px do pé, acima da onda) e altura do hero no celular (75vh). Fotos: o Unsplash não tem recortes bons de produto, então entram quadradas com cantos arredondados e sombra. Teste: `sorveteria-frescor.test.ts`.
- Variante e template `igreja` (`theme.variant = "igreja"`, CSS em `renderer/igreja.ts`, escopo `.sb-cv`; blocos `cv*` em `blocks/igreja.tsx` e `blocks/igreja-pages.tsx`, peças comuns em `blocks/igreja-lib.tsx`; template `igreja-comunidade-viva`, "Comunidade Viva — Igreja", tags "Institucional" e "Igreja"): site de igreja em cinza claro (`bg #DFDFDF`) com azul-petróleo (`accent #1E6687`) e roxo (token `purple`). **De onde veio o layout:** medido (Playwright/`getComputedStyle`/CSS do Elementor, 1440/1024/390, depois de interagir com a página por causa do "Guest Mode" do LiteSpeed) no site de uma igreja real; **nenhuma marca, pessoa, texto, foto, endereço, telefone, ID de vídeo ou arquivo do original foi copiado** (marca fictícia "Comunidade Viva" em `brand.ts`, fotos Unsplash em `images.ts`, logos em SVG gerado, textos próprios, bairros e endereços genéricos). `igreja-comunidade-viva.test.ts` tem a lista anticópia. Fontes: Poppins em tudo e Roboto só no botão "Ver mais" (`IGREJA_EXTRA_FONTS`; a referência cai na fonte do sistema em vários textos, aqui não). Breakpoints 1024 e 767 repetidos sob `.sb-narrow`. **Hero montado em CSS** (a referência usa uma imagem pronta): a foto é um `clip-path` em paralelogramo (`--cv-off`), as faixas são `skewX(-8.5deg)` com `transform-origin` no pé e o círculo é uma borda de 1px, então a foto é trocável no editor; no celular a foto vira fundo em tela cheia com degradê para branco e o vídeo desce para o "Explore". **Largura:** nada passa de 100% (a referência tinha rolagem lateral de 1541px em 1440: marca d'água com 104% e bloco com 117%); a marca d'água usa `overflow:hidden` e o hero `overflow:clip`. **Estrutura:** `cvNav` fica em `site.header` (na home e no celular é sobreposto à foto via `.is-home`), `cvHero` só na home, e Explore + banner + rodapé ficam em `site.footer` (uma edição vale para o site todo; `cvExplore.hideOn` lista os endereços em que ele some, padrão privacidade, termos e 404; no editor sempre aparece). A referência tem dois menus verticais quase iguais; aqui é **um menu só** (`site.menu`) usado na gaveta e, pelos nomes em `shortcuts`, nos atalhos. Gaveta por checkbox `#sb-burger` (fecha ao clicar num link, pelo `fx-runtime`); submenu de redes abre no hover (CSS), no clique e no foco, e fecha com Esc e clique fora (`[data-cv-soc]` no `fx-runtime`). **Abas sem JS** (agenda e localização, `Tabs` em `igreja-lib.tsx`): rádios `:checked` + `~` mostram o painel e marcam a aba (CSS gerado para até 10 e 6 abas), as setas ← → são as do próprio rádio, e a aba é `role="tab"` com `tablist`/`tabpanel`; o `fx-runtime` (`[data-cv-tabs]`) só mantém o `aria-selected`. **Células:** cada bairro abre um `popover` nativo (Esc e clique fora fecham) com líder, horário, endereço e WhatsApp ("Olá! Quero participar da célula do bairro X."); a opção "mostrar o 1º aberto" desenha o detalhe estático no editor. **Localização:** mapa por iframe do Google (`frameProps`, `title`, `loading="lazy"`), abas por `group` da sede e um JSON-LD `Church` por sede. **Configurações globais** ficam em `site.theme` (`churchName`, `leaderName`, `welcomeVideo`, `podcastUrl`, `appStoreUrl`, `playStoreUrl`, `showApp`, `contactEmail`, `phone`, `whatsapp`, `address`) e em `VARIANT_TOKENS.igreja`. **Diferenças da referência (e por quê):** marca, pessoas, textos, imagens e links próprios; hero em CSS em vez de imagem pronta; selos de nota "Gostaram 9.2/Pontuação 8.7" (números sem fonte, com link `#`) **desligados por padrão**; selos das lojas e podcast **só aparecem com URL** (padrão: lojas vazias); rolagem lateral corrigida; `<h1>` na home (o nome da igreja, no logo horizontal e como texto no celular); fonte única; um menu só; e-mail, telefone e endereço do rodapé clicáveis (`mailto:`, `tel:`, Google Maps); o texto do vídeo no celular abre o vídeo (na referência levava ao Spotify); textos à esquerda, não justificados; mockup de app de transporte da página de localização trocado por foto da fachada; login do BuddyPress fora; `FX_VERSION` 22 (`[data-cv-*]`). O vídeo de boas-vindas padrão é um filme livre do Blender, só para o popup funcionar na demonstração. **Não conferido na referência (marcado [medir] no plano, ficou com valor estimado):** inclinação exata do paralelogramo (usei ~8,5°, não 20°), roxo `#5A1FD1`, cor do círculo "Escute agora", altura/raio do hero no tablet, cores da barra de abas e o que o botão de bairro faz no original.
- Variante e template `saut` (`theme.variant = "saut"`, CSS em `renderer/saut.ts`, escopo `.sb-sa`; `blocks/saut.tsx` + `saut-lib.tsx`, prefixo `sa`; `templates/saut-marketing/`, "SAUT — Agência de Marketing e Tecnologia", tags Landing e Marketing): home de uma página (hero com 3 cartões de métricas, 8 logos, Sobre, Serviços escuro, Como funciona em 5 passos, Por que escolher, 2 cases, Impacto, CTA, faixa verde e rodapé), `/privacidade/`, `/termos/` (`legal.ts` próprio, modelo LGPD) e 404. Medido no sautmarketing.com (WordPress + Elementor 4.4 + ElementsKit, tema Hello Elementor; breakpoints 1024/767 repetidos sob `.sb-narrow`; o kit tem um a mais em 1280 que o builder não repete). **Origem e o que foi trocado:** o site da SAUT foi montado sobre um kit comercial de Elementor ("Pitwo"), cuja licença não cobre redistribuir em builder. Ficam (link direto em `UPLOADS`, `templates/saut-marketing/images.ts`): textos em português, logos, capa e as imagens que a SAUT produziu (`ChatGPT-Image-*`, `banner-site`). Saíram: fotos de pessoas do kit (Unsplash), avatares (Unsplash/iniciais), ícones de raio/escudo (SVG), padrões de pontos (`radial-gradient`, classe `.sa-dots`), grade de quadrados do cartão de leads (CSS grid), a imagem do serviço 03 (tinha o "G" do Google), os logos de clientes de terceiros (8 wordmarks fictícios em SVG) e a seção de depoimentos oculta, em inglês. O teste `saut-marketing.test.ts` barra o retorno desses nomes. Tokens extras: `ink`, `lime`, `green`, `orange`, `sky`, `sky2`, `gray`, `line`, `teal` (só o 95%) mais as props globais `whatsappUrl`, `contactEmail` e `instagramUrl`; o azul é `accent`. Fontes: Inter Tight (400–800) e Newsreader (500–600, só o h1 do hero), entraram em `SITE_FONTS`/`FONT_WEIGHTS` e `SAUT_EXTRA_FONTS`. Contadores: `Count` (`saut-lib.tsx`) gera `data-sb-count` com `data-sep="."`/`data-dsep=","` (1.220, 96,8); o `fx-runtime` (FX_VERSION 20) também fecha a gaveta ao clicar num link e põe o ano de `[data-sa-year]`. Entradas: `Block.fx` (`fadeInUp` nos títulos, `each`+`stagger` 80 ms nas grades). **Diferenças para a referência:** cabeçalho com menu em âncoras e botão (o original esconde o menu nos 3 tamanhos e tem 198px só para o logo; aqui ~96px), botões "Fale com a SAUT" no hero, no CTA e na faixa, links do rodapé funcionando (no original todos são `#`), ícones SVG nos passos (no original as pílulas verdes saem vazias), etiqueta "12+" sobre a foto, rolagem lateral do celular corrigida (a referência tinha 438px em 390px), textos corrigidos ("1.220", "96,8%", "18 mi+", "Mídia", "Todos os direitos reservados", a vírgula de "capacidade, não") e o `<title>` "Marketing, tecnologia e estratégia — SAUT Marketing". Para trocar logos de clientes ou o WhatsApp, veja `ai/guide.ts` (Template SAUT).
- Variante e template `fundacao` (`theme.variant = "fundacao"`, CSS em `renderer/fundacao.ts`, escopo `.sb-sv`; `blocks/fundacao.tsx` + `fundacao-pages.tsx` + `fundacao-lib.tsx` + `fundacao-shapes.ts`, prefixo `sv`; `templates/fundacao-semente-viva/`, "Semente Viva — Fundação / ONG", tags Institucional e ONG — "ONG" é tag nova, as tags da galeria vêm dos templates): site de uma fundação em branco e verde com home (hero com 5 fotos em fade, 4 áreas em cartões sobre o hero, "quem somos" com fotos em círculo, faixa "Seja um colaborador", 3 últimas notícias em coverflow, projetos com vídeo), `/quem-somos/` (com mapa e equipe), `/como-atuamos/` (abas por área + tabela de atividades), `/doacao/` (PIX), `/noticias/` (posts do site; o `?q=` da busca do cabeçalho filtra), `/galeria/`, `/contato/`, `/privacidade/`, `/termos/` e 404; 6 posts em 5 categorias, `postLayout` e `categoryLayout` próprios. **De onde veio o layout:** uma fundação real (WordPress + Elementor + Pro Elements sobre um tema comercial); medidas do CSS e do `getComputedStyle` em 1440, 1024 e 390. **Nada copiado:** marca ("Fundação Semente Viva", `brand.ts`, logo e favicon em SVG gerado), pessoas, CNPJ (`00.000.000/0001-00`), PIX (chave de exemplo), contatos, redes, textos e fotos (Unsplash, `images.ts`) são próprios; do tema comercial **nada** — as sobras da demo dele (painel lateral oculto com texto e contato de uma agência, mapa-múndi, ícones, "shapes") ficaram de fora e as formas orgânicas são desenhadas em código (`fundacao-shapes.ts`: curvas Catmull-Rom com semente fixa; usadas como fundo dos cartões, faixas, rodapé, rótulo da foto e `mask-image` da foto da doação). `fundacao-semente-viva.test.ts` impede que marca, pessoas, documentos, contatos e essas sobras voltem. Fontes fixas (`FUNDACAO_EXTRA_FONTS`): Red Hat Display, Red Hat Text e Montserrat (só o título do hero). Tokens: `accent` = verde `#007E08`, `fg`/`muted`, extras `greenDark`, `greenBright`, `greenBg`, `greenFooter`, `cyan`, `soft`, `crumb`. **Dados da fundação em `site.theme`** (listados em `VARIANT_TOKENS.fundacao`, "Página inteira" no editor): `cnpj`, `address`, `contactEmail`, `phone`, `whatsapp`, `hours` e o PIX (`pixKeyType`, `pixKey`, `pixReceiver`, `pixCity`, `pixId`, `pixQr`); cabeçalho, rodapé, contato, mapa e doação leem tudo de lá (`org()` em `fundacao-lib.tsx`), então há **um endereço só** (a referência tinha dois, "Isaura Parente" e "Estação Experimental"). Breakpoints 1024/767 repetidos sob `.sb-narrow`. **Blocos:** `svHeader` (barra verde do topo só em desktop/tablet; barra branca de 141px com sublinhado no item ativo e hover que cresce do centro; **fixa de 80px depois de 200px de rolagem** — classe `is-stuck` posta pelo `fx-runtime`; busca = checkbox `#sv-search` + `<form method="get">` para `/noticias/`; abaixo de 1024px o menu vira gaveta `#sb-burger`), `svHero` (`SiCar transition="fade"`, 500 ms a cada 5 s, véu, `<h1>`, 2 botões; título com `clamp(28px,7vw,45px)` para não vazar no celular; "futuro próspero" virou "futuro melhor"), `svAreas`, `svAbout` (círculo com `overflow:hidden` — a referência cortava a foto no deslize —, setas dentro, bolinhas, rótulo em blob), `svDonateBand` (o cartão sobe 180px sobre a seção de cima: `.sv-band` é `display:flow-root` para a margem negativa não colapsar; no celular 90px), `svSocialCarousel` (notícias ou redes), `svProjects` (mapa pontilhado em CSS, 6 fotos redondas flutuando ±8px, play com 2 anéis pulsando que abre `[data-sb-video]`), `svFooter` (logo claro — o da referência tinha o nome em cinza-escuro sobre o verde —, CNPJ, `mailto:`/`tel:`, ano automático `[data-sv-year]`), `svPageHero`, `svTeam`, `svHowWeWork`, `svDonate`, `svPix`, `svNews`, `svPostBody`, `svAlbums`, `svContact`, `svMap`, `svNotFound`. Cada bloco comenta a ordem dos filhos de que `Block.fx` depende. Partículas: 12 pontos em CSS puro (`.sv-parts`, dois pseudo-elementos com 6 `radial-gradient` e `@keyframes` lentos; prop liga/desliga por seção; paradas com movimento reduzido). **`SiCar effect="coverflow"`** (extensão genérica, `blocks/sim-lib.tsx`): implica `transition="fade"` (slides empilhados), o HTML já sai com `data-effect="coverflow"` e as classes `on`/`is-prev`/`is-next` (vale sem JS) e o ramo `data-fade` do `fx-runtime` só troca essas classes; o CSS fica em `renderer/coverflow.ts` (`coverflowCss`), **não** no `styles.ts`, e a variante que quiser o efeito o inclui (a `fundacao` faz) — assim o HTML exportado dos templates que não o usam não muda (o teste confere). A largura do slide central é a variável `--cf-w` (padrão 36%). **`svPix` e o payload BR Code:** o bloco mostra o QR (imagem enviada pelo cliente, `theme.pixQr`), a chave, o tipo, o recebedor, o código da transferência e o botão "Copiar chave" (`[data-sv-copy]`: Clipboard API, com campo temporário como alternativa; "Copiada!" por 2,2 s; sem JS a chave fica selecionável). O "PIX copia e cola" é gerado em `pixPayload()` (`fundacao-lib.tsx`, puro): formato `000201`, conta `br.gov.bcb.pix` + chave, categoria `0000`, moeda `986`, país `BR`, nome (≤ 25 caracteres) e cidade (≤ 15), sem acentos, identificador (`***` se vazio) e **CRC16-CCITT** (poli 0x1021, início 0xFFFF; testado com o valor de verificação `29B1` de "123456789" e com um payload de referência cujo CRC foi calculado de forma independente). O builder não tem gerador de QR e gerar a imagem sem biblioteca não foi feito: a imagem do QR é enviada pelo cliente. O QR de exemplo é um SVG gerado com a marca d'água "EXEMPLO" (não lê como QR) e, no editor, o bloco mostra o aviso "chave PIX de exemplo" enquanto a chave for a de exemplo (só no canvas). Layout `popup` usa o `popover` nativo (`id="sv-pix-pop"`; o botão "Quero doar" do `svDonate` tem `popovertarget`; Esc e clique fora fecham, sem JS) e "Mostrar o popup aberto no editor" o desenha como cartão. **Abas** do "Como atuamos": radios nativos + `role="tablist"/"tab"/"tabpanel"` (as setas ← → já trocam de aba, sem JS; o runtime só sincroniza `aria-selected`). **Runtime** (`fx-runtime.ts`, `FX_VERSION` = 23): fecha a gaveta ao clicar num link e com Esc, foco no campo de busca, cabeçalho fixo, copiar PIX, `aria-selected` das abas, ano do rodapé e as classes do coverflow. **Contato:** `svContact` (o `hfContactForm` do Holofote tem o CSS preso a `.sb-hf`, então o bloco foi refeito com o mesmo contrato: `actionUrl` configurável; sem a URL o formulário abre o programa de e-mail do visitante via `mailto:`, e o editor avisa que o site não tem backend). **Diferenças para a referência:** marca, pessoas, documentos, textos, imagens e contatos próprios; nada do tema comercial e o painel da demo removido; menu com rótulos certos ("Como atuamos" no topo e no rodapé; a referência tinha "AGENDA") e nenhum link `#`; um endereço só; hero com `<h1>`, dois botões (a referência não tinha) e título que cabe no celular; **notícias de verdade (posts do site) no lugar do carrossel de logos de redes** (volta às redes trocando "O que o carrossel mostra"); logo do rodapé legível; botão "Quero doar" empilhado abaixo do título e verde (na referência ficava sobreposto e cinza); PIX de exemplo com aviso; contato com `mailto:` e `tel:` clicáveis; partículas em CSS no lugar do `particles.js`; carrossel em círculo sem o corte da foto no deslize; `alt` em todas as imagens (a referência tinha 12 sem); `html lang="pt-BR"` com `<title>` e meta description próprios. Itens **[medir]** do prompt (`plans/fundacao-prompt.md`) conferidos no site renderizado só em parte, sem a referência aberta lado a lado: usei os valores do prompt (cor `#007E08` do verde dos títulos em vez de `#1E7A06`, sombra do botão `#007E0840`, raio de 12px dos cartões, véu de 35% do hero, ciano `#7EE3F0`, cor `#7B8CFF` da trilha, 80svh do hero no celular). Imagens são placeholders do Unsplash (trocar em `images.ts` ou no editor). A paginação numerada das notícias não existe (`limit` mostra até N, padrão 12) e a galeria só abre links externos (sem lightbox).
- Variante `sim` (`theme.variant = "sim"`, CSS em `renderer/sim.ts`, escopo `.sb-si`, fontes Anek Devanagari/Roboto no tema e Poppins/DM Sans fixas da variante em `SIM_EXTRA_FONTS`): medidas do simintermediacoes.com (Astra + Elementor + ElementsKit), conferidas no CSS do Elementor (`wp-content/uploads/elementor/css/post-*.css`) e do Astra. Atenção: o Astra encolhe a raiz para 91,2 % até 921 px, então as medidas em `em` ficam menores no tablet/celular (a variante faz `font-size: 14.592px` aí). Breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `si*` em `blocks/sim.tsx` (`siHeader`: não sticky, logo grande com compensação vertical por props, menu à direita com hover roxo e, abaixo de 1024px, painel branco **que desliza da esquerda** (1,5 s ao abrir, como o `off-canvas` do Elementor) por checkbox `#sb-burger` — o `fx-runtime` fecha com Esc e o `nav-runtime` ao clicar num link; `siHero` com selo, botão e **botão de vídeo pulsante** (`VideoButton`: `glow-ripple` do ElementsKit em CSS, abre o `[data-sb-video]`); `siOrbit`; `siGradientTitle`; `siAbout` (divisor `curve` do Elementor em SVG); `siLogos`; `siServices` (também usado como cartões de produto, com botão e vídeo por cartão); `siCta`; `siTestimonials` (`grid` com coluna sticky + linhas, `cards` com marcador `->`, `slider`); `siPlans`; `siFaq` (`<details name>`: primeiro aberto, um por vez); `siFooter`; `siNotFound`) e `blocks/sim-pages.tsx` (`siTeam`, `siTitle`, `siImageCarousel`, `siVideoCarousel`, `siFeature`, `siSiteCards`, `siSocialCards`, `siProse`); peças comuns em `blocks/sim-lib.tsx`. O original tem seções **só do tablet** e **só de computador+celular** (serviços e planos): cada cartão/plano tem `screens` (`all`/`tablet`/`notTablet`), aplicado por `data-on` + media query; no editor tudo aparece, e o preview estreito (`.sb-narrow`) vale como celular. Textura (`white-accent-01-1-1.png`) por bloco (`texture` + `textureOpacity`). **Runtime novo `[data-si-car]` em `fx-runtime.ts`** (`FX_VERSION` subiu): carrossel em laço com N itens por tela lido da variável CSS `--si-pv` (computador/tablet/celular), clones no fim, autoplay (`delay` parado + `speed` de transição, como o Swiper do Elementor), pausa no hover, setas, bolinhas geradas em JS e arrastar; sem JS/no editor é uma faixa rolável com scroll-snap; com menos itens que a tela fica estático. A esteira de logos é o mesmo carrossel (500 ms + 1000 ms, sem setas nem pausa).
- Template `atlas-hosting` (`templates/atlas-hosting/`, "Atlas Hosting — Hospedagem de Servidores"): cópia do atlashosting.com.br com a variante `atlas` (escopo `.sb-at`, `renderer/atlas.ts`; blocos `at*` em `blocks/atlas.tsx`). Rotas: `/`, `/vps/`, `/vds/`, `/vps-armazenamento/`, `/vps-windows/`, `/termos/`, `/privacidade/` e 404 (mesmas do original). Textos e links vêm do original; os **preços são texto fixo em reais** (o original converte do euro na hora, a 5,86) e os botões dos planos levam ao checkout `…/configure/<id>?duration=24` do Atlas. Efeitos: contador (`data-sb-count`), mapa animado (`data-sb-lottie`), cabeçalho que vira pílula ao rolar (`fx-runtime`), submenu, chave de backup e menu do celular só com CSS. Fora: o fundo WebGL (Threads/Hyperspeed/LiquidMountains), a troca de moeda, o chat n8n e a seção de suporte com chat (retirada de propósito); o carrossel de planos é uma faixa com rolagem horizontal. Vídeo, logo, fotos dos depoimentos e o JSON do mapa seguem hospedados em `atlashosting.com.br`.
- Template `sim-intermediacoes` (`templates/sim-intermediacoes/`, "SIM Intermediações — Tecnologia e Marketing"): `/` ("Inicio - SIM INT"), `/sobre/`, `/portfolio-tecnologia/`, `/portfolio-marketing/`, `/politica-de-privacidade/`, `/termos-de-uso/` e 404. Textos, links, vídeos (40 no marketing, todos no popup) e imagens vêm do original (as imagens seguem no WordPress dele); `data.ts` foi **gerado do HTML do original** (FAQ, legais, carrosséis, sites, redes). O botão de rolar ao topo é o `scrollTop` genérico no rodapé (azul `#046bd2`, 31,5 px, a 30 px do canto, aparece após 300 px — valores do Astra). Diferenças do original: o texto de exemplo do ElementsKit nos cartões de equipe (Duden, `+1 (859)…`, `info@example.com`) e o segundo fundador (escondido em todas as telas) **não** foram copiados, e o cartão de equipe mostra só o Instagram; os botões "Utilizar agora" do tablet (`/produtos`, 404) apontam para `/portfolio-tecnologia/`; "Perguntas frequentes" do rodapé aponta para `/#faq`; o espaçador `bounceInLeft` do original não tem equivalente e foi omitido (o enfeite do Design usa `fadeInLeft`); os fundos em degradê da página de marketing não foram reproduzidos; os depoimentos do marketing passam em carrossel com bolinhas (o original usa fade). A página de marketing do original hoje tem carrosséis menores que os do prompt (4 imagens em "Artes e thumbs"/"Áreas de membros", 18 logos). Teste: `sim-intermediacoes.test.ts`.
- Variante `pagatg` (`theme.variant = "pagatg"`, CSS em `renderer/pagatg.ts`, escopo `.sb-pg`, tokens extras `cyan`, `panel`, `soft`, `line`; roxo = `accent`): medidas do pagatg.com (Astra + Elementor, kit 911/home 930), Be Vietnam Pro + Roboto (`PAGATG_EXTRA_FONTS`; Be Vietnam Pro entrou em `SITE_FONTS`), container 1280px, breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `pg*` em `blocks/pagatg.tsx` (cada um documenta a ordem dos filhos, da qual dependem os caminhos de `Block.fx`) e peças comuns em `blocks/pagatg-lib.tsx` (ícones, `PgButton`, `PgHead`, camada de fundo `overlayImage`/`overlayOpacity`/`overlayFixed`/`overlayRepeat`). **Helpers comuns novos** para outros templates Elementor: `blocks/shapes.tsx` (`ShapeDivider` zigue-zague/curva negativa com altura e largura por tela, CSS `.sb-shape` em `styles.ts`, fica **atrás** do conteúdo, padrão do Elementor; `BackgroundVideo`) e `backgroundVideoEmbed` em `blocks/youtube.ts` (YouTube mudo, em laço, sem controles; no editor só o pôster). O carrossel de depoimentos reaproveita o `SiCar`/`[data-si-car]` do `sim` (importado de `sim-lib`, CSS repetido sob `.sb-pg`). Runtime: `fx-runtime.ts` (**`FX_VERSION` = 11**) fecha o menu suspenso `.pg-drop` ao clicar num item e com Esc. Atenção: `.sb-js` fica no **mesmo** elemento da variante (`.sb.sb-pg`), então seletores precisam ser `.sb-pg.sb-js …` (o CSS do `sim` usa `.sb-si .sb-js …`, que não casa — conferir).
- Template `pagatg` (`templates/pagatg/`, "PagaTG — Vendas no Telegram"): `/` (hero com vídeo, destaques, "O sistema…", benefícios, seis valores, como funciona com contador, soluções, taxas, depoimentos, praticidade, resultados, FAQ), `/termos-de-uso/`, `/politica-de-privacidade/` e 404. Textos, links e imagens do original (imagens ainda no WordPress dele; legais e FAQ em `data.ts`, gerados do HTML). Diferenças: âncoras do menu viram `/#beneficios`…, 404 traduzida, "2026" do rodapé é texto, "solícitos"/"dúvidas"/"dígitos" corrigidos, botão de voltar ao topo no azul do Astra (`#046bd2`, hover ciano; dá para trocar por roxo no inspetor). Itens **[medir]** do prompt (`plans/pagatg-prompt.md`) não conferidos lado a lado com o original: proporção dos dentes do zigue-zague, divisor atrás do conteúdo, colunas do hero 50/50, espaço entre taxas e perguntas, ordem do cabeçalho no celular, carrossel com `gap` 0 também no tablet/celular. O vídeo de fundo depende do YouTube (não toca em `file://`). Teste: `pagatg.test.ts`.
- Variante e template `resolvit` (`theme.variant = "resolvit"`, CSS em `renderer/resolvit.ts`, escopo `.sb-rv`, tokens extras `dark`, `mid`, `soft`, `line`, `ink`; o azul é `accent`; `blocks/resolvit.tsx`, prefixo `rv`; `templates/resolvit/`): landing clara de rota única medida no resolvit.centraldomarketing.com (Elementor + Hello, fontes Montserrat/Open Sans), breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `rvHeader` (sticky com `top: var(--sb-sticky-top, 0px)`), `rvHero`, `rvTrust`, `rvPain` (play pulsante que abre o `data-sb-video`), `rvMethod`, `rvChange`, `rvReceive` (hover azul), `rvResults` (carrossel `.sb-cslider.sb-rv-car`: setas no `NAV_RUNTIME`; passar sozinho/bolinhas no `fx-runtime.ts`, 3/2/1 por tela), `rvSteps`, `rvBanner`, `rvOffer` (cartão de preço), `rvFaq` (`<details name>`) e `rvFooter`; cada um comenta a ordem dos filhos de que `Block.fx` depende. Textos, preço, checkout e imagens vêm do original (imagens ainda no WordPress dele — copiar para o storage; ícones do SVG original viraram ícones próprios). Diferenças: a rota `/single-service` linkada pelos cartões "O que você vai receber" não existe no original publicado (dá 404 lá também); a seção "Método" não tem imagem de fundo definida no CSS do original. Teste: `resolvit.test.ts`.
- Variante e template `seopack` (`theme.variant = "seopack"`, CSS em `renderer/seopack.ts`, escopo `.sb-sp`, tokens extras `dark`, `deep`, `edge`, `line`, `panel`, `soft` e `grid` — imagem de grade que vira textura das caixas escuras; o roxo é `accent`): landing de rota única medida no seopack.simintermediacoes.com (Elementor + The Plus Addons + Header Footer Elementor), breakpoints 1024/767 repetidos sob `.sb-narrow`. Fontes: Raleway (títulos) e Roboto. Blocos `sp*` em `blocks/seopack.tsx`: `spHeader` (translúcido, sobrepõe o hero em −100px; abaixo de 1024px o menu vira dropdown de largura total por checkbox `#sb-burger`, sem JS), `spHero` (selo, título com a última palavra "digitada" por `@keyframes sp-type`, texto e foto sobreposta −247px), `spAbout` (texto, imagem e 2 cartões com contador `data-sb-count` do `fx-runtime`), `spTools` (grade 5/3/2 colunas, `groove` + brilho interno no hover), `spTrust` (3 cartões com ícone flutuante), `spBenefit` (2 cartões com etiquetas, contadores e botão), `spPlans` (3 planos; `featured` = "mais vendido"; itens da lista um por linha), `spTestimonials` (dois carrosséis `.sb-cslider.sg-car.sp-car` — a lista é dividida ao meio —, passar sozinho/bolinhas no `fx-runtime`), `spFaq` (`<details name>`, primeiro aberto) e `spFooter`. Textos de parágrafo aceitam `**negrito**` e `__sublinhado__`. Todos os ícones do original são o mesmo `arrow-circle-right`, então não há campo de ícone.
- Template `seopack` (`templates/seopack/`): cópia da única rota do original (`/`, âncoras `#sobre`, `#ferramentas`, `#planos`, `#faq`); textos, planos, links de cadastro (`seopack.org`) e imagens do original (as imagens seguem no WordPress dele). O script Moonify do original (minerador no navegador) **não** foi copiado. Diferenças: o efeito de digitação do Plus Addons é um `clip-path` único (sem laço), as entradas são `fadeIn` por bloco (o original anima cada widget), o menu mobile é dropdown simples e os dois depoimentos em slick viraram o carrossel padrão. Teste: `seopack.test.ts`.
- Variante e template `instafan` (`theme.variant = "instafan"`, CSS em `renderer/instafan.ts`, escopo `.sb-if`, tokens extras `dark` — botão escuro do hero — e `panel` — fundo dos 4 passos; o azul `#377AF7` é `accent`; `blocks/instafan.tsx`, prefixo `if`; `templates/instafan-fortune/`): página de vendas "InstaFanFortune" (lp.centraldomarketing.com/instafanfortune/, Elementor + Hello, modelo Canvas; medidas conferidas com Playwright em 1440/1024/767/390), Montserrat, breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `ifHeader`, `ifHero`, `ifBenefits` (método, abas, benefícios e Sobre), `ifPillars` (pilares + 4 passos), `ifFeatures`, `ifOffer` (risco zero + cartão de preço; botão de compra = `fx` `1.2.5`, `pulse`), `ifFaq` (`<details name>`) e `ifFooter`. As camadas decorativas do original (brilhos radiais e a grade de quadrados, 8 no total) são `.if-decor` **dentro do `ifHero`**, com `top` em px e `left`/`width` em % por breakpoint, e transbordam por trás das seções seguintes (o hero é `z-index:0` e as seções seguintes ficam por cima) — o hero precisa ser o primeiro bloco depois do cabeçalho. No celular o `.if-hero-copy` vira `display:contents` para a ordem ser título, texto, imagem, botões. Títulos aceitam `**trecho**` em negrito. FAQ e rodapé usam a fonte do sistema, como o original.
- Template `instafan-fortune` (`templates/instafan-fortune/`): cópia da única rota do original (`/`, âncoras `#cp1` e `#cpcompra`); textos, links (checkout `simintermediacoes.com`) e imagens do original (imagens ainda no WordPress dele; copiar para o storage). Os popups de captura de leads do original ("QUERO CONTRIBUIR, SOU PATRIOTA!", de outra campanha, sem gatilho na página) **não** foram migrados, e a pergunta repetida do FAQ foi mantida. Diferenças: as animações só do celular do Elementor (`bounceInLeft/Right`, `tada`, `fadeIn*`) não existem aqui (só o `pulse` do botão de compra); o ícone dos cartões é um duplo "check" de traço próprio (o original usa Font Awesome); as posições dos 3 cartões de "Rumo ao sucesso" no tablet (1024) são aproximadas (2 colunas + 1), sem as setas. Teste: `instafan-fortune.test.ts`.
- Variante e template `presets` (`theme.variant = "presets"`, CSS em `renderer/presets.ts`, escopo `.sb-p7`, tokens extras `deep`, `glow`, `line`, `panel`, `pink`, `toggle`, `blue`; o roxo é `accent`; `blocks/presets.tsx`, prefixo `p7`; `templates/presets-757/`): página de vendas "757 Presets" (757presets.centraldomarketing.com, Elementor + ElementsKit, tema Twenty Twenty-Two). Medidas conferidas no Chromium com o site original aberto lado a lado: a 1440px a posição e a altura de todos os blocos batem (altura total 11474 px); no celular (390) e no tablet (1024) a página fica ~2% mais comprida. Título `h2` = `clamp(2.75rem,6vw,3.25rem)` (do tema), parágrafos com margem `1em` (como o `p` do Elementor), contêineres com `padding:10px`/`gap:20px`. Blocos: `p7Hero`, `p7Compare` (**comparador antes/depois**: `[data-p7-cmp]` no `fx-runtime.ts`, arrasta em qualquer ponto, setas do teclado no cursor, rótulos "Antes/Depois" no hover; a foto de depois é cortada por `clip-path`), `p7About`, `p7Secrets`, `p7How`, `p7Proof` (prints + perfis do Instagram), `p7Goals`, `p7Packs` (reaproveita o `SiCar`), `p7Note`, `p7Access` e `p7Price` (**contagem regressiva** `[data-p7-cd]`: horas de 0 a 23, sem dias, como o Elementor; sem JS mostra 00), `p7Faq` (`<details>` sem `name`: vários abertos ao mesmo tempo), `p7Footer` e `p7Page`. Textos aceitam `[[rosa]]`, `{{vermelho}}`, `**negrito**`, `__sublinhado__`, `~~riscado~~` e `*itálico*` (`rich` em `presets.tsx`). `FX_VERSION` = 13. O brilho azul (`.p7-glow`) é a classe `s01` do CSS personalizado do original.
- Template `presets-757` (`templates/presets-757/`): `/`, `/politica-de-devolucao/` e 404. Textos, links, preços e imagens do original (imagens ainda no WordPress dele; copiar para o storage). `#pt1` = `anchor` do bloco `p7Price`. Diferenças: a imagem `Animation-1744462393643.gif` do hero (404 no original) não foi migrada; o botão "ADQUIRIR AGORA" do cartão aparece (no original fica invisível porque a animação de entrada não dispara); as 3 imagens do carrossel se repetem duas vezes (o Swiper do original faz o laço sozinho; o `SiCar` fica parado com ≤ imagens que a tela); o 4º cartão de "criados pra você" usa `tight` para reproduzir o texto mais alto/estreito do original; o contador termina em 10/12/2026 10:20 UTC (`data-date` do original) — atualizar `endsAt` quando passar. Os pontos do carrossel são pretos a 20% (invisíveis no fundo escuro, como no original). Teste: `presets-757.test.ts`.
- Variante `habilidades` (`theme.variant = "habilidades"`, CSS em `renderer/habilidades.ts`, escopo `.sb-hc`, tokens extras `violet`/`pink` (degradê do botão do hero), `panel` (cartão de benefício), `line` (borda dos capítulos), `gold` (estrela dos bônus no hover); magenta = `accent`): medidas do CSS do Elementor e do site renderizado em lp.centraldomarketing.com/ebook-habilidades-de-comunicacao (post 29388), conferidas em 1440/820/390 (altura total em 1440 = a do original, 4752 px). Fontes Electrolize (só peso 400; negritos são sintetizados, como no original), Montserrat e Roboto (`HABILIDADES_EXTRA_FONTS`). Faixa de laptop `@media (min-width:1025px) and (max-width:1366px)` (mesmo padrão da `outrolado`), tablet ≤ 1024 e celular ≤ 767, repetidos sob `.sb-narrow`. Blocos `hc*` em `blocks/habilidades.tsx` (`hcHero`, `hcBenefits`, `hcChapters`, `hcBonus` — **contêiner**: o cartão de oferta entra como filho; cada um documenta a ordem dos filhos para os caminhos de `Block.fx`), ícones Font Awesome Free (CC BY 4.0) em `blocks/hc-icons.ts`. Fundo/altura mínima por tela em `blocks/screens.tsx` (`screenSchema`/`screenFields`/`screenStyle(p, prefixo)`; altura 0 = auto).
- Blocos comuns de e-book (`blocks/ebook.tsx`, CSS `.eb-*` em `renderer/ebook.ts`, anexado ao `siteCss`, sem variante): `ebookOffer` (cartão de oferta: borda magenta em cima/embaixo, brilho interno, de/por com preço riscado, botão em degradê, selos com filtro), `ebookFaq` (`<details name>` com o primeiro aberto, +/−) e `ebookFooter`. Cores, fonte e alturas por props (viram `--eb-*`). O `outro-lado-internet` ainda usa as versões próprias `olOffer`/`olFaq`/`olFooter` (o template estava sendo construído em paralelo e não foi alterado): migrar para estes é pendência.
  **Opções extras (todas opcionais; no padrão o HTML é o de sempre — os testes de `outro-lado-internet` e `habilidades-comunicacao` e a comparação do corpo exportado antes/depois confirmam):** `ebookOffer` ganhou `variant: "light"` (cartão claro, borda fina de 1px, título/preço em `titleFont`), `fromInline` ("DE: R$497,00" numa linha, riscado na cor de destaque), `discount` (selo entre o preço e o botão), `bullets` (lista com check, um item por linha, divisória `dividerColor`), `buttonShape: "pill"` (largura total, degradê **diagonal** de 135°, hover sólido na 2ª cor) e a seção: `sectionBg`, `sectionImage` + véu `veilFrom`/`veilTo` (radial), `pullUp` (sobe o cartão sobre a seção anterior; a seção é `display:flex`, então a margem negativa não colapsa) e `padBottom`/`padBottomTablet`/`padBottomMobile`. `ebookFaq` ganhou `columns` (1|2; com 2 a lista se **divide ao meio**, cada coluna é um `div.eb-faq-col` com seu próprio `details name` e o primeiro item aberto), `itemStyle: "cards"` (borda 1px, raio 10px, degradê, seta que gira ao abrir), `iconSide`, `eyebrow` (vira `div.eb-faq-head` com sobretítulo + título) e `headingFont`. `ebookFooter` ganhou `divider` (+ `dividerColor`), `bgImage`, `roomy` (3em/2em) e `fontSize`. Com os novos elementos o botão de compra da oferta deixa de ser o filho 5: título 1, frase 2, de/por 3, preço 4, desconto 5, lista 6, botão 7 (`Block.fx`).
- Efeitos novos em `model/fx.ts`: entradas `bounceIn`, `bounceInLeft`, `bounceInRight` ("Quicar…", keyframes `sb-fx-bounce*` em `styles.ts`; usam `scale`/`translate`, ficam `opacity:0` até entrar e rodam com `backwards`; o deslocamento lateral é ±100vw, coberto pelo `overflow-x:clip` do `.sb`) e **entrada por tela**: `Fx.enterTablet` (768–1024px) e `Fx.enterMobile` (≤ 767px), valor = efeito ou `"none"`. Herança: celular → tablet → computador (`enter`). Sem nenhum dos dois o CSS é o de sempre; com eles, cada tela ganha `@media` próprio (e `prefers-reduced-motion` continua valendo). É só CSS: o `fx-runtime.ts` não mudou (`FX_VERSION` segue 12) e o `nav-runtime.ts` também não. Inspetor: "Efeito no tablet"/"Efeito no celular"; IA: `entrada_tablet`/`entrada_celular` na ferramenta `efeitos`.
- Template `habilidades-comunicacao` (`templates/habilidades-comunicacao/`, "Habilidades de Comunicação — E-book"): única rota `/`, âncora `pt1` no `hcBonus`. Textos, links e imagens do original (**imagens ainda hospedadas no WordPress dele: pendência de copiar para o storage**). Os 6 popups (campanha "SOU PATRIOTA", script Ticto) não foram migrados; erros de digitação corrigidos (negociações, situações, instantaneamente, à disposição). Diferenças: "CAPÍTULO N" no tablet com 12px (o original cai para 8px, ilegível; é a prop `tabletLabelSize`); item 6 dos benefícios único (o original duplica por tela); FAQ em Roboto 700 (o computed do original é 700, o kit diz 600). Teste: `habilidades-comunicacao.test.ts`.
- Variante `vslmilionario` (`theme.variant = "vslmilionario"`, CSS em `renderer/vslmilionario.ts`, escopo `.sb-vm`, tokens extras `violet` (fim do degradê do botão e hover), `glass` (`#FFFFFF2B`: bordas e topo dos cartões de vidro), `night`/`night2` (degradês azul-noite) e `card` (`#252831`, cartões sólidos); o magenta é `accent`): página de vendas do e-book "VSL Milionário" (ebookvslmilionario.centraldomarketing.com — Elementor 4.4 + Hello, página 109), medidas conferidas no Chromium em 1440/820/390 com o original aberto (a 1440 hero, destaques, método, bônus e garantia batem ao pixel; altura total ≈ 1% menor: 7647 px contra 7685 px). `em` = 16px no computador e 15px até 1024px; breakpoints 1024/767 repetidos sob `.sb-narrow`; `main{padding-top:0!important}`. Fontes Poppins e Inter (`VSLMILIONARIO_EXTRA_FONTS`). Blocos `vm*` em `blocks/vslmilionario.tsx` (cada um documenta a ordem dos filhos para os caminhos de `Block.fx`): `vmHero` (fundo/posição por tela, véu lateral), `vmHighlights` (3 cartões de vidro que sobem −7em sobre o hero; ícones de traço próprios — o original usa ElementsKit), `vmMethod` (**mídia com vídeo flutuante**: imagem 40vw×600px colada à direita e o vídeo — `data-ol-video`, o mesmo runtime do `olVideo`, com proporção e moldura por prop — absoluto por cima, invadindo a coluna do texto; no tablet/celular o vídeo fica sobre o topo da imagem), `vmFeatures`, `vmStats` (texto + **faixa de contadores** em 2º filho do bloco, que sobe −86px sobre a seção; 2×2 no celular), `vmBenefits`, `vmBonus`, `vmGuarantee` e `vmTestimonials` (reaproveita o `SiCar`, com CSS próprio em `.sb-vm`). **Camadas decorativas** por seção (`overlayImage`/`overlayPosition`/`overlaySize`/`overlayOpacity`, `overlay2*` nos depoimentos): `div.vm-layer` absoluto e sempre o **último** filho da seção, então não desloca os caminhos de `fx`. Runtimes: `fx-runtime.ts` (**`FX_VERSION` = 14**) — o contador `data-sb-count` agora aceita **casas decimais** (deduzidas do valor, "4.9" → 1 casa; ou `data-decimals`; separador decimal `data-dsep`, padrão ".", formatação em `COUNT_FMT_JS`, testada) e o carrossel `[data-si-car]` ganhou `data-adv="page"` (cada passo avança uma tela inteira — 3 em 3 no computador, 2 no tablet; `SiCar advance="page"`). O `nav-runtime.ts` não mudou.
- Template `vsl-milionario` (`templates/vsl-milionario/`, "VSL Milionário — E-book"): única rota `/`, âncora `oferta` no `ebookOffer` (os 9 botões "Adquirir Agora" rolam até ela com `scroll-behavior` suave; só o do cartão vai ao checkout). Textos, links, preços e imagens do original (**imagens ainda hospedadas no WordPress dele: pendência de copiar para o storage; o fundo do hero no celular se chama `´-1080-x-1920-px-1-scaled.webp` — a URL usa `%C2%B4`**). Ícones 3D dos cartões e bônus: os originais de `2025/04/` (`9.png`, `7.png`…), não as miniaturas `elementor/thumbs`. Correções de digitação: "IMPOSSÍVEL", "sequência", "vídeo", "vídeos". O cartão mantém "Desconto de 16% agora!" como no original, embora o preço caia de R$497,00 para R$247,00 (≈ 50%). Diferenças: contador decimal com ponto ("4.9") como no original (`decimalSep` no bloco troca por vírgula); ícones dos destaques e benefícios são SVG de traço próprios; depoimentos em itálico sintetizado (só os pesos normais são carregados); as entradas usam `enterMs` 1250. Teste: `vsl-milionario.test.ts`.
- Variante `gatilhos` (`theme.variant = "gatilhos"`, CSS em `renderer/gatilhos.ts`, escopo `.sb-gm`, tokens extras `card` — fundo dos cartões —, `glow`, `line` e `muted`; o ciano `#2EDAF1` é `accent`): página de vendas do e-book "Gatilhos Mentais" (ebookgatilhosmentais.centraldomarketing.com — Elementor 4.4 + Hello + Jeg Elementor Kit, modelo Canvas, página 81, kit 10), medidas conferidas no Chromium contra o site original aberto (posição e tamanho de títulos, textos, botões e cartões a 1440px batem em poucos pixels; altura total ≈ 7,9k px contra 7,86k). Orbitron (títulos; `Orbitron` entrou em `SITE_FONTS` com pesos 400–900), Inter 300, Montserrat e Poppins (`GATILHOS_EXTRA_FONTS`); breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `gm*` em `blocks/gatilhos.tsx` (cada um documenta a ordem dos filhos para `Block.fx`): `gmHero` (um bloco só para o hero de computador e o de tablet/celular do original: 3 colunas 42/33/25 — a do meio vazia para a arte —; no tablet continua em colunas menores; no celular empilha por `order` e `display: contents`), `gmFeatures` (o hover que sobe 20px e se preenche da esquerda é do `.gm-card-in`, por dentro do cartão que recebe a entrada, para não brigar com a `transition` do `fx`), `gmTrustStrip`, `gmSplit`, `gmTriggers` (coluna `sticky` — `top: var(--sb-sticky-top)`, estática no editor e abaixo de 1024px; cartões com foto de fundo, véu `#03222CF7` que sobe de baixo, ícone e "Saber Mais" que só aparecem no hover; o link ocupa o espaço mesmo escondido, como no original), `gmBonus` (colunas em escada por `stairs`/`stairs3`, cartão sobreposto à imagem e `Adquirir agora →` alinhado embaixo), `gmReviews` (carrossel `SiCar` 3/2/1, 3,5 s, sem setas nem bolinhas, + faixa de contadores com ícone; `data-sb-count` com `data-prefix="+"` e `data-sep="."`, 3,5 s), `gmHeading` ("MUDE SEU JOGO") e `gmGuarantee`. Títulos = `title` + `highlight` + `after`; o destaque é `inline-block`, como o Jeg. Ícones de traço próprios (`GM_ICON_NAMES`; os do original são do pacote "jki" do Jeg). O botão de play e o link "ASSISTA ESSE VÍDEO" levam o mesmo `data-sb-video` (popup do `nav-runtime`).
- Template `gatilhos-mentais` (`templates/gatilhos-mentais/`, "Gatilhos Mentais — E-book"): única rota `/`; a âncora `d1` fica no `gmHeading` ("MUDE SEU JOGO", acima do cartão), então os botões rolam até o título da oferta, não até o meio do cartão. Textos, links, preços e imagens do original (**imagens ainda hospedadas no WordPress dele: pendência de copiar para o storage**). Diferenças: `Gatilho-1.png` (segunda imagem da seção "Persuasão") **não existe** no servidor do original (devolve HTML) e por isso não foi incluída; os bônus usam os arquivos originais `2025/04/gatilho-3/4/5.png`, não as miniaturas `elementor/thumbs`; o play e o texto do vídeo abrem o mesmo popup do Vimeo `827825930` (no original o texto é um link para a página do Vimeo); "Saber Mais" (sem destino no original) aponta para `#d1`; "INSTANTÂNEAMENTE" → "INSTANTANEAMENTE", "distancia" → "distância" e "sucesso(Só leva 7 dias)- Dr." → "sucesso (Só leva 7 dias) – Dr."; o depoimento assinado "Gabriel Martins" é do original. A entrada `fadeInUp`/`fadeInLeft` usa `enterMs` 1250 com atrasos 200–800 ms (`each` + `stagger`), os ícones da faixa de confiança têm o hover `pulse` e o botão da oferta `1.1.5` pulsa sem parar (`loop`). Medidos no original e reproduzidos: colunas do hero (42/33/25 %), cartões de gatilho de 390×476 px, degraus dos bônus (0/163/24 px), imagem do "Persuasão" a 45 %. Sem conferir lado a lado: o hover dos cartões (vimos o estado parado; durações de .4 s são estimativa), o tablet de 1024 px, a faixa de números no celular e o "arejado" da oferta (a oferta fica ~18 px mais curta que a original). O editor não tem pré-visualização do hover no canvas (não existe esse padrão no builder). Teste: `gatilhos-mentais.test.ts`.
- Variante `corte` (`theme.variant = "corte"`, CSS em `renderer/corte.ts`, escopo `.sb-ac`, tokens extras `moss` (`#033F21`: bordas e hover), `forest` (`#002715`: fim dos véus, divisórias) e `teal` (`#00CEA6`: ícones dos contadores e setas); o verde vivo `#158B50` é `accent`): página de vendas do curso "Academia do Corte" (academiadocorte.centraldomarketing.com — Elementor 4.4 + Hello + Rometheme Kit, modelo Canvas, página 102, kit 9). Poppins (títulos, botões), Roboto (corpo) e Montserrat (oferta; `CORTE_EXTRA_FONTS`); breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos `ac*` em `blocks/corte.tsx` (cada um documenta a ordem dos filhos para `Block.fx`): `acHero` (**vídeo de fundo do YouTube** com o `BackgroundVideo` de `blocks/shapes.tsx`, mudo e em laço, também no celular; no editor e enquanto carrega aparece a imagem de reserva), `acFeatures`, `acAbout` (foto P&B com retângulo verde atrás, texto em duas colunas com `**negrito**`, botões sólidos e **contadores com valor inicial**), `acVideo` (capa + play vazado que abre o `[data-sb-video]` em popup, `nav-runtime`), `acBanner` (**uma faixa só** para "3.200 alunos" — à esquerda — e "Cansado…" — centralizada, `align`), `acCurriculum` (grade 3×4 lida por coluna), `acInstructor` (mosaico de 5 fotos; o véu verde aparece no hover), `acReviews` (**`SiCar`** com CSS próprio em `.sb-ac .ac-car`: setas laterais que ficam `teal` no hover, bolinhas de 5px, 3/2/1 por tela) e `acGuarantee` (**contêiner**: título + texto, e uma linha com o cartão `ebookOffer` como filho e a caixa de chamada `aside`; a âncora `oferta` fica nele). **Véu verde comum** (`veilColor`/`veilAngle`/`veilOpacity` → `--ac-veil-*`, `div.ac-veil` com `linear-gradient(240deg, transparent 20%, <cor>)`) e **marca d'água** (`mark`/`markOpacity`, `div.ac-mark`) são props de todo bloco com foto; as camadas ficam sempre **depois** do conteúdo, absolutas, para não deslocar os caminhos de `fx`.
  **Extensões genéricas desta página** (todas opcionais; o HTML dos templates irmãos não muda, o teste confere): `ebookOffer` → `ribbon`/`ribbonColor` (fita "MELHOR ESCOLHA": `span.eb-ribbon`, **último** filho do cartão, absoluta, centralizada sobre a borda de cima), `cashColor`, `titleSize`, `fromSize`, `glowColor` (brilho interno separado da borda), `cardBgTo` (fundo em degradê vertical), `bulletsStyle: "plain"` + `bulletIcon: "square"` (lista à esquerda, sem divisórias, ícone de quadrado com check) e `buttonStyle: "solid"` (botão claro: fundo = `buttonFrom`, `buttonText`, `buttonGlow`, Poppins 16px, raio 4px); `ebookFaq` → `titleColor`, `openColor` e **negrito simples** nas respostas (`**texto**` → `<strong>`). **Runtime**: o contador `data-sb-count` aceita **valor inicial** `data-from` (`COUNT_AT_JS`/`sbCountAt`, testada) e conta de `from` até o valor; **`FX_VERSION` = 15**; `nav-runtime.ts` (`__sbNav` = 6) não mudou.
- Template `academia-do-corte` (`templates/academia-do-corte/`, "Academia do Corte — Curso de Barbearia"): única rota `/`, âncora `oferta` no `acGuarantee`. Textos, links, preços e imagens do original (**imagens ainda hospedadas no WordPress dele: pendência de copiar para o storage**). Diferenças: o CSS e o jQuery soltos do widget HTML do fim da página (redefinem `.pulse`) **não** foram migrados — nenhum elemento usa a animação; as duplicatas por tela de "Garantia de Satisfação" viraram uma versão só, responsiva; correções de digitação ("família", "autoestima", "início", "Como fazer degradê"). O logo do hero e a marca d'água (`Dapper-Logo.png`/`Dapper-Logo1.png`) dizem "THE DAPPER BARBERSHOP 1998" — arte de kit de template, não a marca do curso: ficam como **valor padrão editável**; trocar por um logo próprio. **"Técnica de Movimento c" está cortado no original** e foi mantido — confirmar o título certo. Sem conferir lado a lado com o original (valores **[medir]** estimados): tamanho do logo (90px), cor/tamanho do número dos contadores (`#E6E6E6`, 44px), tamanho dos sobretítulos, cor e tamanho do rodapé, borda da caixa "Garanta sua vaga" (`#FFFFFF` a 75%), tamanho da foto do review (64px), grade dos diferenciais no celular (1 coluna) e o retângulo verde (220×200px). O vídeo de fundo não toca em `file://` (o YouTube devolve erro 153 sem origem http). Teste: `academia-do-corte.test.ts`.
- Variante `viralpack` (`theme.variant = "viralpack"`, CSS em `renderer/viralpack.ts`, escopo `.sb-vp`, tokens extras `orange` (`#FFA33E`: traço do hero e FAQ) e `gray` (`#3A3A3A`: texto do botão e fundo do "Monetizar"); o amarelo-ouro `#ECB53A` é `accent`): página de vendas "Viral Pack" (viralpack.centraldomarketing.com — Elementor 4.4 + Hello + ElementsKit + Jeg Kit, página 569, kit 8). Hind (títulos, botões; entrou em `FONT_WEIGHTS` com 300–700) e Roboto (`VIRALPACK_EXTRA_FONTS`); breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos em `blocks/viralpack.tsx` (cada um documenta a ordem dos filhos para `Block.fx`): `mosaicHero` (**genérico**: logo, título/texto/traço/botão sobre um mosaico editável de `tiles` — imagem + formato retrato/paisagem —, dividido em 4 colunas em ordem, retratos seguidos em pares e paisagem na linha toda; véu `#000000B8`; a 4ª coluna some ≤ 1024px e a 3ª ≤ 767px; o CSS `.mh-*` vai junto do da variante), `vpHighlights`, `vpSplit`, `vpShowcase` (textura + véu .45, mockup encostado embaixo) e `vpBenefits` (cartões 300px de padding com foto de fundo e véu em degradê `::before` que cai para .5 no hover em 1 s; linhas de 4 para os atrasos 0/500/1000/1500 ms).
  **Extensões dos blocos de e-book** (opcionais; o HTML dos irmãos não muda, `viral-pack.test.ts` confere): `ebookOffer` → `variant: "texture"` (+ `cardImage`, `cardVeil`, `priceSize`) e `buttonStyle: "outline"` (borda/texto = `buttonFrom`; hover = `buttonText`, fundo `buttonGlow`); `ebookFaq` → `layout: "split"` (+ `intro`), `itemStyle: "solid"` (+ `cardColor`, `cardText`, aberto em `openColor`); `ebookFooter` → `padTop`/`padBottom`. Nenhum runtime mudou.
- Template `viral-pack` (`templates/viral-pack/`, "Viral Pack — Pack de Conteúdo"): única rota `/`, âncora `oferta` no `ebookOffer` (os 10 botões "Adquirir Agora" rolam até ela; só o do cartão vai ao checkout). Textos, links, preços e imagens do original (**imagens ainda hospedadas no WordPress dele: pendência de copiar para o storage**). Diferenças: o mosaico do hero usa **imagens neutras** (SVG de degradê com play) no lugar dos pôsteres de filmes e séries de terceiros — um teste impede esses arquivos de voltarem; o mockup de aparelhos do "Monetizar" também é um desenho neutro (o original mostra cenas de filmes/jogos); a busca do Jeg e o botão "Acessar" do header (ocultos em todas as telas) não foram migrados; "Youtube" → "YouTube". Fotos de banco (Freepik) dos 8 cartões: confirmar a licença para uso em template. Sem conferir lado a lado (Chromium não usado): ordem exata do mosaico (seguiu a ordem de retrato/paisagem do HTML), tamanho do traço (150×4px) e do logo (110px), recuo das respostas do FAQ (65px), espaço entre itens (10px). Teste: `viral-pack.test.ts`.
- Variante `grana` (`theme.variant = "grana"`, CSS em `renderer/grana.ts`, escopo `.sb-gh`, tokens extras `blue` — fim do degradê do botão —, `title`, `line`, `icon`, `check` e `answer`; o roxo `#993DE1` é `accent`; `blocks/grana.tsx`, prefixo `gh`): página de vendas "Grana na Hora" (grananahora.centraldomarketing.com, Elementor Pro, kit 9), medidas conferidas no site renderizado com Playwright em 1440/1024/820/390 (alturas das seções batem). Fontes Plus Jakarta Sans e DM Sans (`GRANA_EXTRA_FONTS`). Breakpoints 1024/767 repetidos sob `.sb-narrow`. Blocos: `ghHero` (título com palavra girando + mosaico de 2 colunas giradas −10°, cada quadro com imagem e imagem do hover em crossfade de 0,3 s; some no celular), `ghFeatures` (4 destaques, slider em fade, toggle), `ghBanner`, `ghSteps` (número vazado com `-webkit-text-stroke`; a partir do 2º passo o cartão vem antes do texto no DOM), `ghBonus`, `ghOffer` (próprio: o `ebookOffer` precisaria de várias opções novas), `ghTestimonials`, `ghFaq` (acordeão `<details>` com chevron; o toggle do "O mapa" usa o mesmo componente). O rodapé é o `ebookFooter`. Caminhos de `fx` no comentário de `blocks/grana.tsx`.
- **Extensões genéricas de efeitos** (feitas para o `grana-na-hora`; nenhum HTML dos outros templates muda, o teste do template confere): **`Fx.parallaxScreens`** (`"all"` padrão | `"desktop"`; `fxCss` emite `@media (max-width:1024px){…{translate:none!important}}`; inspetor: interruptor "Parallax só no computador"; IA: `parallax_telas`). **Palavra girando** `[data-sb-rotate="flip|fade"]` (`data-words` com as palavras separadas por `|`, `data-ms`): componente `RotateWords` em `blocks/grana.tsx`, CSS `.sb-rot*` em `styles.ts`, runtime em `fx-runtime.ts` (a largura anima; sem JS, no editor ou com `prefers-reduced-motion` fica a 1ª palavra). **Carrossel em fade**: `SiCar transition="fade"` (`data-fade`; slides empilhados, o atual ganha `.on`; CSS `.si-car[data-fade]` em `styles.ts`; runtime no ramo `[data-si-car]`). **`FX_VERSION` = 16.** Parallax do Elementor (velocidade 2 = 0,111 px por px de rolagem) virou ±1,1 no `Fx` (velocidade 1 → ±0,55); o `Fx` ancora o deslocamento no centro da janela, então o hero começa ~35px deslocado (no Elementor, ~2px).
- Template `grana-na-hora` (`templates/grana-na-hora/`, "Grana na Hora"): única rota `/`, âncora `oferta` no `ghOffer` (todos os "Adquirir agora" e os "Acessar" rolam até ela; só o botão do cartão vai ao checkout Ticto `payment.ticto.app/O291624A0`). Rodapé "Todos os direitos reservados JB Mídia ©". Diferenças do original: **bônus neutros** (guia, planilha, checklist, miniatura = bloco de cor com ícone) no lugar dos 3 livros de autores reais e das fotos deles (teste garante que nomes e arquivos não voltem); erros de digitação corrigidos; "Saber mais" escondido não migrado; slider de 1 slide virou imagem fixa; âncora só `oferta`; títulos dos passos usam o tamanho h2 (medido); no celular o hero não tem padding inferior (medido). Teste: `grana-na-hora.test.ts`.
- Variante `consultoria` (`theme.variant = "consultoria"`, CSS em `renderer/consultoria.ts`, escopo `.sb-cf`, tokens `card`, `night`, `glow`, `line`, `hair`, `petrol`; o ciano `#0EE6FF` é `accent`): página de vendas "Consultoria Financeira" (consultoriafinanceira.centraldomarketing.com — Elementor 4.4 + ElementsKit + Jeg Kit, página 85, kit 12), medidas conferidas no Chromium a 1440px (alturas de hero, números, "Você merece", faixa, tópicos e FAQ batem em ±2px). Fontes: Titillium Web, **Noto Serif Display itálico 300**, Roboto, Montserrat (`CONSULTORIA_EXTRA_FONTS`). **Itálico por fonte**: `FONT_ITALIC` em `renderer/fonts.ts` troca `wght@…` por `ital,wght@1,300` só para as fontes listadas (as URLs dos outros templates não mudam; `fonts.test.ts` confere). Titillium Web 500 não existe no Google (o original cai no 300): os títulos usam 300 e `FONT_WEIGHTS` pede só 200;300. Blocos `cf*` em `blocks/consultoria.tsx` (cada um documenta a ordem dos filhos para `Block.fx`); título com `*itálico*` e `\n`. Extensões do `ebookFaq`: `itemStyle: "boxed"` (+ `openLine`; pergunta em caixa, resposta solta embaixo, "+" fechado/"−" aberto) e título com `*itálico*`/quebra de linha. Nenhum runtime mudou.
- Template `consultoria-financeira` (`templates/consultoria-financeira/`): única rota `/`, âncora `d1` no `ebookOffer`. Textos, links e imagens do original (**imagens ainda hospedadas no WordPress dele: pendência de copiar para o storage**). Diferenças: correções de digitação ("esta consultoria", "uma Renda Extra", U+200B removido); "Designation" não migrado; ícones do FAQ desinvertidos; "Método Inovador" alinhado aos outros cartões; "%" do celular em 3.4em nos quatro; widget HTML da oferta (jQuery + `.pulse`) não migrado, o botão pulsa uma vez; depoimentos sem carrossel; ícones SVG próprios. **Pendências: checkout da Ticto e rodapé "jb mídia" mantidos como no original (decidir se troca); vídeo Vimeo `1095313115` pode ter domínio restrito.**
- Variante `universo` (`theme.variant = "universo"`, CSS em `renderer/universo.ts`, escopo `.sb-uv`): reproduz o projeto local `C:/Users/breno/Desktop/JB/linktree` por solicitação do Breno. **Arte original** em `blocks/universo-art.tsx`: cartas com globo e numeral em Cinzel Decorative, molduras geométricas, faixa recortada, escudo, hexágono e ícones de cabeça. Oswald 400–700 e Cinzel Decorative 400/700/900 entram por `UNIVERSO_EXTRA_FONTS`. O vídeo `frontend/public/universo/carregamento.mp4` é idêntico a `linktree/public/eyes.mp4` (SHA-256 `8e872e0b73f421303328f49af0d88886ae784bf40cab7885c60ae0a76faa938c`), servido de `https://atlashosting.com.br/universo/carregamento.mp4`. O favicon é a cópia de `linktree/app/favicon.ico`, em `frontend/public/universo/favicon.ico`. As ilustrações são SVG/CSS do código, sem fotos externas; a pedido do Breno, as cartas ficam sem a textura granulada interna (o granulado continua no fundo da tela). `uvStage` contém carregamento (2,5 s + saída de 1 s), leque (2º clique vira as três cartas), carrossel com cronômetro de 30 s e verso, e contagem antes de sair. `uvPanel` contém páginas internas; `layout` seleciona Padrão, Conteúdo pago ou Conteúdo gratuito (sem ícone, botões em pílula), com campos no inspetor e em `tipos_de_bloco`. Só o Universo tem a aba **Telas** na sidebar (também na barra do celular), aberta por padrão: leque, carregamento, frente/verso das opções atuais, redirecionamento e páginas internas. `editor/UniversoScreensPanel.tsx` deriva as entradas do site; `universoScreenSite` aplica `editorState`/`editorOption` apenas à cópia exibida no canvas e no inspetor, sem gravar a navegação no histórico ou no salvamento. Cada escolha navega à página e seleciona o bloco para edição. O editor continua parado por `editorState`; a prévia e o HTML publicado ligam `UNIVERSO_RUNTIME` (`UV_VERSION` = 3). O granulado da home usa canvas 1024², alfa 30 e renovação a cada 2 frames, como `Noise.tsx`; o tamanho CSS do canvas é 100% × 100% do contêiner para cobrir telas ultrawide e a base da moldura. A carta tem base opaca e composição plana (`uv-card-in`), preservando a virada sem deixar texto ou outras cartas atravessarem na seleção; internas usam a textura SVG original a 0,07. Medidas responsivas usam container queries para também funcionar no canvas do Atlas.
- Template `universo-lucas-acre` ("Universo — Hub de Links em Cartas"): `/`, `/pago/`, `/gratuito/`, `/lucas-acre/`, `/marcas/` (16 marcas, lista rolável de 320 px) e 404, todas `bare`. Conteúdo e destinos em `data.ts`, copiados dos componentes ativos do `linktree`; **os cinco links gratuitos continuam `#` como no código fornecido**, CURSOS e Fraternidade SIM ficam desativados com EM BREVE. `/lucas-acre/` usa o hexágono original sem foto; crédito "Created by SIM INT" e CNPJ do original. A contagem mantém o mesmo visual e tempos em uma camada, com destino vindo das props (`data-uv-go`), sem aceitar URL arbitrária de `/redirect?to=`; Voltar e Esc cancelam. Botão voltar usa o histórico para navegação interna, com `/` como alternativa ao acesso direto. Sem JS ou com movimento reduzido, as opções ficam em lista acessível. `universo-lucas-acre.test.ts` cobre registro, schemas, destinos, artes originais, estados do editor e exportação; miniatura WebP e manifesto devem ser regenerados ao mudar o visual.
- Camadas, item selecionado sempre na lista: `elementTree(block, keep)` recebe o caminho do item selecionado e não o
  esconde (desce em átomo e no vídeo que o contém; caixa de um filho só que aparece na tela, `showsOwnBox`, ganha linha
  própria; sem filhos vira "forma"). O `LayersPanel` abre o caminho até a seleção (`blockChain`: o bloco de colunas em
  volta de um bloco aninhado ficava fechado — zyrion "Duas colunas") e rola só a lista até a linha. Validado clicando uma
  grade 5×3 em cada bloco de 10 templates (0 seleções sem linha).
- Seção do "+" (`blocks/section.tsx`): `section` (props `cols`, `width`, `gap`, `align`) e `sectionColumn` (`part: true` na
  definição = fora de `listBlockDefinitions`, só existe dentro da seção). Com uma coluna os filhos ficam direto na seção;
  com mais, cada filho é um `sectionColumn`. `fitSection` (`editor/tree.ts`, chamada por `updateBlockProps` quando `cols`
  muda) acerta as colunas sem perder conteúdo, e `place(…, "inside")` numa seção com colunas vai para a primeira vazia ou
  a última. Vazias levam `data-sec-empty` só no editor: o "+" do meio é um `::after` (`styles.ts`), e o clique nele é
  achado pela distância ao centro (`onEmptyPlus`), porque um elemento a mais mudaria os caminhos dos itens. Os "+" entre
  blocos são `.sbe-plus` (fora do canvas, pintados por `paintPlus`), com o destino em `plusTargets`; o menu é o
  `SectionMenu`. Soltar um elemento sobre uma seção: `containerTargetAt` (dentro; a borda de 16 px é antes/depois).
- Camadas: arrastar um bloco reordena (antes/depois/dentro de contêiner, ou no início/fim da seção); `moveBlockTo`/`insertBlockAt` em `editor/tree.ts`. Na regra antiga (`adPlacing: "legacy"`), ligar Anúncios cria um bloco `adSlot` real em cada página (`withAdBlocks`), que aparece e se move nas camadas; nas outras, ligar não cria nada.
- Ordem de pintura (Camadas → Trazer para frente / Avançar / Recuar / Enviar para trás): `changeLayer` no `SiteEditor`. Não
  assume que ordem no HTML é ordem na tela: mede a pilha com `elementsFromPoint` numa grade sobre o item (com
  `pointer-events` ligado em tudo e os cortes liberados) e decide como o CSS decide — cada rival disputa com o item dentro
  do contexto de empilhamento que tem os dois, representado pela camada mais alta dele ali (o item, se não houver camada
  no caminho). `changeLayer(op, true)` só calcula (`LayerCheck`: muda algo? senão, o aviso) sem `edit` nem `flash` —
  as mudanças de DOM da análise são desfeitas no fim, como no clique. O `LayersMenu` da `QuickBar` (prop `checkLayer`)
  roda os quatro ao abrir, quando a seleção ou a pilha do ponto mudam e dois quadros depois de cada clique: o botão que
  não mudaria nada fica `disabled` (aviso no `title`) e os avisos vão para o ⓘ (`Tip`). Na lista do ponto,
  `LayerHit.holds` marca os contêineres do item, que vão para "Dentro de". Regras que a varredura de todos os templates
  exigiu:
  - só o representante do item recebe `zIndex` (+ `position:relative` se estático e fora de flex/grid), no menor valor
    que dá a ordem pedida sem trocar de lado com quem o cobre e não está na disputa (o véu sob o conteúdo do hero);
  - contêiner do item que é camada só pelo z-index e que fica na mesma ordem sem ele vira `zIndex:auto` (senão o
    conteúdo inteiro do hero subiria junto, por cima do cabeçalho fixo ao rolar);
  - sem z-index que sirva, o contêiner comum ganha `isolation:isolate` e o item vai para z negativo dentro dele — não
    sobe o rival (um `::after` de degradê por cima da foto, invisível na pilha, continuaria embaixo dela); só em último
    caso os rivais de cima sobem, o mínimo e sem descer nada;
  - Enviar para trás / Recuar param acima do fundo do bloco (mídia ou véu sem texto cobrindo ≥ 85% do bloco), com o
    aviso "menos do fundo do bloco";
  - textura por cima de tudo (`overlay`: sem texto, `pointer-events:none`, opacidade < 0,35 ou `mix-blend-mode`, como o
    grão do Universo) não é rival — passar dela levaria o grupo inteiro por cima da textura;
  - representante que é um contêiner do item (camada que não dá para desfazer, como o `.pg-wrap` com `z-index` do
    PagaTG): rival que encosta em outra coisa de dentro dele fica do mesmo lado (`pinnedOf`; a onda do hero não passa
    por cima do texto e do outro botão). Se assim nada muda, Trazer para frente / Avançar fazem mesmo levando o grupo
    (pôr o item por cima é o pedido); Enviar para trás / Recuar não, e avisam que o grupo iria junto;
  - camada própria (`isLayer`) inclui `perspective` e `transform-style: preserve-3d` (o produto em 3D da Sorveteria
    prende o `z-index` da imagem), `content-visibility: auto` e `will-change` de transform/opacity/filter/clip/mask;
  - Avançar/Recuar: entre vizinhos que nunca se cruzam nos pontos do item (o cabeçalho fixo que só encosta no alto),
    vale o mais perto na ordem de pintura (`byPaint`). Sem lugar exato entre os dois vizinhos (pintam juntos, como a
    faixa e as fotos dentro da mesma mídia do hero do Marketplace), o item passa do vizinho mesmo passando de outros —
    sem subir nenhum rival;
  - quem não aparece (slide escondido do carrossel, opacidade 0) não entra entre os que cobrem o item em `place` — e
    nunca ganha `z-index`;
  - o último recurso de `place` (subir os rivais de cima) não sobe um rival que passaria a cobrir quem hoje fica por
    cima dele e não está na disputa (as manchas de luz do hero do Instafan sobre o texto e o botão): o item fica na
    frente desse rival (`held`), com o aviso "Foi para trás do que dava sem mexer no resto";
  - contêiner com `overflow` de onde o item saiu vira `overflow:visible` só se aparece algo a mais (o que passa das
    laterais da página não conta: a `.sb` corta com `overflow-x:clip` — o ícone do hero do Igreja, além da borda
    direita, fica como está), só se o corte veio das edições (`byDesign`: com as `<style>` do bloco desligadas por um
    instante, o item que fica no mesmo lugar dentro da caixa e já passava dela é desenho do template — o título de duas
    linhas com reticências dos cartões do Seguidores em Alta não abre; arrastado para fora, abre) e só se mais nada
    dele vazaria; com
    `border-radius`, quem pinta a própria caixa até a quina recebe o mesmo arredondado. Se outra coisa vazaria
    (`stuck`): `scroll` (overflow `auto`/`scroll`: carrossel, lista com rolagem) ou `box` (seção com `hidden` que já
    esconde enfeites na borda) — cada um com o seu aviso, e nada muda. Para frente com a parte cortada, o aviso do
    corte vem antes de "Já está na frente." (e junto da troca, quando ela acontece na parte que aparece).
  - Avançar/Recuar passam de **uma** camada por clique e só o item muda (vídeo do PagaTG: a foto passava do título e da
    caixa juntos). Para isso: o rival de baixo conta só o que pinta e encosta no item (`crest`), sem o que fica em
    cima — passar da caixa escura não obriga a passar do título com `z-index` dentro dela; o empate no HTML de quem
    está no fluxo dentro de um contêiner com posição é o lugar do contêiner (`holder`/`anchorOf`: o navegador pinta o
    contêiner e o que está no fluxo dele juntos, na camada 0); e o item pode voltar a não ter nada gravado (`bareOf`
    lê o estilo do template desligando por um instante as `<style>` do bloco) — é o único lugar atrás de quem vem
    depois dele no HTML, o Recuar que desfaz o primeiro Avançar. Os candidatos de `place` são `{ z, bare? }`
    (o mesmo número com e sem nada gravado são lugares diferentes);
  - caixa de fora que é camada pelo `z-index` (a "área" trazida para frente com o título dentro) vira `zIndex:auto`
    quando tem mais de uma coisa nos pontos do item e, sem a camada, nada além do item troca de lado (`canOpen`, agora
    também para rivais e com a camada certa do contêiner sem o z: no fluxo ou com posição). Se não dá (ela foi trazida
    para frente de outra seção), o passo leva a caixa inteira e avisa "Passou de mais de uma camada" — também quando
    não há lugar exato entre os dois vizinhos;
  - os pontos do item vão de ~40 em ~40 px (de 7 a 21 por lado) e cobrem a caixa dele e tudo o que tem dentro — o
    enfeite que só encosta num canto, ou que vaza da seção selecionada sobre a de baixo (Instafan), também conta;
  - rival que é camada com coisas dentro só abre (`canOpen`) se isso separa algo: o que tem posição ou camada própria
    lá dentro (o título com `z-index` na caixa escura do PagaTG). O que está no fluxo continua pintado junto com ela —
    a legenda do Holofote, com o texto dentro, passa inteira e não é tocada;
  - a pilha de cada ponto só tem o que pinta ali (`inkAt`): caixa que aparece (fundo, borda, sombra, mídia),
    `::before`/`::after` ou o próprio texto naquele ponto — o vão de uma caixa só com texto (o respiro em cima de um
    rótulo) não é camada, e passar dele não mudaria nada na tela. Ícone em SVG entra como um item só (o `<svg>` de
    fora, `itemOf`/`isItem`);
  - o que está embaixo do fundo de um contêiner do item que não vai junto com ele (sem camada própria no caminho até o
    rival) não conta (`buried`): o item só chegaria lá sumindo atrás desse fundo — o botão do hero escondido sob a
    faixa escura de números do Controle Patrimonial. Sem mais nada, Recuar avisa "Já está atrás do que dá";
  - fundo do bloco (`backdrop`) é também a cor ou imagem de fundo da seção de outro bloco quando, nos pontos do item,
    o rival só pinta esse fundo e o item está (quase) todo dentro dela (`hides`): o título arrastado para dentro do
    hero do Grana na Hora não some atrás dele no Enviar para trás/Recuar. Só encostando (a foto do PagaTG sob a seção
    de baixo), não é fundo — Recuar volta para trás dela;
  - Avançar/Recuar nunca sobem outro item no lugar do selecionado (o último recurso de `place` vale só para Trazer
    para frente / Enviar para trás): sem lugar para ele sozinho, nada muda e o editor avisa (`blocked`);
  - conferido em todos os templates com itens que já se sobrepõem no layout (Avançar, Recuar, Recuar, Avançar): pelas
    pilhas pintadas, cada clique passa de um item (ou avisa), nenhum par de outros troca de ordem e a ida e volta
    restaura a tela.
  `overflow` e `isolation` entraram em `BLOCK_STYLE_KEYS` para isso.
- Janelas da barra flutuante (`.sbq-pop` em `QuickBar.tsx`): `usePopover` chama `fitPop` ao abrir e de novo quando a
  janela muda de tamanho, a barra anda ou a página rola. Abre para o lado que a barra pede (`data-pop`, para cima sem
  cobrir o item) se couber; senão para o lado em que cabe ou que tem mais espaço, com `max-height` e rolagem por
  dentro; na horizontal encosta na borda da tela (Camadas, no fim da barra, saía pela direita).
- Arrastar no canvas tem 3 modos no código, mas o seletor "Item | Bloco | Livre" da barra está **comentado** em `SiteEditor.tsx` e `dragMode` fica fixo em **Livre** (o Livre vale em todos os aparelhos: em tablet/celular o `translate` vai para `byDevice[aparelho]` — `setMoveDevice` em `editor/tree.ts` desvia o `translate` dos patches e `savedTranslate` lê a base —, e `translateCss(..., inDevice)` o aplica dentro da faixa do aparelho e sob `.sb-narrow`; antes o arrasto ali reordenava como Item e o item voltava ao soltar): **Item** e **Bloco** reordenam ao vivo (`editor/sort-drag.ts`): ao passar sobre um irmão, os dois trocam de lugar com animação FLIP. A ordem é CSS `order` (inline no arrasto; depois `elStyles[...].order` via `setElementOrders`, com `display:flex` no pai se ele era bloco). Bloco grava a ordem na árvore (`moveBlockTo`). Item sobe até um nível com irmãos. Rola sozinho perto da borda. **Livre** desloca sem trocar (abaixo).
- **Item independente no arrasto** (`startFreeMove`/`startSortMove` em `SiteEditor.tsx`): o arrasto leva o item que o
  clique selecionaria (`pickElement`). O selecionado só vai quando o ponteiro está nele mesmo — no fundo, ou num link/card em
  volta (`dragsSelected`); agarrar algo de dentro dele leva só esse item — menos quando um clique ali, sem nada
  selecionado, já daria o próprio selecionado (`pickElement(start, null) === selected`): o texto/ícone de um link ou
  botão, o resumo de um card-link, o vídeo da coluna que só o embrulha. O ponto de partida do arrasto e do clique é o
  mesmo (`frameAt` acha o iframe, que no editor não recebe o mouse). Um clique no texto só seleciona; **dois cliques**
  (`onCanvasDoubleClick` → `startInlineEdit` com `caret: true`) ligam o `contenteditable` com o cursor onde o clique
  caiu. Texto em edição: arrastar marca o texto, e o `click` que o navegador manda para a caixa em volta ao soltar fora é
  ignorado (`pressInEdit`). Grupos (`block.groups`) e seleção múltipla só se
  movem juntos agarrando um membro exato (`groupOfMember` em `editor/groups.ts`, e `multiPaths.includes`); o que está
  dentro de um membro é independente no clique e no arrasto. A barra do grupo (`QuickBar`) mostra **Desagrupar**.
- **Caixa anda sozinha** (`looseKids`/`stayingKids` em `SiteEditor.tsx`): o `translate` da caixa levaria tudo o que
  está dentro dela, então os filhos que o clique pega sozinhos (`pickElement(filho, null)` cai nele ou dentro dele)
  ganham o deslocamento contrário — ao vivo no arrasto (`holdKids`, medido com `measureTranslateBasis` de cada filho, o
  que vale dentro de algo girado) e na mesma alteração ao soltar (`keepKids`). Vale no arrasto livre, no de grupo ou
  seleção múltipla (`startGroupMove`, menos os membros), nas setas (`nudge`) e em Alinhar (`shiftMembers`), que medem
  na tela quanto o item andou (`screenShift`). Vão junto: o que é parte do item (texto e formatação, ícone de botão,
  conteúdo de card-link, caixa que só embrulha outra), filhos em linha (`translate` não vale), tudo de uma caixa que corta
  o que sai (`overflow` diferente de `visible`: cartão arredondado, carrossel), e filho cujo `translate` já é usado
  por outra coisa — o template (`-50% -50%`, hover que sobe, animação) ou parallax/segue o mouse do bloco
  (`translateTaken`/`translateUses` em `editor/free-move.ts`, que leem as regras da página; o livre é `!important` e
  apagaria isso). Um bloco arrastado leva tudo. Filho que é bloco (coluna) recebe no `block.style.translate`.
- **Vídeo é um item só** (`wrappedVideo` em `editor/dom-tree.ts`): iframe/`<video>` mais as caixas de um filho só em
  volta dele viram um item — `pickElement` sobe do vídeo até a caixa de fora (`outerBox`), a árvore de Camadas mostra
  "vídeo" no caminho da caixa de fora, e `hintOf`/`itemName` descem até o vídeo para achar o campo e o nome. Na
  `QuickBar`, o campo de vídeo (URL) é tratado como link (`QuickLink.video`): o menu Link abre com a URL atual e
  "Trocar vídeo". No Inspector, os campos que só batem por estarem atrás do item (`matchItem` → `under`) ganham
  `other: true` e vêm depois da divisória "Outros itens neste ponto" (`.sbe-other-items`).
- Negrito/itálico/sublinhado da `QuickBar`: aparecem no texto (`kind === "text"`) e também na caixa com texto dentro
  (cartão-link), junto com a Fonte (`textTools`). O estado do botão é lido na hora do clique (`LiveText.read`, que procura o
  elemento de novo: o canvas pode ter sido redesenhado, e o `:hover` de link enganaria a leitura feita ao selecionar).
  `inheritedCss` leva para os filhos só o que **liga** o destaque (peso ≥ 600, `italic`, `underline`), senão o título
  `<strong>`/`<h3>` do cartão não mudaria; desligar (400/normal/none) vale só para o próprio item, e o `**negrito**`
  de dentro de um parágrafo continua. Com edição de texto no canvas aberta, `mousedown` em botão da barra faz
  `preventDefault` (`keepInlineEdit`): sem isso o `blur` encerrava a edição, a barra pulava de lugar antes do `mouseup` e
  o primeiro clique se perdia.
- `QuickBar` maior que o canvas: `paintQuick` chama `fitQuickBar` (`editor/quick-fit.ts`), que mede a largura natural
  de cada botão (`data-measure`), esconde os que não cabem numa linha (`data-over`) e mostra o "Mais" (`.sbq-more`,
  `data-overflow`); aberta (`data-open`), a barra mostra todos, em mais de uma linha. A conta é a `planQuickFit`
  (testada) e só é refeita quando a largura, o aberto/fechado ou o conteúdo mudam. O X da barra só a esconde
  (`quickOn`, `sbe:quickbar` no `localStorage`), sem tirar a seleção; o botão `panel-top` ao lado das ferramentas
  (seta/mão) liga e desliga.
- Alças de redimensionar (`.sbe-mediabox`, `startMediaResize` no `SiteEditor.tsx`): qualquer item selecionado tem alças nos
  4 lados e nos 4 cantos, e todas funcionam — a borda arrastada segue o ponteiro e a oposta fica (`resizeSide`: o lado em
  que o item está preso é medido com metade da largura, `anchorOf(el, true)`; alça desse lado anda o item junto com
  `translate`, que vale em tela larga). Nos **lados e nos cantos** isso vale também no item centralizado, como no Canva: só a
  borda puxada anda, o conteúdo se ajeita dentro (`k` = 0,5 no palpite do `translate`, `edgeDrift` corrige o resto), e
  no canto a quina oposta fica parada nos dois eixos (`fix`/`fixY`). **Itens** (`startBoxResize`: texto, botão, card): lados = largura (o texto quebra em
  mais linhas e cresce para baixo); em cima/embaixo = `minHeight` (a de cima cresce para cima); **cantos = escala** (`zoom`
  no `elStyles`): o mesmo formato, com letra, espaçamento e ícones juntos, e, como é proporção, vale sobre o tamanho que o
  template usa em cada aparelho (Tamanho → Escala no painel, com voltar a 100%). Exceção: a **caixa com itens dentro**
  (`holdsItems`: sem texto próprio, não é link/botão/mídia, e algum filho o clique pega sozinho — a área com imagem de
  fundo e o título dela) não escala, e a **caixa pintada** (`showsOwnBox`) tem alças próprias (`startPaintedResize`): os
  8 pontos mudam só a caixa, livres nos dois eixos até 8 px (Shift no canto = proporção), a borda oposta fica (medida, não
  calculada) e o que está dentro fica **parado na tela**, do tamanho que tem e à vista mesmo com a caixa menor que ele,
  como no Canva. `measureHeld` mede os filhos (`kidsToHold`, sem o véu que cobre a caixa) e `holdStill` devolve cada um:
  `holdSize` (largura e, se preciso, altura em px) e `translate`. Menor que o conteúdo, a altura vai em
  `clipHeight: "Npx visible"` (o formato antigo, sem `visible`, corta); com espaço, em `minHeight` (o texto que crescer
  depois ainda faz a caixa crescer). `clipHeight` e `holdSize` só valem em tela larga (`footprintCss`), e um tamanho
  novo posto por outro caminho os tira (`freshSize` em `tree.ts`). No tablet e no celular a caixa inteira é gravada só
  naquele aparelho (`onPreviewDevice`): a altura e o lugar dos itens foram medidos ali. O clique no cartão pintado pega o
  cartão, não a área invisível em volta (`outerBox`). A caixa sem pintura segue a regra antiga (`boxCorner`). As alças
  **sempre gravam a largura** (também `100%`) e `maxWidth: none`: apagar no 100% deixava aparecer a do estilo geral ou a
  do template, e o item encolhia do outro lado ao soltar. Em **qualquer canto** (texto e botão também) e em
  toda alça de foto, vídeo e caixa, `keepPlace` faz o item mudar sem mexer em nada em volta: tira o `stretch` da linha
  (`alignSelf: flex-start`, senão a altura era a da linha e o canto só mudava a largura) e devolve a diferença de
  tamanho na margem (`footprint: "Bpx Rpx Tpx"` — baixo, direita, cima —, `footprintCss`: só em tela larga e fora do
  `.sb-narrow`, como o `translate`; no aparelho vai para o `byDevice` pelo `splitMove`). Fora de grade e fileira a margem
  pode colapsar com a de fora (a foto da faixa do Resolvit): ela é corrigida medindo o topo de layout do que vem depois
  (`nextInFlow`, `offsetTop`). Em mosaico de colunas (`columnsAround`) a conta é conferida pelos outros cartões, porque
  um centésimo de pixel já troca um cartão de coluna. Os lados do texto e do botão seguem o fluxo. Trechos em linha:
  `h3 > a`, e o destaque que começa no meio de uma linha e continua na de baixo, escalam o título; célula escala a
  tabela (`wholeText`); a linha de título com `<br>` dentro vira `block`, não `inline-block`. Enquanto
  a alça arrasta, `stopTransition` desliga transição, ponteiro na página e o `transform` do hover simulado
  (`HOVER_CLASS`), que entravam na medida; `outerScale` converte px da tela em px do item dentro de algo escalado ou
  inclinado; link clicado no canvas não fica com foco (o `:focus` do template). Foto que
  preenche uma moldura que corta (`clipFrame`): as alças mudam a moldura. `min-height`/`max-height` do template na foto
  saem quando a alça grava a proporção (o `min-width` também). **Grupo ou vários itens** (`startGroupResize`,
  `data-kind="group"`): só as quinas; cada item escala em torno da quina parada da moldura (foto e vídeo na largura e
  proporção, o resto com `zoom`) e grava tudo numa edição só. **Imagens e vídeos** (`startElementResize`):
  cantos = tamanho sem cortar, mantendo a proporção que ela mostra (grava `height: auto`, senão a altura fixa do template —
  o logo do cabeçalho — voltava e achatava); lados, embaixo e em cima = corte (`aspect-ratio` de 0,1 a 10 + `cover`).
  Largura em % de `percentBase` (medida pondo 25% e 75%: a célula da grade, não a grade); quando a caixa em volta
  acompanha o item (absoluta, como o logo do Portal), o % seria circular e a largura vai em px. A coluna `fr` de grade
  que só cresce com o item em px (o mínimo do conteúdo), mas não encolhe com ele (1px) nem cresce com ele em 175%, não
  conta como acompanhar: vai em %, e a foto passa por cima da coluna sem espremer a do lado (Resultados reais do
  Resolvit). A imagem e o vídeo também passam da coluna (cantos e lados) até a borda da página, como os itens; mais
  largos que ela gravam `maxWidth: none` e `flexShrink: 0` (a fileira flex espremia de volta); em px (sem base de %),
  `wideWidthCss` também devolve `max-width:100%` no celular quando o `maxWidth` é `none`. Nos itens, os lados
  **passam da coluna** até a borda da página do lado para onde crescem (`150%`, com `maxWidth: none` para o `max-width`
  do template não segurar; centralizado vai até a largura da página e, ao bater numa borda, o `translate` o traz para dentro — `push`;
  voltando a ~100% a largura e esse `none` saem); no celular e no tablet estreito o item volta a caber na tela
  (`wideWidthCss`: `max-width:100%` até 860 px e no `.sb-narrow`). Em item pequeno as alças
  dos lados encolhem e as quinas ficam por cima.
- Área do carrossel no canvas (`carouselOf` no `SiteEditor`): os cartões cobrem a fileira inteira, então ela só dava para
  pegar pelas Camadas. Com o mouse em cima, `.sbe-areabox` (tracejado) e o botão `.sbe-areatag` ("Carrossel") a mostram e
  selecionam; clicar no espaço entre os cartões também (`pastClearGroupAt`). Vale para `data-sb-nav` e para a caixa que
  corta os lados com dois cartões ou mais na mesma linha passando da borda; é sempre o carrossel com as setas e as
  bolinhas (o `data-sb-nav`, ou a caixa que embrulha a fileira e as setas). O que ocupa o bloco inteiro (`fillsBlock`, o
  destaque de tela cheia) seleciona o bloco. A moldura de caixa que corta é a parte visível (`groupRect`). O lugar da cópia é decidido por
  `findCopyRoom` (`editor/copy-room.ts`), que aplica cada tentativa, mede a tela e desfaz: (1) margem no item ou na caixa que
  termina junto com ele; (2) lugar vazio encostado; (3) embaixo da caixa em volta; (4) o vazio mais perto no bloco. Só vale o
  lugar em que a parte visível da cópia não toca nenhum texto, foto ou botão. Item solto: abre espaço no fim do
  bloco e desce até o primeiro lugar livre. A medida é feita com o item em repouso (`calmHover`: sem o `:hover` que cresce) e
  segue o topo do bloco, porque a página pode rolar sozinha no meio da conta. Os `::before`/`::after` das caixas em volta
  (`display: contents`) não pintam. Trecho em linha copia o texto inteiro
  (`textAround`). O contorno do mouse acompanha transições quadro a
  quadro (`transitionrun` + `paintFollow`), some ao arrastar e é repintado a cada mudança do site.
- **Molduras** (como as do Canva): o catálogo é `model/frame-shapes.ts` (forma, desenho de trás e um ou mais lugares, em SVG
  próprio; letras e números em `frame-glyphs.ts`) e o bloco é o `mediaFrame` (`blocks/frames.tsx`, campos `media`…`media6`). Cada
  lugar tem `data-sb-frame="<campo>"` e uma máscara do tamanho dele, então o enquadramento muda só a foto. O painel é o
  `editor/FramesPanel.tsx`; a moldura entra solta (`placeShaped`, chave `frame:`), vazia. Moldura nova: acrescente em `FRAME_SHAPES`.
- **Encaixe da mídia** (`slotAt`, `trackSlot`, contas em `editor/frame-slots.ts`): parada `DWELL_MS` (0,5 s) sobre uma moldura, foto
  ou cartão, a mídia encaixa (prévia já no recorte da moldura); andou mais de 12 px sem soltar, sai; parou de novo, volta. Foto nova
  entra sem o enquadramento da anterior (`withoutPhotoFrame`). O ajuste por dois cliques mostra a foto inteira apagada
  (`paintWhole`, `.sbe-photo`), com cantos (`pullPhoto`) e "Soltar imagem" (`detachPhoto`).
- Lugar do item solto no tablet e no celular (`Block.seats`, `model/seat.ts`): sem ele, o item solto entra antes ou depois
  do bloco inteiro (≤ 860 px). Com ele, encosta num item do bloco (`at` = caminho `nth-child`): `after`/`before` abrem a
  margem nesse item, `over` fica por cima (selo na foto). Quem aplica é `renderer/seat-runtime.ts` (`window.sbSeats`:
  desfaz e refaz tudo, com `offset*`): no editor e nas prévias pelo `SeatFit`, no site publicado por um script que só entra
  nas páginas com `data-sb-seat`. Se o item `at` some do bloco, o solto volta a ficar antes ou depois.
- Sugestão desse lugar ("No tablet e no celular", `editor/SeatCard.tsx` + `editor/seat-suggest.ts`): `readNeighbors` lê no
  canvas junto do quê o item foi posto; `seatOptions` experimenta cada lugar na prévia do aparelho e só devolve o que não
  cobre texto, botão ou foto, não corta nada (slide de altura fixa) e não faz conteúdo passar por cima de outro. A prévia
  desenha o bloco e os vizinhos dele, porque há template em que um sobe sobre o outro. Foto ou desenho que já passava por
  baixo de um texto conta como fundo. `Seat.color` é a cor da caixa de texto naquele lugar (sai quando a pessoa escolhe
  outra). Abre em `suggestSeats`: texto, mídia, ícones, cópia solta, imagem presa ao bloco e fim do arrasto, só no
  Desktop e fora do "Só neste aparelho"; fechado no X, não volta sozinho para aquele item. Sem canto livre no canvas, abre
  recolhido (`fold`).
- Texto solto no vão entre dois blocos entra no bloco mais perto (`blockBeside`), e não no fim da página.
- Camadas ↔ canvas: o mouse numa linha acende a área (`hoverLayer`); clicar num cartão de carrossel fora da janela anda o
  carrossel até ele (`bringSlideIn`); item sem área na tela aberta ganha a etiqueta "fora da tela" (`elementGone`). Caminho de
  item (`ELEMENT_PATH`): até 20 níveis.
- Mover livre (`editor/free-move.ts`): no canvas, segurar e arrastar qualquer item muda `translate: Xpx Ypx` no estilo do bloco (`style`) ou do elemento (`elStyles`), sem mexer no fluxo. Encaixa nas bordas/centros vizinhos (guias rosa; Alt desliga), Shift trava o eixo, setas empurram 1 px (Shift 10 px); o painel "Posição" tem X/Y e "Voltar ao lugar original". Só vale em tela larga (`translateCss`: `@media (min-width:861px)`; `.sb-narrow` zera). Texto em linha ganha `display:inline-block` junto, senão o `translate` não vale. Desktop apenas: o arrasto fica desligado no preview de tablet/celular.
- Coluna lateral do `newsFeed` (portal, anúncios ligados): desenha até `SIDE_FIT_MAX` (12) laterais
  (`sideAdKeys`: `side`, `side2`, `side3`, depois espaços `side4`…) dentro de `.sb-news-sideads`, que ocupa só a altura que
  sobra ao lado das notícias (`flex:1 1 0` + interno `position:absolute` com `flex-wrap` em coluna e `overflow:hidden`: o que
  não cabe vai para uma coluna fora da vista). O `minRows` estica o feed para caber ao menos uma lateral embaixo de "mais lidas"
  (retângulo: 5 linhas); as além da escolha `adsSide`/`sideAds` têm `data-extra` e somem em tela estreita (`sideStacked` em `renderer/portal.ts`). No gerenciador, um
  `…:sideN` (N ≥ 2) sem tipo usa o tipo do `…:side` da mesma coluna (`columnType` em `blocks/ad-manager.ts`), com `offset`
  para cada espaço começar num anúncio diferente. `adsSide` (1/2/3) virou a **forma** dos anúncios da coluna
  (`SIDE_COUNT_OPTIONS`: retângulo 300×600, quadrado grande 300×300, quadrado 300×250); a quantidade é a que couber.
- Espaço que aceita mais de um formato (`AdBox` com `accepts`; na coluna, `COLUMN_ACCEPTS` = lateral + quadrado): a caixa
  toma a forma do que mostra (`slotMedia(...).format`: avulso ou tipo de quadrado → `sb-ad-square`). O `AdBox` marca
  `data-ad-format` (o formato do espaço, estável — a classe muda) e `data-ad-accepts`; o `scanSlots` lê os dois para o
  `AdSlot.accepts`, e o modal filtra os espaços por `slotAccepts` (passo 4, prévia, contagem dos formatos, editor de tipo).
- **Forma de cada espaço da coluna** (`SpotShape`: `quadrado` | `retangulo`): os espaços empilhados da coluna do `newsFeed`
  (lateral e coluna livre) recebem `column={sideCount}` no `AdBox`, que marca `data-ad-shape` com a forma de agora. A escolha
  fica em `theme.adsShapes` (JSON id do espaço → forma; `adShapes` lê, `withAdShape` grava): `retangulo` = `sb-ad-side
  sb-ad-tall` (300×600, regra `.sb-news-sidecol[data-ads] .sb-ad-tall` em `renderer/styles.ts`, mesmo com `adsSide` 2/3);
  `quadrado` = a caixa quadrada da coluna (`sb-ad-side` com `adsSide` 2/3, `sb-ad-square` com 1). Sem escolha, vale o de antes
  (forma da coluna ou do anúncio). O clique num espaço com `data-ad-shape` abre o `AdShapeDialog` (`editor/AdShapeDialog.tsx`):
  no canvas (`clickAd` no `SiteEditor`), trocar grava pelo `edit` (desfaz com Ctrl+Z) e "Continuar … e mudar a publicidade"
  abre o modal no espaço; na prévia do modal (`LivePreview` → `onShape`), trocar grava pelo `onSite` e, no passo 4 avulso,
  as duas opções também escolhem o espaço. `spotShapeSize` dá os tamanhos do aviso; o `scanSlots` guarda `AdSlot.shape`
  (a prévia mostra o ⓘ "Quadrado ou retângulo?" quando a página tem espaço assim). Ao lado do `shortVideos` e na vitrine
  (`squareAccepts`) não há `column`: só quadrado, sem aviso.
- **Espaços livres** (`…:free`, `…:free2`…; `isFreeSlot`): lugares vazios do portal que viram espaço com os anúncios
  ligados (`freeAdsOn`) — coluna da direita do `newsFeed` com `showSide: "no"` e `sideAd: "none"` (mesmo esquema de
  encaixe da coluna lateral, `data-free`), ao lado do `shortVideos` com `sideAd: "none"`, células vazias do `mosaic`
  (categoria com menos de 3 posts; CSS da vitrine passou para `>a` para não pegar o anúncio) e o `scoreStrip` automático
  sem jogos (faixa depois do `<section>`, escondida por `.sb-block:has(.sb-score)` quando o script traz jogos). Onde só
  cabe o quadrado, `squareAccepts` (quadrado; + lateral quando `adsSide` = 3, o mesmo 300×250). Sem tipo nem avulso, o
  `slotAds` pega os anúncios do 1º formato de `accepts` que tem tipo com espaço **no mesmo lugar** (`auto: true`); o
  `columnOffset` faz a coluna de baixo começar o rodízio depois das de cima. Fora do gerenciador o espaço livre fica
  vazio, e o `migrateAds` não o põe em tipo. No site publicado, sem anúncio para mostrar (`freeAdShows`), o bloco não
  desenha nada a mais. Cartão do `mosaic` excluído no editor (`display: none` no `elStyles`, lido por `hiddenPaths`)
  também deixa a célula para o anúncio.
- **Faixas livres do `newsFeed`**: `…:freetext`, `…:freetext2`… (formato `texto`, `TEXT_ACCEPTS`; `AdBox` com
  `format="texto"` e caixa de faixa) a cada `FEED_AD_EVERY` (4) linhas, nunca depois da última visível nem da última da
  lista — dentro do `<article>`, como último filho (`.sb-news-adrow`, `grid-column:1/-1`), para não mudar os caminhos
  `nth-child` dos `elStyles` nem o `*` dos itens repetidos, e para aparecer junto no "Mostrar mais"; e `…:freebanner`
  (faixa, `BANNER_ACCEPTS`) no fim da `<section>` (`.sb-news-adend`), menos no feed com `sideFlow`. `isFreeSlot` aceita
  `free(text|banner)?N`.
- **Espaços colocados pela aba Elementos** (`blocks/ad-space.tsx`, bloco `adSpace`, `part: true`; desde 28/12/2026 para
  **todos os usuários**, antes só o admin master): Elementos → Anúncios (Quadrado, Dois quadrados, Faixa larga, No meio
  do texto), em qualquer template ou site; a barra do espaço é o `editor/AdSpaceBar.tsx` (1/2, Crescer, Automático).
  Usuário da conta com nível de acesso precisa das funções Blocos e elementos (`layout`) e Anúncios (`ads`).
  `frontend/src/lib/site-builder/ad-placing.ts` escolhe a regra do site (`AdPlacing`) e passa `adPlacing` ao `SiteEditor`:
  - `all` (padrão): a descrita acima;
  - `legacy`: os sites de `LEGACY_AD_SITES` continuam como antes para quem os edita (a faixa automática no topo, sem
    Elementos → Anúncios); só o admin master coloca espaços neles. Tirar o id da lista passa o site para a regra nova.
  Os espaços usam nomes livres (`free`, `freebanner`, `freetext`…): vazios, não saem no site; sem tipo, mostram os
  anúncios do formato que já estão na página. **Dois quadrados** trocam pelo `AdShapeDialog`; sem altura para o
  300×600, a forma gravada em `theme.adsShapes` é `par` (o lugar exato dos dois). **Crescer** corta por CSS no fim do
  bloco. **No meio do texto** guarda em `at` o caminho `nth-child` do parágrafo, e o `renderer/seat-runtime.ts` abre o
  espaço (site e editor); com `auto`, repete a cada `every` parágrafos até `max`, nunca depois do último.
- **Coluna que continua (`sideFlow`)**: com anúncios ligados ela também tem `data-fit` e os `SIDE_FIT_MAX` espaços. Os
  blocos de baixo (`underSideFlow`) não ganham espaço livre na direita; marcam com `data-side-free` (`sideFreeAttrs`) o
  elemento até onde a direita fica vazia (`shortVideos` sem anúncio ao lado; `.sb-news-feed` do feed sem coluna). O
  `FLOW_FIT_JS` (`renderer/flow-fit.ts`) mede do topo dos anúncios da coluna até o fim do último bloco seguido marcado
  (ou das notícias do próprio feed) e grava `--sb-flow` + `data-flow-h`; o CSS então corta como na coluna comum. Sem
  o script (ou no celular, coluna com altura) ficam só os escolhidos (`:not([data-flow-h])`). Roda no `FX_RUNTIME`
  (site e prévia, com `ResizeObserver` no `.sb`/`main`) e, no modo de edição (editor e prévia do modal Anúncios, que não
  rodam os efeitos), pelo `FlowFit` (`renderer/FlowFit.tsx`, a cada desenho). A conta divide pela escala do zoom.
- Anúncios: botão "Anúncios" na barra do editor (e no painel do tema) liga `theme.ads = "on"`; desligado, nenhum espaço aparece.
- Aba **Mídia** (`editor/MediaPanel.tsx`): as mídias da conta e, ao lado, os **bancos de fotos** (`editor/StockPhotos.tsx`,
  `MediaLibrary.stock`). **Fotos grátis** (`frontend/src/lib/site-builder/free-photos.ts`) não precisa de chave nem conta:
  busca no Wikimedia Commons, que guarda também muitas fotos do Unsplash, do Pixabay e do Pexels, só o que dispensa
  crédito (CC0 e domínio público), sem escaneados e sem nudez (pelas categorias; excluir na busca custa 5 s). A busca sai do **navegador** (CORS com `origin=*`): o limite,
  200 pedidos por minuto, é de cada pessoa; pelo servidor seria um só, e menor. O texto em português vira termos em inglês
  por `photo-terms.ts` (o que a tradução erra ou fica melhor com dois termos) ou pelo Wikidata. A foto usada é **copiada
  para a biblioteca da conta** (`StockSource.copy`, `keepPhoto` no `SiteEditor`); se a cópia falhar, fica o endereço de lá.
  O Openverse foi descartado: sem cadastro, são 10 buscas por dia. **Pexels e Unsplash** são opcionais e só aparecem com
  **`PEXELS_API_KEY`** / **`UNSPLASH_ACCESS_KEY`** no `.env` do frontend (`stock-photos.ts`, rota `/api/site-builder/stock`).
  Limites por chave, somando todos: Pexels 200 buscas por hora e 20 mil por mês; Unsplash 50 por hora no modo demo e 1.000
  no de produção; por isso cada página fica 1 hora em memória. Regras do Unsplash: a foto é usada pelo endereço deles
  (`images.unsplash.com`, com o `ixid`; não copiar para o Storj), o uso é avisado (`trackUnsplash`) e o autor aparece com
  link no cartão.
- **Fotos pequenas nítidas** (`frontend/src/lib/site-builder/small-photos.ts`): foto grande mostrada em 80 px sai serrilhada
  em tela comum de computador, porque o navegador reduz tudo de uma vez. Quem desenha uma foto assim passa `px` ao `Img`
  (círculos `roundChips` = 80, foto do `columnist` = 112), que vira `data-sb-px`; ao publicar, `withSmallPhotos` grava
  versões WebP no tamanho de cada tipo de tela (`_sb/foto-…`) e põe o `srcset`. Só imagens do nosso bucket; se falhar,
  fica a original. Vale no site publicado (não no editor) e entra quando o site é publicado de novo.
- Botão "Vídeos" (no topo do painel esquerdo, junto das abas; no celular, na barra de abas de baixo; `editor/VideoModal.tsx`, aba "Automático" em `editor/VideoBotPanel.tsx`): lista vídeos, Shorts e lives do canal do YouTube do site (`theme.videoChannel`, JSON `{id,input,name}`) pelas playlists automáticas `UULF`/`UUSH`/`UULV`. Com **`YOUTUBE_API_KEY`** no `.env` do frontend (chave da YouTube Data API v3 no Google Cloud, restrita a essa API), vem tudo em páginas de 24 por `playlistItems.list` (1 unidade da cota por página; a cota grátis é 10 mil/dia); sem a chave, ou se a API recusar (cota, chave inválida), volta para o feed público com os 15 mais recentes (`fetchChannelVideos` em `frontend/src/lib/site-builder/youtube.ts`, rota `/api/site-builder/videos?channel=&kind=&page=`; parsers em `blocks/channel-videos.ts`). Link colado de Instagram, TikTok, Facebook, Vimeo ou `.mp4` (título e capa pelo oEmbed de YouTube/Vimeo/TikTok; Instagram e Facebook só com app aprovado pela Meta, ainda não feito). Cada vídeo vai para um ou mais lugares por `placeVideo` (`editor/video-places.ts`, puro, também usado pela IA em `colocar_video`): post (via `applyDraft`), item no topo de um bloco `shortVideos` e mídia no fim de um anúncio global ou de dentro dos posts; `videoUsage` diz onde o vídeo já está ("Está em:" no cartão). O `AdBox` desenha link de plataforma como `iframe` (`adEmbed`). **Robô de vídeos**: regras em `theme.videoBot` (JSON `{rules, seen, last}`, `editor/video-bot.ts`); o agendador interno (`lib/server/internal-scheduler.ts`, job `site-builder-video-bot`, a cada 30 min, com trava no Postgres) chama `/api/internal/site-builder/video-bot` (`Bearer CRON_SECRET`), que para cada site com regra ligada busca a 1ª página de cada lista usada, aplica `runVideoBot` numa transação com `FOR UPDATE` e republica (como a Produção de Conteúdo) quando alguma notícia sai publicada. Só vídeos com data depois do `since` da regra; cada notícia leva `origem: { em, pdc: "video:<id>" }`, o que faz o `saveSite` mesclá-la mesmo com o editor aberto (`postsQueChegaram`) e impede repetir o vídeo mesmo se o editor regravar o `theme.videoBot` antigo. Selo "Robô" na lista de posts (`PostList.tsx`).
  Bloco `adSlot` (`blocks/ads.tsx`, formato faixa/lateral/quadrado) e o `newsFeed` (prop `adItems`, abaixo de "Mais lidas") usam o
  `AdBox`: lista de imagens/vídeos que passam sozinhos, sem botões (rotação em `fx-runtime.ts`; imagem por N segundos, vídeo até o
  fim, mudo). Espaço sem mídia própria usa os anúncios do site inteiro (`theme.adsConfig`, JSON `{banner, side}`, editado no painel do tema); sem nenhum, some no site e aparece tracejado no editor. O template Portal tem a faixa em todas as páginas (exceto 404) e no layout de post/categoria. O campo `media` do painel aceita imagem ou vídeo; o
  vídeo (MP4/WebM, até 25 MB) vai por `uploadSiteVideo` e o tipo é lido pela extensão da URL. `serverActions.bodySizeLimit` = 30 MB.
- `categoryGrid.headImage` (opcional): imagem de fundo da faixa do nome em todos os cards (var `--cat-head-img`; só a variante `central` usa). Na `central` o card segue o original: foto a 50% que acende no hover (.5s), borda verde no hover, nome numa caixa de vidro fosco (`backdrop-filter: blur(10px)`) sobre a faixa com véu `#121212` 50%.
- `categorySearch.layout`: `wide` (busca larga e categorias ao lado, como na home) ou `compact` (busca na 1ª coluna e categorias na 3ª, como na página Blogs do original; 2 colunas no tablet, empilhado no celular).
- Âncoras: `Block.anchor` (painel "Âncora" no editor, validado por `BLOCK_ANCHOR`) vira o `id` do bloco no HTML; um botão com link `#nome` rola até ele (no editor, Ctrl+clique). Duplicar um bloco não copia a âncora. Ctrl+clique num `a[data-sb-video]` (play do `ctHero`) abre o vídeo no `VideoPopup` do editor; no clique comum, o painel "Conteúdo do item" acha os campos pelo texto/imagem do item e, num link, também pelo `href` (sem o `basePath`) — o play mostra "Vídeo do botão de play" e um botão mostra texto e link (`hintOf` em `SiteEditor.tsx`, `matchItem` em `Inspector.tsx`). Um campo com `related` (em `FieldDef`) leva junto os campos listados, na ordem da definição — ex.: no `mkHero`, clicar na foto abre também "Foto ao passar o mouse", que está vazia ou invisível até o hover. No canvas os iframes ficam com `pointer-events:none`; o clique acha o vídeo pela posição (`frameAt`) e casa o ID do embed com o campo do vídeo. A Atlas IA opera a âncora pela ferramenta `ancora_bloco` (guia em `src/ai/guide.ts`). O `NAV_RUNTIME` ignora o `popstate` que o navegador dispara em links `#…` (antes ele recarregava a página e voltava ao topo).
- Imagens de fundo via `cssUrl` (selos, cartões) recusam `;`: SVG gerado em `data:` URI vai como `data:image/svg+xml,<encodeURIComponent>`, sem `;utf8`.
- Popup de vídeo: qualquer link com `data-sb-video` (URL de player gerada por `popupVideoEmbed` em `blocks/youtube.ts`: YouTube sem cookies, Vimeo, ou o player oficial de TikTok, Instagram e Facebook — o mesmo `parseMediaSource` dos vídeos curtos) abre o vídeo num popup sobre a página (`nav-runtime.ts`, CSS `.sb-vpop` em `styles.ts`; fecha com X, Esc ou clique fora e devolve o foco ao botão). O palco é 16:9; TikTok ganha `sb-vpop-v` (9:16), Reels/IGTV `sb-vpop-ig` (9:19, o embed do Instagram tem cabeçalho e rodapé) e post do Instagram `sb-vpop-igp` (2:3). Autoplay: `autoplay=1&playsinline=1&rel=0`, no Facebook `autoplay=true`, no Instagram nenhum (o embed não aceita). Sem JS, ou com link que não é de um desses players, o `href` abre o vídeo normalmente. O runtime só aceita `src` que começa com um desses prefixos. Ao mudar o `NAV_RUNTIME`, suba `window.__sbNav` (e o número em `FxRuntime.tsx`) para a prévia trocar o script sem recarregar. O popup do editor (`editor/VideoPopup.tsx`, Ctrl/Cmd + clique) e o vídeo do `ol-video` em `fx-runtime.ts` seguem as mesmas regras. Vídeos do Vimeo com domínio restrito pelo dono não tocam fora do domínio dele.
- Vídeo na página (`iframe` de `inlineVideoEmbed`/`popupVideoEmbed`): os blocos com moldura 16:9 (`cpVideo`, motorista, outrolado, areaflix, funil do Raiz) passam `verticalFrameStyle(link)` na moldura — com vídeo em pé (`playerRatio`: TikTok e Shorts 9/16, Reels 9/19, post do Instagram 2/3) a moldura toma essa proporção com `max-width: 420px` no meio; vídeo deitado devolve `undefined` e fica o CSS do bloco. A grade `videoGrid` e o `channelVideos` (vídeo específico) passam a proporção pelo `frameProps`. Os rótulos dos campos de vídeo dizem "YouTube, TikTok, Instagram, Facebook ou Vimeo".
- **Vitrine de vídeos** (`kitVideoShowcase` em `blocks/kit.tsx`, CSS `.kit-vs-*` em `renderer/kit.ts`, Elementos → Vídeo): página de vídeos estilo streaming. O 1º item vira o destaque (`hero`), os outros os cartões (`cardFormat` poster/wide/vertical, `layout` row/grid); cada cartão é `a[data-sb-video]` (popup do `nav-runtime`). Capa por item (`cover`, `showcaseCover`): `auto` (padrão) = a do vídeo (`videoThumb` da URL, mesmo com `image` de exemplo guardada; sem capa no vídeo, a `image`), `custom` = a `image` escolhida. Capa do YouTube ganha `is-yt` (zoom 1.34 que tira as faixas do `hqdefault` em quadro em pé). Chips de categoria são rádios: o CSS filtra por `:has(input[value=N]:checked)` + `data-cat=N`, uma regra por chip até `SHOWCASE_MAX_CATS` (12) — sem JS. As setas da fileira usam um `<script>` fixo dentro do bloco (roda também na navegação sem recarregar, que só executa scripts de dentro do `.sb`). Fileiras extras em `rows` (lista dentro de lista: `title` + `items`, os mesmos `SHOWCASE_VIDEO_FIELDS`), desenhadas por `ShowcaseRail` em `.kit-vs-rows` (coluna com o mesmo `gap`); o filtro dos chips também esconde a `.kit-vs-rowbox` sem cartão da categoria. Aceita `autoVideo` (lista, só na 1ª fileira).
- `react-dom/static` (e não `react-dom/server`) renderiza o HTML estático: o Next recusa `react-dom/server` em código do app router.
- Links digitados pelo usuário passam por `safeUrl` (bloqueia `javascript:`/`data:`). Use-o em todo `href` novo vindo de props.

## Atlas IA (aba "IA")

O usuário conecta a **própria assinatura Claude** (Pro/Max) e conversa para editar o site e tirar dúvidas do editor.
Mesmo desenho do alfajuri: nenhuma chave de API do Atlas é usada.

```
navegador ── POST /api/site-builder/ai/chat (NDJSON) ──► frontend ──► claude-worker ──► claude -p
                                                            ▲                              │ MCP (stdio)
                                                            └── POST /api/site-builder/ai/tool/<turno> ◄── mcp-bridge
```

- **`services/claude-worker`** (fora dos workspaces; imagem própria, CD em `cd-claude-worker.yml`): um `CLAUDE_CONFIG_DIR`
  por usuário num volume (`claude-state`), login por `claude auth login` (link + código), um `claude -p` por turno **sem
  nenhuma ferramenta nativa** (`--tools ""`): só as do Atlas, via ponte MCP (`mcp-bridge.ts`). Remove do ambiente qualquer
  credencial de API (venceria o login e cobraria por token) e recusa subir sem `CLAUDE_WORKER_TOKEN`. Ver o README da pasta.
- **Ferramentas** (`packages/site-builder/src/ai/tools.ts`): `AI_TOOLS` + `runAiTool(site, nome, entrada)`, funções puras sobre o JSON
  do `Site` (reusam `editor/tree.ts` e `site-ops.ts`). Validam props contra o schema do bloco (`BlockDefinition.schema`) e o
  site inteiro contra `siteSchema` antes de devolver; erro vira mensagem para a IA corrigir. **Novo recurso do site = nova
  ferramenta aqui.**
- **Turno** (`frontend/src/lib/site-builder/ai/turns.ts`): o `/chat` recebe o site atual do navegador (inclui o que ainda
  não salvou), guarda uma cópia de trabalho em memória e a rota `/tool/<turno>` (autorizada só pelo token do turno) aplica
  cada ferramenta nela e avisa o navegador com `{type:"site"}`. O editor aplica com `edit(...)`, chave `ai:<turno>`:
  **um turno inteiro = um Ctrl+Z**. Durante o turno o editor trava (`sbe-ailock`) para a edição manual não ser sobrescrita.
- **Guia de contexto** (`packages/site-builder/src/ai/guide.ts`, `EDITOR_GUIDE`): onde fica cada ferramenta do editor, receitas
  ("como envio uma fonte?", "como coloco anúncios?") e o que a IA pode/não pode fazer. Entra inteiro no prompt de sistema
  (`prompt.ts`). **Ao criar ou mover qualquer recurso/botão/painel do editor, atualize este arquivo.** Os tipos de bloco não
  ficam nele: a IA os lê pela ferramenta `tipos_de_bloco`.
- A IA **não** envia arquivos, publica, nem mexe em domínio/servidor/DNS (o guia manda explicar o passo a passo).
- Acesso: mesmas regras do criador (admin; `getBuilderUser`). Conversa guardada só em `localStorage` por site.

Variáveis do **frontend** (`.env`): `CLAUDE_WORKER_URL` (ex. `http://claude-worker:3000`), `CLAUDE_WORKER_TOKEN` (o mesmo do
worker), `ATLAS_AI_CALLBACK_URL` (como o worker enxerga o frontend; padrão `http://frontend:3000`). Sem as duas primeiras a aba
mostra "Atlas IA indisponível". O worker recebe só `CLAUDE_WORKER_TOKEN` (sem `env_file`, para não ver segredos do app).

## Posts da Produção de Conteúdo (PDC)
O PDC (repo `Grupo-SIM/producaodeconteudo`, sistema separado) publica posts nos sites da **conta master** por uma API de máquina; nada do PDC aparece no painel do Atlas.
- Auth: `Authorization: Bearer PDC_API_TOKEN` (mínimo 32 caracteres; sem a variável a API responde 503). O usuário é sempre o master (`MASTER_ADMIN_EMAIL` + `isAdmin`, em `lib/pdc/auth.ts`), nunca vem na requisição.
- `GET /api/pdc/sites`: sites do Criador e WordPress do Plesk ligados aos domínios da organização.
- `POST /api/pdc/posts`: `inserirPostExterno` (pacote, `src/import/post-externo.ts`) converte o Markdown em blocos no formato do layout do site, grava em `content.posts` com id `pdc-<id>` (reenviar atualiza, não duplica) e republica pelo mesmo caminho da reativação da hospedagem (`runPublish` com `skipHostingCheck`). Site suspenso ou nunca publicado: só salva. WordPress: WP-CLI com argumentos em lista direto na CLI do Plesk (`lib/pdc/publicar-wordpress.ts`), meta `pdc_id` evita duplicar.
- Editor aberto: o `saveSite` recebe `abertoEm` e mantém os posts com `origem.em` mais novo que isso (o autosave do editor não apaga o post que chegou); o editor junta esses posts ao estado e avisa com um toast.

## Banco

- `builder_sites` (`0010_site_builder.sql`): um registro por site, conteúdo inteiro em `content jsonb`.
- `builder_publications` (`0011_site_builder_publications.sql`): domínio + servidor de cada site.
- `builder_hosting_subscriptions` e `builder_publish_jobs` (`0012_site_hosting.sql`): assinatura mensal da hospedagem do Atlas e reserva idempotente da publicação que aguarda pagamento. A migration também adiciona `suspended_at` à publicação.
- O banco é produção. Quem aplica é o Breno: `node scripts/apply-sql.mjs frontend/drizzle/0010_site_builder.sql`, depois a `0011` e, para este fluxo, `node scripts/apply-sql.mjs frontend/drizzle/0012_site_hosting.sql`.

## Publicação

`startPublishCheckout` (`publish-checkout-actions.ts`): o usuário escolhe endereço (domínio já gerenciado, subdomínio grátis ou domínio novo pesquisado com preço real) e o destino. A VPS própria só aparece quando foi contratada no Atlas e está em dia; a VM do Atlas só aparece com host e mensalidade configurados. Se não houver cobrança, chama `runPublish` imediatamente. Caso haja registro de domínio e/ou primeiro mês de hospedagem, cria uma única fatura e um `builder_publish_jobs`: o checkout paga primeiro e `fulfillSitePublishInvoice` registra o domínio, entrega uma vez só e ativa a assinatura de hospedagem.

`runPublish` valida dono do site e do domínio → `exportSiteToStatic` →
`deploySite` (`lib/site-builder/deploySite.ts`, mesmo padrão SSH/SCP do `setupSentinela`, com `execFile`
para rodar no Node do container) → DNS A no Cloudflare → grava `builder_publications`.

**Assinatura mensal da hospedagem** (`lib/server/site-hosting/`: `policy.ts` decide, `renewal.ts` executa, `shared.ts` reconhece a fatura). Publicar na VM do Atlas exige assinar pelo valor de `SITE_BUILDER_HOSTING_MONTHLY_BRL`, que fica congelado na assinatura (`amount_brl`); mudar a variável só vale para assinaturas novas.

- As faturas são `type: "subscription"` com referência `SITE-…` / `SITE-REN-…`, mas **não são plano**: quem busca `plans` pela referência precisa testar `isSiteHostingInvoice` antes. Só cartão (nem PIX nem boleto), inclusive quando o domínio vai junto.
- `rememberSiteHostingCard` grava o cartão que pagou na fatura, e a entrega o passa para `config.cardToken`. Pagar uma renovação com outro cartão troca o cartão da assinatura.
- Scheduler (`lib/server/internal-scheduler.ts`, ligado por `src/instrumentation.ts`; exige `CRON_SECRET`; esta rotina e a do e-mail profissional rodam sempre, as demais só com `INTERNAL_SCHEDULER_ALL=true`) a cada 15 minutos: aviso 3 dias antes; no vencimento, cobra no máximo **uma vez por dia** (`config.lastAttemptDay`); recusado, abre a carência e avisa; passada a carência, troca o site pela página de suspensão. Cobrança sem resultado definitivo fica em `processing` e é só conciliada, nunca repetida. A fatura de renovação continua pagável depois de vencida (`checkoutDeadlineCondition`); ao pagar, o site volta sozinho.
- Cancelar (Minhas Assinaturas, ou tirar o site do ar): em dia, `config.cancelAtPeriodEnd` e o site fica até o fim do mês pago; em atraso ou suspensa, encerra na hora. Com `SITE_BUILDER_HOSTING_FREE=true` ninguém é cobrado nem suspenso.

A senha SSH de uma VPS do usuário só existe na publicação sem cobrança; uma entrega pós-checkout usa a chave do Atlas e nunca persiste essa senha.

Premissa: as VPS rodam **caddy-docker-proxy** com `/srv/www` visível ao container no mesmo caminho e o
arquivo de configuração do Caddy em `/opt/caddy/atlas.conf`. Para cada site o script remoto (`lib/site-builder/caddy.ts`):

1. sob `flock`, confere que o domínio não está configurado no `atlas.conf` fora do Atlas (se estiver, aborta);
2. extrai os arquivos em `/srv/www/<dominio>.new-*` e troca `/srv/www/<dominio>`. No **deploy local** (`local: true`: o
   Atlas roda na própria VM dos sites) não há pacote: o Node grava os arquivos direto nessa release (`releaseDir`,
   `writeSiteFiles`, 32 de cada vez) e o script (`buildDeployScript` com `archive: null`) só confere e troca. Empacotar
   65 MB de um portal de ~280 páginas levava ~5 s, mais ~1 s para extrair; se o script falhar, a release é apagada;
3. substitui (ou acrescenta) no `atlas.conf` o bloco do site, entre os marcadores
   `# BEGIN atlas-site <dominio>` / `# END atlas-site <dominio>`, guardando backup em `atlas.conf.bak`.
   O arquivo é regravado no mesmo inode, então funciona mesmo montado no container.

**Tempo da publicação.** Gerar o HTML desenha cada página com o mesmo objeto do site; o que depende só do site é
calculado uma vez por objeto (`WeakMap`): `fontStylesheet` (faz `JSON.stringify` do site inteiro para achar as
fontes, ~60% do tempo de gerar num portal antes do cache) e `originsOf`. O site é imutável (o desfazer do editor já
depende disso): ao mudar um cache desses, não altere o site no lugar. Republicar no mesmo domínio, servidor e tipo
(`builder_publications` com status `published`) confere o DNS em paralelo com a geração; na primeira publicação ou ao
trocar de endereço/servidor o DNS continua só depois do site estar servindo (o certificado sai no primeiro acesso).

O bloco serve `root * /srv/www/<dominio>` com `file_server`, gzip e `404.html`; `www.` só entra na raiz de domínio próprio.

Em "Domínio da minha conta" o cliente pode preencher um subdomínio (`blog` + `exemplo.com` → `blog.exemplo.com`). A
publicação continua `kind: "domain"`, com o endereço completo em `domain`; `findManagedParentDomain`
(`lib/server/domains/cloudflare-dns.ts`) acha o domínio da conta que o contém e valida a posse. `configureSiteDns` cria
só o registro do subdomínio na zona do domínio pai (sem `www`), e despublicar, manutenção e suspensão usam
`isManagedApex` para decidir se o `www.` entra. A tela lista os subdomínios que já existem no DNS do domínio escolhido
(`getAccountSubdomains` → `listAccountSubdomains`, em `lib/site-builder/account-subdomains.ts`), marcando "este site",
"outro site" (não dá para escolher) e "em uso" (aponta para outra coisa). Publicar num subdomínio que já aponta para outro
lugar devolve `dnsConflict` e só segue com `replaceDns: true`, depois que o cliente confirma substituir; aí
`configureSiteDns` remove o A/AAAA/CNAME antigo de outro tipo antes de apontar.
As páginas (`*/`, `*.html`) e a 404 saem com `Cache-Control: no-cache` (o navegador guarda, mas revalida pelo ETag e
recebe 304 se nada mudou). Sem cabeçalho, o navegador usava o cache heurístico: quem abria o link de um post antes de
ele ser publicado continuava vendo o 404 guardado por vários minutos depois da publicação. As páginas de manutenção e de
suspensão também são `no-cache`. Um site já publicado só recebe o bloco novo na próxima publicação.
O HTTPS é automático (Let's Encrypt no primeiro acesso, depois do DNS propagar) — não há passo de certificado.
**O script não recarrega o Caddy**: o caddy-docker-proxy relê o arquivo base no próximo ciclo de polling
(`--polling-interval`, 30 s por padrão). Se as VPS usarem outro valor ou desligarem o polling, o site só aparece
após um reload manual. Um bloco inválido no `atlas.conf` derruba todos os sites da VPS: por isso o bloco é
gerado só de domínio validado, com backup a cada deploy.

Variáveis de ambiente (ver `lib/site-builder/config.ts`):

- `SITE_BUILDER_BASE_DOMAIN` e `SITE_BUILDER_CLOUDFLARE_ZONE` — subdomínios grátis (`<nome>.<base>`).
- `SITE_BUILDER_ATLAS_VM_HOST` (ou o nome antigo `SITE_BUILDER_ATLAS_VM_IP`) — IP **ou hostname/CNAME** (ex.: `vps.simintermediacoes.com`) da VM do Atlas que hospeda sites; com hostname o DNS do site vira CNAME. Sem ela, a hospedagem do Atlas fica desligada.
- `SITE_BUILDER_HOSTING_MONTHLY_BRL` — mensalidade em reais da hospedagem do Atlas (aceita `29.90` ou `29,90`). Junto do host, habilita essa opção e cobra o primeiro mês no checkout.
- `SITE_BUILDER_HOSTING_GRACE_DAYS` — dias após uma cobrança mensal falhar antes de suspender o site (padrão: `5`).
- `SITE_BUILDER_HOSTING_FREE=true` — libera a hospedagem do Atlas de graça para todos (publicar não exige assinatura e a renovação não cobra). Para cobrar, deixe ausente ou `false`.
- `SITE_BUILDER_SSH_KEY_PATH` — chave privada do Atlas para acessar as VMs.
- `SITE_BUILDER_DEPLOY_MODE=local` — o Atlas roda **na própria VM** dos sites: o script de deploy roda dentro do container (bash), sem SSH/chave. Exige montar `/opt/caddy:/opt/caddy` no container.
- `SITE_BUILDER_WEB_ROOT` / `SITE_BUILDER_CADDY_ROOT` — pasta dos sites na VM e o mesmo caminho como o container do Caddy a enxerga (ex.: `/opt/caddy/sites` e `/config/caddy/sites`; padrão `/srv/www` nos dois).
- `SITE_BUILDER_CADDYFILE` — arquivo do Caddy onde os blocos dos sites são gravados (padrão: `/opt/caddy/atlas.conf`). Caminho absoluto; vale para o Atlas e para os scripts remotos.

Notas de segurança:

- Todo domínio que vira caminho/bloco do Caddyfile/argumento remoto passa por `assertValidDomain`/`assertValidNetwork` (`caddy.ts`, testado em `caddy.test.ts`).
- A senha SSH da VPS do usuário é usada só na chamada (`sshpass -e`, fora da lista de processos) e nunca gravada;
  mensagens de erro têm a senha removida antes de voltar ao navegador.
- `StrictHostKeyChecking=no` segue o padrão do Sentinela (VPS recém-criadas).

## Pendências conhecidas

- As imagens do `controle-motorista` (logo, fundos, carrossel, pilares, depoimentos…) ainda apontam para o WordPress original (`motorista.simintermediacoes.com/wp-content/uploads`): copiar para o storage. O hero usa a imagem 1920×1080 no tamanho natural, no canto superior esquerdo (como o original, que não define `background-size`).
- **Lottie no editor, parada** (17/12/2026): no editor o bloco Lottie (e o mapa do Atlas) sai com o mesmo HTML do site
  (`data-sb-lottie`, sem filho; antes era um quadro tracejado "Animação Lottie"), e `useLottieStill` (`editor/lottie-still.ts`,
  chamado no `SiteEditor`) baixa o mesmo player do site (`lottie_light` 5.12.2 do cdnjs, só se o canvas tiver alguma) e
  desenha cada uma parada no quadro do meio (`stillFrame`; no começo muitas ainda estão entrando), acompanhando o canvas por
  `MutationObserver` (bloco novo, endereço trocado, bloco removido). O SVG entra como 1º filho, como no site: os caminhos
  `nth-child` dos estilos batem. No editor o SVG não recebe clique (`pointer-events:none`): o clique pega a área da animação,
  que na árvore de camadas e no painel se chama "animação" (`dom-tree.ts`, `itemName`). Sem rede ou JSON inválido, fica o
  tracejado (`::before` do editor até `data-lot-still`).
- As imagens e os 2 JSON Lottie do `seguidores-em-alta` são servidos de `frontend/public/seguidores-em-alta/` em `atlashosting.com.br`: só aparecem nos sites depois do deploy do frontend.
- As imagens do `marketing-raiz` ficam em `frontend/public/marketing-raiz/` (321 WebP): o deploy precisa servir essa pasta em `https://atlashosting.com.br/marketing-raiz/`. A captura de e-mail do funil não tem backend: informe a URL do formulário da ferramenta de e-mail marketing. Página sem cabeçalho/rodapé (`bare`): aba Páginas → Configurações da página → "Sem cabeçalho e rodapé do site" (a IA: `editar_pagina` com `sem_cabecalho`).
- As imagens do `pagatg` (logo, ícones, fotos, fundos, `.avif` das taxas) ainda apontam para `pagatg.com/wp-content/uploads/2025/04`; copiar para o storage.
- Despublicar (remover pasta em /srv/www e o bloco do atlas.conf).
- `fundacao-semente-viva`: fotos do Unsplash (placeholders), PIX e QR de exemplo (o editor avisa), CNPJ `00.000.000/0001-00` e contatos fictícios; formulário de contato sem backend (informe a URL no bloco); o mapa é um iframe do Google Maps pelo endereço.
- As imagens do `sim-intermediacoes` (logo, fotos, 40 miniaturas de vídeo, logos e prints dos carrosséis) ainda apontam para o WordPress original (`simintermediacoes.com/wp-content/uploads`); copiar para o storage. O `fx` do template depende da ordem dos filhos de cada bloco (comentada em `blocks/sim*.tsx`).
- As imagens do `outro-lado-internet` (fundos por tela, selos, 10 do carrossel) ainda apontam para o WordPress original (`lp.centraldomarketing.com/wp-content/uploads`): copiar para o storage. O painel branco da oferta continua desenhado no fundo `Limpa-5-scaled.jpg` e pode aparecer por trás do cartão em certas larguras; se incomodar, trocar por fundos sem o painel.
- Imagens do template spyhacker ainda apontam para `007spyhacker.com/wp-content/uploads`; as do `blog-viagens` apontam para `images.unsplash.com`. Copiar ambas para o storage.
- As imagens do `zyrion` são placeholders; as originais (lista em `plans/zyrion-imagens.md`) só entram depois de aprovadas e copiadas para o storage (trocar em `images.ts`). Campo do autor (`zyAuthor`/`zyAvatar`) no painel do tema.
- `holofote`: fotos e anúncios são placeholders do Unsplash (trocar em `images.ts`/no painel de anúncios); formulários de contato e newsletter sem backend (informe a URL de envio nos blocos); paginação numerada de resultados, comentários e animação de altura do "Ler resumo" não existem; falta conferir lado a lado com o original os itens marcados **[medir]** no prompt (`plans/hugogloss-prompt.md`).
- O `magma` só funciona no site publicado depois do deploy do `frontend/public/magma/` e do cabeçalho de CORS em `next.config.js` (as URLs apontam para `https://atlashosting.com.br/magma/`). Em `next dev` a prévia carrega o runtime da mesma origem, mas as capas e o avatar vêm de produção.
- As fotos do `margem` são de demonstração e apontam para `images.unsplash.com` (lista em `plans/margem-imagens.md`). Copiar para o storage — o destino precisa mandar `Access-Control-Allow-Origin`, porque as fotos do túnel viram textura WebGL.
- As imagens do `vsl-milionario` (fundos, ícones 3D, fotos dos depoimentos, capa do vídeo, camadas decorativas) ainda apontam para `ebookvslmilionario.centraldomarketing.com/wp-content/uploads/2025/04`; copiar para o storage. O vídeo (Vimeo `1088175788`) pode ter domínio restrito pelo dono.
- As imagens do `gatilhos-mentais` (fundos do hero, fotos dos gatilhos, bônus `gatilho-3/4/5.png`, selos, fotos dos reviews) ainda apontam para `ebookgatilhosmentais.centraldomarketing.com/wp-content/uploads/2025/04`; copiar para o storage. `Gatilho-1.png` não existe no original (devolve HTML) e ficou de fora. O vídeo (Vimeo `827825930`) pode ter domínio restrito pelo dono.
- As imagens do `academia-do-corte` (hero, fotos P&B, ícones dos diferenciais, mosaico, fotos dos reviews em `2026/05/`, selos) ainda apontam para `academiadocorte.centraldomarketing.com/wp-content/uploads`; copiar para o storage. Trocar o logo "The Dapper Barbershop" (hero e marca d'água) por um próprio e confirmar o título cortado "Técnica de Movimento c".
- As imagens do `grana-na-hora` (fundos, mosaico e imagens do hover, slider, passos, fotos dos depoimentos) ainda apontam para `grananahora.centraldomarketing.com/wp-content/uploads/2025/04`; copiar para o storage. O checkout é o da Ticto do original (`payment.ticto.app/O291624A0`) e os bônus são neutros (trocar pelos reais do cliente no inspetor).
- As imagens dos 8 cartões, dos destaques, da textura e do logo do `viral-pack` ainda apontam para `viralpack.centraldomarketing.com/wp-content/uploads/2025/04`; copiar para o storage e confirmar a licença das fotos de banco. O mosaico do hero e o mockup são neutros: cada cliente deve pôr as próprias imagens.
- As imagens do `consultoria-financeira` (ondas, pílula, foto, fotos de bônus e depoimentos, textura, selos) ainda apontam para `consultoriafinanceira.centraldomarketing.com/wp-content/uploads/2025/04`; copiar para o storage.
- Edição de texto direto no canvas (duplo clique) e seleção por elemento: hoje a unidade é o bloco; texto muda no painel.
- Passos de progresso reais na criação.
- Arrastar e soltar existe só nas camadas (blocos, inclusive aninhados, e itens da lista "Adicionar bloco"); itens soltos dentro de um bloco (ex.: um card do feed) e a troca de ordem dos itens dentro de um bloco ainda não (o canvas só desloca, não reordena).

## Exclusividade de templates e revenda

Regras de negócio (decididas com o Breno):

- O admin escolhe em `/admin/exclusividade` quais templates aceitam exclusividade e o preço anual de cada um (`template_exclusivity_settings`). Templates sem exclusividade ficam livres para todos.
- Categorias na mesma tela: cada template é **Normal**, **Premium** ou **Exclusivo**. Exclusivo é a exclusividade ligada (selo e contorno dourados na galeria). Premium fica em `template_categories` (`category = 'premium'`, migration `0025_template_categories.sql`): selo e contorno roxos e o filtro "Premium" na galeria, grátis por enquanto. Só o admin master (`isMasterAdmin`) muda o Premium; quem tem "Exclusividade" em edição continua alternando Normal e Exclusivo. Um template não é Premium e Exclusivo ao mesmo tempo. Sem a tabela, `getPremiumTemplateIds` devolve vazio e nada quebra.
- **Excluir templates do WordPress da lista** (modo Dev, lado WordPress): grava o id em `builder_hidden_templates` (migration `0026_builder_hidden_templates.sql`) e a galeria o mostra só em "Excluídos". Nada é apagado: `getTemplate` continua achando o template, os sites que o usam seguem editáveis e "Voltar para a lista" apaga a linha. Só quem pode editar templates do WordPress (`mayEditTemplate`) usa. Sem a tabela, `getHiddenTemplateIds` devolve vazio.
- A compra cria uma reserva de 24h (`template_exclusivities.status = reserved`) e uma fatura `type: "subscription"` com `metadata.templateExclusivity`. O índice único parcial garante um único dono "vivo" por template.
- Ao ativar, os sites de **outros** usuários com o template ganham 7 dias (`builder_sites.exclusivity_deadline_at`) e são avisados por notificação + e-mail. Vencido o prazo, o site sai do ar (`takeDown`, libera o endereço), a hospedagem paga é cancelada e o site fica bloqueado (`exclusivity_blocked_at`; editor, `saveSite`, `runPublish` e `startPublishCheckout` recusam). O conteúdo não é apagado.
- Revenda: o dono define o valor mínimo de venda (≥ piso `system_config.template_resale_min_price_brl`, padrão R$100). Comprador e dono negociam por propostas/contrapropostas (`template_proposals` + `template_proposal_events`), sem ver o nome um do outro. Proposta sem resposta expira em 7 dias; depois do aceite o comprador tem 48h para pagar.
- O comprador paga **só o valor fechado** e nunca vê a taxa: a taxa do Atlas (`system_config.template_resale_fee_percent`, padrão 10%, congelada em `template_proposals.fee_percent` no aceite) é descontada da parte do vendedor, que recebe valor fechado − taxa na carteira (`wallet_entries`, `sellerNet`/`saleCredit` em `rules.ts`). A taxa não vai para o navegador do comprador (`ExclusivityView` não a carrega; a página da proposta só a passa ao vendedor). O vendedor vê a conta ao digitar o valor mínimo (`MinPriceForm`), na contraproposta e no aceite. Propostas aceitas antes dessa regra têm fatura com a taxa por cima: `saleCredit` detecta pela fatura e credita o valor fechado inteiro. O comprador começa um ciclo novo de 12 meses. O site do vendedor segue a regra dos 7 dias.
- Anuidade: fatura 15 dias antes do vencimento, lembretes (sino + e-mail ao dono) em 7 e 1 dia e cobrança automática no cartão salvo (o token vem de `rememberExclusivityCard` no checkout). O checkout aceita PIX e cartão em toda fatura de exclusividade. Sem pagamento: 7 dias de carência (o vencimento da fatura é estendido até o fim da carência, para continuar pagável), e-mail ao admin master (`MASTER_ADMIN_EMAIL`) e depois `expired`, com novo e-mail ao admin. Aí o template volta a ser público, as propostas são canceladas e os sites bloqueados são liberados (sem republicar). O site do ex-dono continua no ar.
- O admin pode retirar a exclusividade (ou cancelar a reserva de checkout) pelo botão ao lado do dono em `/admin/exclusividade` (`revokeExclusivity` em `renewal.ts`). O registro vira `expired`, as faturas pendentes dessa exclusividade expiram, as propostas são canceladas, os sites bloqueados são liberados e o dono recebe um aviso. Não há estorno automático: um pagamento que chegar depois cai em "pago sem entrega" e avisa o admin. O template continua aceitando exclusividade, agora sem dono.
- Exclusividade nunca gera comissão de afiliado.

Código: `frontend/src/lib/template-exclusivity/` (`rules.ts` é puro e testado). Entrega pós-pagamento pelo desvio no início de `fulfillSitePublishInvoice`. Ciclo de vida no job `template-exclusivity` do `internal-scheduler.ts` (a cada 15 min, rota `/api/internal/template-exclusivity`). Notificações in-app ficam em `notifications` (`lib/notifications/inbox.ts`, sino no `Topbar`). A carteira única (`lib/wallet/balance.ts`, página `/carteira`) soma comissões e vendas e usa o saque Simpay do afiliado.

## Sincronizar fotos

Botão "Sincronizar fotos" no topo do editor (só com `onSyncMedia`, que o editor de sites e o de
templates passam). Serve para
sites importados de um WordPress que vai sair do ar: `externalImageUrls` (`packages/site-builder/src/editor/media-sync.ts`)
acha no JSON do site inteiro (blocos, tema, páginas e o HTML dos posts) os links http(s) de imagem que não são do Atlas
(`isOwnMediaUrl`: `*.storjshare.io` e `*.atlashosting.com.br`). O editor manda em lotes de 6 para
`POST /api/site-builder/sites/[siteId]/sync-media`, que baixa cada uma (`importRemoteImage` em
`lib/site-builder/media-import.ts`: só endereços públicos — `isPrivateAddress` barra rede interna, também nos
redirecionamentos —, até 20 MB, 20 s) e grava no Storj na biblioteca do dono do site (GIF fica GIF, o resto vira WebP).
No fim, `replaceMediaUrls` troca os links numa alteração só (salva sozinha; Ctrl+Z desfaz). As que falharam ficam com o
link antigo e aparecem num aviso. O site no ar só muda depois de publicar. No modo Dev o editor de templates usa
`POST /api/site-builder/templates/[templateId]/sync-media` (só `getTemplateEditor`; biblioteca de quem edita) e a troca
vai para o rascunho — vale para novos sites depois de "Publicar no template". As duas rotas usam `syncMediaResponse`
(`lib/site-builder/sync-media.ts`); o motivo de cada falha vem de `failureReason`, que lê o `cause.code` do `fetch`
(certificado vencido, certificado inválido, site que não responde).

**Fotos de site de origem que saiu do ar** (`templates/photo-swaps.ts`): o marketingraiz.com deixou de entregar as
fotos aos navegadores (certificado vencido em 2026-12-09; quem ainda as via tinha cópia em cache — por isso "quebra no
Safari e não no Chrome"). O template Marketing Raiz não usa mais nenhuma imagem de lá: usa **cópias das mesmas fotos** em WebP servidas pela
Atlas (`MEDIA_BASE` em `marketing-raiz/images.ts`, arquivos em `frontend/public/marketing-raiz/`). Cada troca fica em
`MARKETING_RAIZ_SWAPS` (link antigo do WordPress → cópia da Atlas: as 286 fotos dos posts, listadas em
`post-photos.ts`, mais as de layout), registrado por template em `BY_TEMPLATE`. As fotos do Unsplash que o template
usou por alguns dias **não** voltam para as originais: os mesmos ids aparecem em outros templates e o mapa é global
(`DEAD_PHOTO_SWAPS`), então trocá-los estragaria esses sites; quem salvou com elas continua com fotos que funcionam.
`swapDeadPhotos(site, templateId)` aplica as trocas ao **ler** o template do banco (`getTemplateOverrides`,
`getTemplateDrafts` e `latestTemplateSite`, por onde passam abrir o editor, buscar a versão nova e o conflito ao salvar:
a junção entre pessoas nunca vê os links antigos como alteração), sem regravar nada. Sites já criados: o
"Sincronizar fotos" troca primeiro as que estão em `DEAD_PHOTO_SWAPS`, sem baixar, e baixa só o resto. Para outro
template na mesma situação, faça o mapa dele e registre em `BY_TEMPLATE`.

