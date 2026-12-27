# Equipe e permissões por área

Em **Administração → Usuários** o admin (e quem tem acesso de edição a "Usuários") cria usuários de equipe com acesso
por área: **Visualizador** (só consulta), **Editor** (cada área em Visualiza ou Edita) e **Administrador** (edita tudo,
inclusive Usuários e cria outros). Tela: `frontend/src/app/(auth)/admin/users/TeamManager.tsx`.

## Peças

- **Catálogo** (`lib/permissions/catalog.ts`): fonte única das áreas (chave, rótulo, descrição, ⚠ `sensitive`),
  `resolveLevels` (perfil + "todas as áreas" + permissões soltas → nível por área) e `areaForAdminPath`.
  Área com `available: false` aparece "em breve" e **não pode ser concedida** (o painel do cliente ainda não checa).
- **Regra de concessão** (`lib/permissions/grant.ts`, `normalizeGrant`): ninguém concede mais do que tem; "todas as áreas"
  deixa Usuários de fora; Administrador só por quem edita tudo; área inexistente é recusada.
- **Acesso** (`lib/permissions/access.ts`): `hasAreaAccess(user, área, 'view'|'edit')`, `requireAreaPage` (páginas),
  `requireAreaAction` (ações), `hasAnyAdminArea`/`viewableAdminAreas` (sidebar e painel /admin), `levelsFor`.
  Admin completo (`isAdmin`) tem tudo sem consultar o banco.
- **Ações de equipe** (`admin/users/team-actions.ts`): criar, editar (senha opcional, derruba sessões) e remover (suspende,
  apaga senha e permissões). Toda ação refaz a checagem; o alvo tem que estar na árvore de quem chama.
- **Banco**: `user_access` (quem criou, perfil, `access_all`) e `user_area_permissions` (área → view|edit), migration
  `frontend/drizzle/0015_user_access.sql`. A tabela `users` **não muda**: nenhuma consulta de usuário depende destas
  tabelas, e se elas não existirem o usuário de equipe fica sem acesso (silenciosamente) e o resto do sistema segue.

## Áreas que só o master concede

`admin_templates` ("Editar templates (modo Dev)") está em `MASTER_ONLY_AREAS` (`lib/permissions/catalog.ts`): só o admin master
(`lib/permissions/master.ts`) concede, uma pessoa por vez; não entra em "Todas as áreas" nem no perfil Administrador; outro admin
completo também não a tem. Não tem página própria em `/admin` (fica fora de `ADMIN_AREA_KEYS`), mas abre o painel `/admin` com o card
**Sites de clientes** (`hasAnyAdminArea`); para editar templates, a chave Modo Dev em Criador de Sites → Novo site. Detalhes em `docs/development/site-builder.md`.

## Regras que não podem quebrar

- **Server Actions são POSTs públicos.** A checagem de área vai dentro da própria ação (`hasAreaAccess(user, área, 'edit')`),
  não só na página. Não confie em `x-pathname`/layout para autorizar.
- Usuário de equipe **nunca** recebe `isAdmin`. Tudo que continua `isAdmin` (promover a admin, impersonar, e-mails em massa)
  é só de admin completo de propósito.
- Área nova de administração: adicione ao catálogo, proteja a página (`requireAreaPage`) **e** cada ação (`hasAreaAccess`),
  e mapeie a rota em `ADMIN_ROUTE_AREAS`. Sem isso, usuário de equipe não entra (falha fechada).
- Equipe é criada com organização própria (vazia) e `emailVerified` preenchido (entra direto com a senha definida).

## Usuários da conta e níveis de acesso no Criador de Sites

Quem usa o Criador de Sites (e não é subconta criada) gerencia, em **Usuários e acessos** (`/criador-de-sites/subcontas`),
usuários da equipe dele com **nível de acesso** por usuário: **Administrador** (todas as funções, inclusive "Usuários e
acessos"), **Editor** (só as funções marcadas) ou **Visualizador** (abre o editor e vê, sem salvar), e os **sites** em
que cada um entra.

- **Funções** (`SITE_PERMISSIONS` em `packages/site-builder/src/model/access.ts`): `posts`, `content` (textos, imagens,
  links), `colors` (cor de texto/fundo/borda/hover, campos de cor, cores da página e do site), `style` (fontes, tamanhos,
  espaçamentos, efeitos, posição), `layout` (adicionar/excluir/mover/ocultar blocos e itens), `pages`, `menu`,
  `categories`, `theme` (fontes e opções do tema), `ads`, `publish`, `ai`, `team`.
- **A regra vale para qualquer template** porque não olha botão por botão: `restrictSite(salvo, veio, funções)` mescla
  parte a parte (props do bloco por campo — campo de cor = Cores —, chaves de estilo por tipo, estrutura da árvore,
  páginas, menu, posts, chaves do tema). O **servidor** (`saveSite`) grava o resultado — o navegador nunca é a
  barreira —, e o **editor** (`SiteEditor access`) usa `deniedPermissions` para recusar a edição na hora com o nome da
  função que falta. Chaves `maintenance*` do tema nunca passam (manutenção é ação da conta principal).
- **Só Posts (+ Publicar)** usa a tela própria dos posts de antes (`postsOnly`). Subconta sem linha em
  `builder_member_access` (ou sem a tabela) é esse nível ("só posts" de antes).
- **Quem gerencia** (`teamContexts`/`TeamContext` em `lib/site-builder/members.ts`): a conta principal (`owner`) e,
  na equipe dela, quem tem `team` — um Administrador ou um Editor com "Usuários e acessos". Regra de concessão
  (`clampGrant` + `canManage`): ninguém dá função que não tem; Administrador só por Administrador (ou o dono); não muda
  o próprio acesso nem o de quem tem mais acesso; só libera/tira os sites que ele mesmo tem (os outros vínculos do
  usuário ficam); não remove quem entra em sites que ele não gerencia.
- **Ações** do servidor (`subcontas/actions.ts`) recebem a conta principal da equipe e refazem `teamContextFor` a cada
  chamada. Publicar exige `publish` e só republica no mesmo endereço; tirar do ar, manutenção, endereço/servidor,
  aprovações e excluir recusam qualquer usuário da equipe (`actor.member`). Visualizador não salva nem envia arquivos.
- **Banco**: `builder_member_access` (usuário → `role`, `permissions text[]`), migration
  `frontend/drizzle/0021_builder_member_access.sql`. Sem a tabela, só o nível "Editor: Posts + Publicar" pode ser dado
  (o formulário avisa) e tudo segue como antes.

### Contas e sites (como antes)

- **Conta**: usuário de equipe filho da conta principal (`user_access.parent_user_id`, perfil `viewer`) com só a área
  `client_site_builder` (que dá acesso ao Criador). Ela vê o **painel inteiro**, como qualquer cliente (`clientAreasFor`:
  conta de equipe criada por um cliente não tem restrição de área); a restrição é nos sites liberados, pelo nível de acesso.
  E-mail já verificado, organização própria vazia.
- **E-mail que já tem conta**: a conta existente é **vinculada** (nome, e-mail e senha não mudam; ela segue com os
  próprios sites e serviços e ganha, no Criador, a seção "Sites da equipe"). Recusa admin, a própria conta principal,
  conta suspensa e conta que já é de outra equipe. Remover só desfaz o vínculo (não suspende). "Subconta criada" ×
  "vinculada" pelo nome da organização (`... (subconta)`), como `createdByTeam` faz com `(equipe)`; `isSubaccount`
  (não cria site, Criador só com os sites liberados) vale só para a criada.
  Remover suspende a conta, apaga a senha e derruba as sessões (os posts ficam no site).
- **Sites**: `builder_site_members` (site, subconta, papel `posts`), migration `frontend/drizzle/0019_builder_site_members.sql`.
  Sem a tabela, ninguém é subconta de site nenhum (as leituras devolvem vazio).
- **Servidor** (`lib/site-builder/members.ts`, `resolveSiteActor` → `postsOnly`): `saveSite` grava **só os posts** por
  cima do conteúdo salvo (`mergePostsOnly` do `@repo/site-builder`), mesclados por post com o banco (`mergePosts`: um
  editor aberto há horas não apaga os posts que os outros criaram); publica só de novo no mesmo endereço e servidor;
  tirar do ar, manutenção, aprovações, a tela de publicar (domínio), criar e excluir site são recusados.
- **Editor** (`postsOnly` no `SiteEditor`): só a lista de posts e "Novo post"; o canvas só seleciona blocos de dentro de
  um post e, com um post aberto, os do layout dos posts (o `postHeader` mostra título e capa: duplo clique no título e
  troca da imagem gravam no post); `edit()` recusa qualquer mudança fora dos posts (`onlyPostsChanged`). Sem IA, Elementos, Camadas, Mídia,
  Anúncios, Manutenção e "Restaurar original".
- **Histórico dos posts** (`/criador-de-sites/historico`, `builder_post_events`): o dono vê os próprios sites, o admin
  todos os que têm registro; subconta é redirecionada (a tela mostra e-mails das outras contas). `loadPostHistory`
  recusa site fora da lista de `listHistorySites`. `/admin/historico-posts` só redireciona para lá.

## Falta (fase B)

Áreas do painel do cliente (hospedagem, domínios, e-mail, faturas, Criador de Sites) com o usuário de equipe enxergando a
conta de quem o criou. Hoje a equipe só opera áreas de administração.
