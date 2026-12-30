# Financeiro: fornecedores, custos e margens

Tela **Administração → Financeiro** (`/admin/financeiro`, área `admin_finance`, sensível): lista os fornecedores
(Contabo, Namecheap, Purelymail), compara o **custo** de cada produto com o **preço do Atlas** e define a **margem (%
sobre o custo)** por fornecedor e/ou categoria: preço = custo × (1 + margem/100).

A tela abre com uma linha por categoria (margem em vigor e faixa de lucro). Abrir a linha mostra o campo da margem e os
produtos; digitar outra margem troca preço e lucro da lista por uma prévia (`repriceWithMargin`, com o preço de hoje
embaixo), e só salvar muda a cobrança real. A tela não define mais margem para o fornecedor inteiro (`*`); uma já salva
no banco continua valendo para as categorias sem margem própria. O botão "Ver saldos", abaixo do cabeçalho, leva a
`/admin/suppliers` e só aparece para quem tem acesso à área `admin_suppliers`.

## Peças

- **Catálogo e regras puras** (`lib/pricing/margins.ts`): fornecedores, categorias (`vps`, `vds`, `storage-vps`,
  `domains`, `email-pro`), `resolveMargin`, `vpsScaleFor`, `parseMarginInput`.
- **Banco** (`pricing_margins`, migration `frontend/drizzle/0025_pricing_margins.sql`): PK `(supplier, category)`;
  `category = '*'` vale para o fornecedor todo. **Toda categoria vendida precisa de linha** (migrations `0027` e `0028` criam as iniciais: domínios 30%, VPS/VDS/Storage 100%, e-mail 300%); não há valor de reserva em env nem no código e a tela não deixa remover. Sem a linha o preço falha em vez de vender a custo. Sem a tabela,
  `loadMargins` devolve vazio e os preços seguem como antes.
- **Leitura no servidor** (`lib/server/pricing/margins.ts`): `getMargin`, `requireMargin` (lança erro sem a linha) e `getVpsScale`.
- **Comparativo** (`lib/server/pricing/comparison.ts`): monta as linhas custo × Atlas para a tela.
- **Ação** (`admin/financeiro/actions.ts`): `saveMarginAction` exige `admin_finance` em `edit`; valor vazio remove.

## Onde a margem entra na cobrança

- **Domínios**: a margem fica só em `pricing_margins` (`namecheap`/`domains`), valor inicial 30% pela migration
  `0027_domain_margin_seed.sql`; não há env, `system_config.domain_fee` nem valor fixo de reserva. Sem a linha,
  `getDomainPricingRules()` lança erro em vez de vender a custo, e a tela não deixa remover a margem. A taxa fixa por ano
  (`DOMAIN_FIXED_FEE`, padrão R$ 4) é somada ao preço de domínio (registro, renovação e transferência), só a eles.
- **E-mail profissional**: `emailProConfigNow()` usa a margem salva (cotação, tabela de preços, pedido e renovação do dia). Sem ela, o produto não é vendido.
- **VPS / VDS / Storage VPS**: os catálogos (`vps-catalog`, `vds-catalog`, `storage-vps-catalog`) e as tabelas de
  adicionais em `app/actions.ts` já trazem o preço com a margem de antes (custo × 2 = 100%). A margem configurada vira um
  **fator** `(1 + m/100) / 2` aplicado sobre esses preços em euro: `createVpsInvoice` (`sellRate`), a página
  `/vps-plans` e `GET /api/currency/euro?category=vps|vds|storage-vps` (devolve `rate`/`usdRate` já multiplicados e
  `scale`; `convertVpsPriceFromEuro` aceita `eurScale` para a exibição em euro). Windows entra em `vps`.
- Faturas já emitidas e renovações de VPS que usam o valor da assinatura não são recalculadas.

## Custos ao vivo dos fornecedores

O custo de cada produto vem do fornecedor, não do código; os valores fixos dos catálogos são só reserva (marcados
"valor de reserva" na tela) quando o fornecedor não responde.

- **Contabo** (sem API de preços): `lib/server/pricing/contabo-live.ts` lê a seção "Select your term length" da página
  de cada plano (`contabo.com/en/vps/cloud-vps-core-N`, `/vds/vds-X`, `/storage-vps/storage-vps-N`; parser em
  `lib/pricing/contabo-parse.ts`) e guarda 1, 12 e 24 meses. Os catálogos (`vps-catalog`, `vds-catalog`,
  `storage-vps-catalog`) consultam o overlay `lib/pricing/live-costs.ts` antes do valor fixo. O servidor aplica o overlay
  com `ensureLiveCosts()` (fatura, `/vps-plans`, Financeiro); o navegador, com o `costs` de
  `/api/currency/euro?category=…`. Cache de 6 h em memória, renovado em segundo plano. Se a Contabo mudar o layout da
  página, o parser devolve `null` e o plano cai na reserva (a tela avisa). Ficam fixos no código (sem fonte ao vivo):
  licença Windows, upgrade de armazenamento, localização e demais adicionais.
- **Namecheap**: `namecheapApi.getLiveTldPrices()` (`users.getPricing`, `YourPrice`), cache de 6 h.
- **Purelymail** (sem API de preços): `lib/server/pricing/purelymail-live.ts` lê a calculadora de
  `purelymail.com/advancedpricing` (`lib/pricing/purelymail-parse.ts`): armazenamento por GB/ano e a tarifa por e-mail
  recebido/enviado, com o volume assumido de ~1.000 recebidos e ~500 enviados por mês por caixa.
- Preço de VPS = custo ao vivo × 2 (catálogo) × fator da margem, ou seja, **custo × (1 + margem)**. Quando a Contabo
  muda o preço, o que o cliente paga muda junto.
- Domínios: um só ponto de regra, `getDomainPricingRules()` (`lib/server/domains/pricing.ts`).

## Ao mexer

- Categoria nova: adicione em `SUPPLIERS` (`lib/pricing/margins.ts`), em `comparison.ts` e no ponto de cobrança dela.
- Produto de VPS novo com preço em euro: se passar por `createVpsInvoice`/rota de câmbio, a margem já vale; se calcular o
  preço por outro caminho, aplique `getVpsScale`.
