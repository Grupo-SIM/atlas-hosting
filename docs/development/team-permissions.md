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
completo também não a tem. Não tem página em `/admin` (fica fora de `ADMIN_AREA_KEYS`): o acesso é a chave Modo Dev em Criador de
Sites → Novo site. Detalhes em `docs/development/site-builder.md`.

## Regras que não podem quebrar

- **Server Actions são POSTs públicos.** A checagem de área vai dentro da própria ação (`hasAreaAccess(user, área, 'edit')`),
  não só na página. Não confie em `x-pathname`/layout para autorizar.
- Usuário de equipe **nunca** recebe `isAdmin`. Tudo que continua `isAdmin` (promover a admin, impersonar, e-mails em massa)
  é só de admin completo de propósito.
- Área nova de administração: adicione ao catálogo, proteja a página (`requireAreaPage`) **e** cada ação (`hasAreaAccess`),
  e mapeie a rota em `ADMIN_ROUTE_AREAS`. Sem isso, usuário de equipe não entra (falha fechada).
- Equipe é criada com organização própria (vazia) e `emailVerified` preenchido (entra direto com a senha definida).

## Subcontas "só posts" do Criador de Sites

Quem usa o Criador de Sites (e não é subconta) cria, em **Criador de Sites → Subcontas** (`/criador-de-sites/subcontas`),
contas que só **criam, editam, excluem e publicam posts** nos sites que ele marcar.

- **Conta**: usuário de equipe filho da conta principal (`user_access.parent_user_id`, perfil `viewer`) com só a área
  `client_site_builder` (que dá acesso ao Criador). Ela vê o **painel inteiro**, como qualquer cliente (`clientAreasFor`:
  conta de equipe criada por um cliente não tem restrição de área); a única restrição é nos sites liberados, só posts.
  E-mail já verificado, organização própria vazia.
- **E-mail que já tem conta**: a conta existente é **vinculada** (nome, e-mail e senha não mudam; ela segue com os
  próprios sites e serviços e ganha, no Criador, a seção "Sites para postar"). Recusa admin, a própria conta principal,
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
