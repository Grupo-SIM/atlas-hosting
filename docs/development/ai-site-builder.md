# Criador com IA

O fluxo `/criador-de-sites/novo/ia` cria uma landing page a partir de uma conversa. A IA escreve o HTML e o CSS de cada seção, sem blocos prontos nem templates. O provedor é configurável por ambiente:

- `ATLAS_AI_PROVIDER` — `openai`, `anthropic` (também aceita `claude`) ou `compatible` (padrão legado).
- `ATLAS_AI_API_KEY` — chave do provedor; nos modos nativos também aceita `OPENAI_API_KEY` ou `ANTHROPIC_API_KEY`, respectivamente.
- `ATLAS_AI_API_URL` — opcional, endpoint completo para sobrescrever o endereço padrão do provedor selecionado. Sem seleção, mantém o endpoint legado do DeepSeek.
- `ATLAS_AI_MODEL` — modelo do provedor: padrão `gpt-5.4-mini` no modo OpenAI, `claude-sonnet-4-6` no Anthropic e `deepseek-flash` no compatível. É necessário ter acesso ao modelo escolhido.
- `ATLAS_AI_MAX_OUTPUT_TOKENS` — limite de saída por chamada (padrão `16000`). É um teto, não um gasto: só paga o que a resposta usar.
- `ATLAS_AI_THINKING` — raciocínio estendido do Claude, ligado por padrão; `off` desliga, para economizar tokens de saída. O formato muda por modelo (`anthropicThinking` em `provider.ts`): Sonnet 5.5 usa `between_tools`; Opus 5.5, Fable e Mythos não desligam e vão com `effort: low`; Haiku 5.5, Opus 5, Sonnet 5 e Opus 4.8/4.7 usam `disabled`; 4.6 e anteriores já ficam sem raciocínio quando o campo é omitido.
- Cache de prompt (Claude): o system (com as ferramentas antes dele) e o último bloco do histórico levam `cache_control`, então cada rodada do mesmo pedido lê o prefixo do cache (~10% do preço de entrada). O system é montado uma vez por pedido para não quebrar o cache. Os tokens lidos do cache ficam em `ai_builder_usage.metadata.cachedInputTokens`; os créditos continuam calculados sobre a entrada total.
- `ATLAS_AI_ANTHROPIC_WORKSPACE_ID` — opcional, para chaves Anthropic que exigem identificar o workspace.
- Valores comerciais (preços, pacotes, créditos grátis, validade e custo por mensagem): variáveis `ATLAS_CREDITS_*`, descritas em [Créditos](#créditos). Não há valor padrão no código.

O consumo é registrado em `ai_builder_usage`, por usuário, modelo e quantidade de tokens. A assinatura é registrada em `ai_builder_subscriptions`. Assinatura e pacotes extras geram faturas `ATLAS-CREDITS-<id>` (`type: "subscription"`, mas não são plano; `metadata.aiBuilder` ou `metadata.aiBuilderTopup` diz qual é). A entrega fica em `fulfillAtlasCreditsInvoice` (`src/lib/site-builder/ai/fulfill.ts`), chamada por `fulfillSitePublishInvoice`, ou seja, por todos os caminhos de pagamento (webhook, Pix, boleto e cartão). Ela é idempotente: ativa a assinatura e concede o lote do mês, ou o pacote extra. A carteira usa lotes (`ai_builder_credit_lots`) e histórico (`ai_builder_credit_ledger`).

## Créditos

### Configuração dos provedores

OpenAI (API Chat Completions nativa):

```env
ATLAS_AI_PROVIDER=openai
OPENAI_API_KEY=sua-chave-openai
ATLAS_AI_MODEL=gpt-5.4-mini
```

Anthropic (API Messages nativa):

```env
ATLAS_AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sua-chave-anthropic
ATLAS_AI_MODEL=claude-sonnet-4-6
```

Não precisa definir `ATLAS_AI_API_URL` nos modos nativos. Se já estava configurada para outro provedor, remova-a ou atualize para o endpoint completo correto: `https://api.openai.com/v1/chat/completions` ou `https://api.anthropic.com/v1/messages`. A chave genérica `ATLAS_AI_API_KEY`, quando definida, tem precedência sobre as específicas; remova-a ao mudar para uma chave específica. Reinicie/reimplante o frontend após alterar o ambiente.

O histórico de ferramentas do Claude usa `tool_use`/`tool_result`, mantendo conteúdo nativo entre chamadas; resultados paralelos são agrupados. Na OpenAI, IDs de `tool_calls` e `tool_call_id` são preservados. Contagem de entrada do Claude inclui tokens novos, criação e leitura de cache; na OpenAI `prompt_tokens` já inclui cache. Não há fallback automático entre provedores. Testes simulam as APIs sem usar chaves reais nem gastar tokens.

Todos os valores vêm do ambiente (Komodo). Sem uma delas, ou com valor inválido, a página mostra "indisponível", a rota do chat responde 503 e o log diz qual variável corrigir.

| Variável | Formato | O que controla |
| --- | --- | --- |
| `ATLAS_CREDITS_PRO_<n>_CREDITS`, `_MONTHLY`, `_ANNUAL` (idem `ATLAS_CREDITS_BUSINESS_<n>_…`) | números | Uma faixa por `<n>`: créditos por mês, preço mensal e **total** cobrado no anual (BRL). `<n>` só ordena (não precisa ser sequencial); a menor é a pré-selecionada. Para incluir uma faixa, crie as três variáveis com um `<n>` novo. |
| `ATLAS_CREDITS_TOPUP_<n>_CREDITS`, `_PRICE` | números | Um pacote de créditos extras por `<n>` (botões `+N` no chat): quantidade e preço (BRL). Mesma regra de `<n>` dos planos. |
| `ATLAS_CREDITS_FREE_DAILY` | número | Créditos grátis por dia de uso (expiram à meia-noite de Fortaleza). |
| `ATLAS_CREDITS_FREE_MONTHLY_MAX` | número | Teto mensal dos créditos grátis. |
| `ATLAS_CREDITS_PLAN_VALIDITY_MONTHS` | inteiro | Validade de cada lote mensal do plano. |
| `ATLAS_CREDITS_TOPUP_VALIDITY_MONTHS` | inteiro | Validade dos pacotes extras. |
| `ATLAS_CREDITS_COST_MIN`, `_MAX`, `_INPUT_TOKENS_PER_CREDIT`, `_OUTPUT_TOKENS_PER_CREDIT`, `_PER_TOOL_CALL` | números | Custo por mensagem: piso (também a base), teto, tokens de entrada e de saída por crédito, custo por ferramenta executada. |
| `ATLAS_CREDITS_COST_ESTIMATE_MAX`, `_ESTIMATE_CHARS_PER_CREDIT`, `_ESTIMATE_INTEGRATION` | números | Estimativa feita antes de chamar o provedor: teto, caracteres do pedido por crédito e acréscimo quando o pedido fala em login, pagamento, API etc. |

Custo final = `min(COST_MAX, max(COST_MIN, COST_MIN + entrada cobrável/COST_INPUT_TOKENS_PER_CREDIT + saída/COST_OUTPUT_TOKENS_PER_CREDIT + ferramentas × COST_PER_TOOL_CALL))`, onde a entrada cobrável conta só 10% dos tokens lidos do cache do Claude (`CACHED_INPUT_WEIGHT` em `pricing.ts`, a mesma proporção que a API cobra). Os planos anuais cobram o total de uma vez; os créditos continuam mensais, concedidos de forma idempotente ao acessar ou usar a IA. A tabela pode ser reaberta em `/criador-de-sites/novo/ia?planos=1`. Recursos como SSO, SCIM e limites por colaborador não são anunciados porque ainda não foram implementados.

O saldo é consumido pelos lotes que vencem primeiro, com os lotes travados (`FOR UPDATE`) durante o débito. Cada mensagem **reserva** a estimativa antes de chamar o provedor (sem saldo para ela, a chamada nem sai; HTTP 402) e acerta no fim: devolve a sobra como lote `refund` (mesmo vencimento do último lote usado) ou cobra a diferença até o saldo disponível. Falha do provedor sem nenhuma alteração devolve a reserva inteira; falha depois de alterar mantém as alterações e cobra o que foi usado. Assim, dois pedidos simultâneos não gastam o mesmo saldo.

O limite do Free é por usuário: cada um tem a própria cota diária (`ATLAS_CREDITS_FREE_DAILY`) e o próprio teto mensal (`ATLAS_CREDITS_FREE_MONTHLY_MAX`). Não há teto somado entre usuários.

### Créditos dados pelo admin

Em **Área administrativa → Créditos da Atlas IA** (`/admin/creditos-ia`), o admin master coloca créditos na conta de qualquer usuário. É um lote `topup` com a validade dos pacotes extras (`ATLAS_CREDITS_TOPUP_VALIDITY_MONTHS`) e `source_reference` `admin:<uuid>`, o que impede crédito em dobro por clique repetido; quem deu fica em `metadata.adminId` do histórico. Ter créditos não libera o criador: o acesso continua em `canUseAiBuilder`.

## Só landing page, escrita do zero

A Atlas IA deste fluxo cria **somente landing pages**: uma página, sem banco de dados nem armazenamento de informações. Ela não usa blocos nem templates: cada seção é um bloco `aiSection` (`packages/site-builder/src/blocks/ai-section.tsx`) com o HTML e o CSS que ela escreveu. As regras estão em `packages/site-builder/src/ai/landing.ts` e valem nas ferramentas (`LANDING_TOOLS`/`runLandingTool`), não só no prompt.

- **Ferramentas**: `definir_estilo` (CSS comum da página, em `theme.aiCss`), `criar_secao`, `editar_secao`, `trocar_trecho`, `ver_secao`, `definir_linguagem`, e as do editor que servem às seções (`mover_bloco`, `duplicar_bloco`, `remover_bloco`, `ocultar_bloco`, `efeitos`, `editar_tema`, `editar_site`). Adicionar ou editar bloco pronto é recusado; bloco de um projeto antigo só pode ser removido, movido ou ocultado.
- **Prompt** (`buildLandingPrompt`): curto, com o retrato da página. Não use `buildAiSystemPrompt` aqui: ele leva o manual do editor inteiro (cerca de 168 mil caracteres) em toda rodada e induz a IA aos templates. O chat de dentro do editor continua com ele.
- **Segurança**: o HTML da IA aparece dentro do painel, e o site vem do navegador, então a limpeza é feita **na hora de desenhar**. `model/safe-html.ts` lê o HTML para uma árvore só com tags e atributos permitidos, desenhada com elementos do React (nunca HTML cru). `model/safe-css.ts` remonta o CSS preso à seção, com classes prefixadas (`x-`), sem `@import`, `position: fixed` nem endereço inseguro. Script, formulário, iframe e vídeo são retirados na ferramenta (a IA recebe um aviso e o resto da seção fica) e descartados de novo no desenho. `<main>`, `<button>` e `<label>` saem com outra tag e a classe `tag-…` (`TAG_ALIAS`), e o CSS acompanha. Tag ou atributo novo: inclua na lista e em `safe.test.ts`.
- **Textos, links e imagens** viram campos do bloco (marcas `{{t:0}}`, `{{l:0}}`, `{{i:0}}` no HTML guardado), então continuam editáveis no painel e no canvas.
- **Imagens**: só com URL que o usuário escreveu na conversa ou que já está no site. Inventada, é retirada.
- **Não recuse a seção por detalhe**: cada recusa faz a IA escrever tudo de novo, e o usuário paga. Corrija e devolva em `avisos`. As recusas que sobrarem ficam em `ai_builder_usage.metadata.toolErrors`.
- **Imagens anexadas no chat** (botão, Ctrl+V ou arrastar; até 4 por mensagem): vão para a biblioteca da conta pela rota de upload do editor, e o endereço fica no fim do texto da mensagem, como `[Imagem anexada: URL]` (`ai/attachments.ts`). O servidor só abre arquivo da biblioteca do próprio usuário (`ai/attached-images.ts`), reduz para 1568 px e manda à IA junto do texto. Sem anexo no pedido atual, vão as últimas imagens da conversa. O provedor `compatible` recebe só o endereço.
- **Links** (`abrir_link`, executada pela rota, em `ai/open-link.ts`): abre no Chromium do servidor um site que o usuário citou (só esses; até 3 por pedido) e devolve prints da página inteira, textos, fontes, cores, medidas e endereços das imagens. O navegador (`ai/browser.ts`) roda como `nobody`, sem as variáveis de ambiente do app, e só acessa a internet pelo proxy de `ai/safe-proxy.ts`, que recusa a rede interna. No máximo 2 abertos ao mesmo tempo; cada um usa algumas centenas de MB de memória. Fora do Docker, aponte `ATLAS_AI_CHROMIUM_PATH` para um Chrome/Chromium. Site que bloqueia acessos: a IA avisa e pede um print.
- **Sem economia**: o prompt manda fazer tudo o que foi pedido, sem encurtar. O custo se controla nos créditos e no modelo, não nas instruções.
- **Idioma**: respostas e textos em português do Brasil, salvo pedido explícito.

O projeto começa em branco (`landingSite`): página inicial vazia, 404 pronta e tema neutro, com `templateId` próprio (`LANDING_TEMPLATE_ID`, "atlas-ia"), que não está na galeria.

## Código do projeto

O código de cada projeto fica guardado nele: o HTML e o CSS de cada seção em `builder_sites.content`, e a linguagem pedida em `theme.aiLanguage`. `siteCode(site, linguagem)` (`packages/site-builder/src/ai/code.ts`) traduz isso para um projeto completo em HTML, React, Next.js, Vue, Svelte, Angular, Astro, PHP, Python (Flask) ou Node.js (Express). É uma tradução direta, sem IA e sem créditos, sempre da página de agora. A pessoa pede a linguagem no chat (`definir_linguagem`) ou escolhe no botão **Código**, onde vê, copia e baixa os arquivos. O `.zip` vem de `GET /api/site-builder/sites/<id>/code?linguagem=react`.

O site publicado pela Atlas continua sendo HTML estático, qualquer que seja a linguagem escolhida. Ficam fora do código os blocos prontos adicionados depois pelo editor (a tela avisa) e os estilos e efeitos aplicados por cima das seções no editor.

## Conversas

Cada conversa é um projeto, e as mensagens ficam em `ai_builder_messages` (migration `0024`), gravadas pela rota do chat. O site também é gravado no servidor ao fim do pedido, então fechar a página no meio não perde o que já foi feito. Sem a tabela, o criador funciona, mas a conversa reabre vazia (o erro vai para o log). `lib/site-builder/ai/chats.ts` lista as conversas, e `AiChatList.tsx` mostra a lista, agrupada por data, em uma barra própria ao lado da sidebar do painel (no celular, a aba **Conversas**). Excluir a conversa exclui o site.

Esses projetos não aparecem em "Meus sites", que tem o botão **Conversas da Atlas IA**. Se a pessoa perde o acesso ao criador, eles voltam a aparecer lá.

## Chat

`POST /api/site-builder/ai/create` responde em NDJSON (uma linha por evento): `status` (o que a IA está fazendo), `change` (alteração aplicada, com o site atualizado para a prévia), `ping` a cada 15 s para proxies não derrubarem a conexão, e `done` (mensagem final, site, saldo, créditos cobrados, `failed`). Erros antes de começar (permissão, configuração, saldo) voltam como JSON comum com status HTTP. Cada pedido tem até 12 rodadas com o provedor e 8 minutos; ao esgotar, a IA responde pedindo para o usuário dizer "continue". Resposta cortada no limite de saída (`truncated`) não é aplicada: a IA recebe o aviso e reenvia a última chamada. No celular, conversas, chat e prévia ficam em abas.

Tela (`novo/components/AiSiteCreator.tsx`, paleta neutra que segue o toggle de tema: o `main` tem `data-ai-chat` e `globals.css` troca os tokens em `html:has([data-ai-chat])`, tira fundo e bordas da sidebar e do topo — `data-app-chrome` — e põe um brilho suave no `data-app-shell` do layout; use tokens como `bg-card`/`text-muted-foreground`, nunca cores fixas): barra de cima com voltar, nome do site, saldo, **Recarregar** (pacotes extras e link para os planos), **Pré-visualizar** (recolhe o chat), **Código** (`AiCodeDialog.tsx`, com cores de `ai-highlight.ts`) e **Publicar** (`AiPublish.tsx`: o modal do editor, `PublishSetupModal`, em três etapas — tipo de endereço, endereço, revisão e pagamento —, na primeira vez; depois, uma confirmação que publica no mesmo endereço). **Abrir no editor** fica no menu **⋯** da conversa. A tela inicial começa pelo pedido, sem perguntar o nome do projeto (`projectName` em `ai-message.ts` tira do texto): o projeto é criado, e a conversa que abre envia o pedido guardado no `sessionStorage`. Com a página vazia, a IA primeiro propõe a estrutura em uma tabela Markdown (regra em `buildLandingPrompt`; link, print ou "já pode criar" pulam a proposta), desenhada por `AiMessageText.tsx` com o botão **Montar a página**. Enquanto só há conversa, o chat usa a tela toda; quando a primeira seção nasce, ele vai para a esquerda, a prévia entra ao lado e a barra de conversas recolhe (o botão no topo mostra de novo). Azul da marca em `--ai-accent`; a fonte é Geist. O carregamento (`novo/ia/loading.tsx`, `app/loading.tsx` e a prévia vazia enquanto a IA monta) usa `AtlasLoader` com `mono` (`components/ui/atlas-loader.tsx`); as outras telas usam a versão colorida. O balão de suporte some nesta tela abaixo de 1024px, onde cobriria o botão de enviar. A prévia usa as larguras do editor (Desktop 1280, Tablet 820, Celular 390) com `frameQueries`, então as regras de tela pequena valem como no site publicado. O zoom se ajusta à largura e tem os botões −/+. A entrada na galeria (`/criador-de-sites/novo`) é o cartão "Criar com Atlas IA", que só aparece para quem passa em `canUseAiBuilder` (hoje, todos os usuários do Criador de Sites). Para todos menos o admin master (e a subconta "só posts"), o item **Criador de Sites** da sidebar e do menu do celular aponta para a conversa (`/criador-de-sites/novo/ia`, `aiBuilderHome` em `app/(auth)/layout.tsx` → `getClientNavigation`); a lista "Meus sites" continua em `/criador-de-sites`. O clique não navega direto: `asksBuilder` abre o `BuilderChoiceDialog` (`components/layouts/components/`), que pergunta **Criador com IA** (conversa) ou **Criador nativo** (lista de sites; sem nenhum, a galeria). A subconta entra direto na lista. O master também recebe a pergunta e tem o item **Criador com IA** (`aiBuilderPreview` → `aiBuilderPreviewOnly` em `navigation.ts`), que abre a mesma conversa que o usuário comum vê.

**Entrada sem login** (`/criar-com-ia`, `app/criar-com-ia/page.tsx`): o cartão **Criar agora** da home (seção logo abaixo do hero, `landing/atlas/Ideia.tsx`) abre a mesma tela inicial (`AiSiteCreator` com `guest`), sem conta. Ao enviar, o pedido fica no `localStorage` por 2 horas (`lib/site-builder/ai/pending-prompt.ts`) e a pessoa vai para `/login?redirect=/criador-de-sites/novo/ia`; o cadastro e a confirmação do e-mail levam ao mesmo lugar. Lá, quem não tem plano começa no Free sozinho (`AiSubscriptionGate`) e o projeto é criado com o pedido. Imagens só depois de entrar. Quem já está logado vai direto para a conversa. Para isso, o Criador de Sites está aberto a todo cliente comum (`mayUseBuilder` em `lib/site-builder/access.ts`); conta com acesso de equipe continua precisando da permissão.

A partir da primeira alteração do pedido (enquanto a IA só pensa, eles não aparecem), cursores com nome e cor "montam" a página na prévia (`novo/components/AiCursors.tsx`): cada evento `change` traz `tool` e `blockId`, entra numa fila, e o cursor daquela tarefa (Layout, Textos, Cores ou Movimento) vai até o bloco antes de a alteração aparecer. Com a página vazia, a área da prévia não mostra nada (nem folha, nem aparelhos, nem zoom); a folha surge com a primeira seção. É só visual: o site é salvo sem esperar a animação, e a fila acelera para não atrasar. Com a aba escondida, a prévia fechada (celular na aba Chat) ou "reduzir movimento" no sistema, as alterações entram direto. Ferramenta nova que altera o site: inclua em `CURSOR_OF` se não for de layout. O saldo usa `creditsLabel` ("5 créditos grátis hoje"), sem cara de preço.

Cada pedido grava em `ai_builder_usage` os tokens, e em `metadata` o plano, os créditos cobrados, a quantidade de ferramentas e se falhou. Gasto por plano no dia:

```sql
select metadata->>'plan' as plano, count(*) as pedidos,
       sum(input_tokens) as entrada, sum(output_tokens) as saida
from ai_builder_usage
where created_at >= now() - interval '1 day'
group by 1;
```

## Renovação

A assinatura é recorrente no cartão de crédito. O checkout da assinatura aceita só cartão (Pix e boleto continuam nos pacotes extras) e guarda o cartão em `metadata.aiBuilder.cardToken` da fatura paga (`rememberAiSubscriptionCard`). O agendador interno chama `/api/internal/atlas-credits` a cada 15 minutos (`runAtlasCreditsRenewals`, `src/lib/site-builder/ai/renewal.ts`; as decisões ficam em `renewal-policy.ts`) e, a partir de 1 hora antes do vencimento, cobra o próximo período nesse cartão, pelo **valor contratado** no último pagamento (sem o desconto de voucher). Mudar a tabela do ambiente só afeta assinaturas novas.

O cliente não recebe fatura para pagar nem aviso prévio. A linha em `invoices` nasce em `processing` e serve de trava contra cobrança dupla e de histórico:

- **Aprovado**: vira `paid`, e a entrega estende o período a partir do fim do anterior. Os créditos do novo período saem quando ele começa.
- **Recusado**: vira `expired`, a assinatura vai para `past_due` e há nova tentativa por dia, até 3. O cliente é avisado na primeira recusa e no encerramento. Esgotadas as tentativas, a assinatura vira `canceled`.
- **Sem confirmação** (timeout, pendente): continua em `processing` e nunca é cobrado de novo. Com o ID do pagamento, o agendador concilia sozinho; sem ele, confira no Simpay (fica um registro em `log`).

O cliente cancela na tela de planos (`/criador-de-sites/novo/ia?planos=1`). `canceled` para a recorrência, mas o acesso vai até `current_period_end`. Assinar outro plano cancela a recorrência do anterior. Para trocar de cartão, o cliente assina de novo com o cartão novo. Cartão removido da carteira não é cobrado: conta como recusa.

Créditos não são dinheiro, não podem ser convertidos em saldo e devem aparecer no histórico para suporte e reconciliação.

## Benchmark de custo e adequação

Valores de referência em 07/12/2026, em USD por 1 milhão de tokens. O custo estimado usa 10 mil tokens de entrada e 3 mil de saída por turno.

| Modelo | Entrada | Saída | Custo/turno | Adequação |
| --- | ---: | ---: | ---: | --- |
| DeepSeek V4.1 Flash | US$ 0,15 off-peak / 0,30 peak | US$ 0,60 / 1,20 | US$ 0,0033–0,0066 | Melhor custo; bom para ferramentas e JSON, deve ter fallback |
| Gemini 2.5 Flash-Lite | US$ 0,10 | US$ 0,40 | US$ 0,0022 | Melhor custo previsível; bom para alto volume e multimodal |
| GPT-5 mini | US$ 0,25 | US$ 2,00 | US$ 0,0085 | Referência de qualidade e estabilidade |
| Claude Haiku 4.5 | US$ 1,00 | US$ 5,00 | US$ 0,0160 | Forte em instruções, mas caro para o produto inicial |

Os preços vêm das páginas oficiais da [Google](https://ai.google.dev/gemini-api/docs/pricing), [OpenAI](https://developers.openai.com/api/docs/pricing) e [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/). Para performance, o [LiveBench Coding](https://livebench.github.io/) coloca os modelos Flash atuais competitivos em tarefas de código; a decisão final deve ser validada com um conjunto Atlas de 30 prompts reais (landing page, portal, catálogo, blog e ajustes de responsividade), medindo sucesso de schema, número de turnos, latência e custo.

Recomendação operacional: iniciar com `deepseek-flash` para reduzir custo, manter `ATLAS_AI_API_URL`/`ATLAS_AI_MODEL` como chave de troca e promover Gemini ou GPT-5 mini como fallback quando houver erro de ferramenta, baixa qualidade ou indisponibilidade.
