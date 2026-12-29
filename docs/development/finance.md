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
  `domains`, `email-pro`), `resolveMargin` (categoria vence fornecedor `*`), `vpsScaleFor`, `parseMarginInput`.
- **Banco** (`pricing_margins`, migration `frontend/drizzle/0025_pricing_margins.sql`): PK `(supplier, category)`;
  `category = '*'` vale para o fornecedor todo. **Sem linha, nada muda** (VPS segue custo × 2). Sem a tabela,
  `loadMargins` devolve vazio e os preços seguem como antes.
- **Leitura no servidor** (`lib/server/pricing/margins.ts`): `getMarginOverride(categoria)` e `getVpsScale(categoria)`.
- **Comparativo** (`lib/server/pricing/comparison.ts`): monta as linhas custo × Atlas para a tela.
- **Ação** (`admin/financeiro/actions.ts`): `saveMarginAction` exige `admin_finance` em `edit`; valor vazio remove.

## Onde a margem entra na cobrança

- **Domínios**: `getMarginOverride("domains")` vence `DOMAIN_PROFIT_FEE`/`system_config.domain_fee` e
  `DOMAIN_FEE_ENABLED` em todos os pontos que calculam o markup (`getDomainProfitFee`, busca, registro, transferência).
  A taxa fixa por ano (`DOMAIN_FIXED_FEE`) continua somada.
- **E-mail profissional**: `emailProConfigNow()` usa a margem no lugar de `PURELYMAIL_PROFIT_FEE` (cotação, tabela de
  preços, pedido e renovação do dia). Com margem configurada o produto passa a ser vendido mesmo sem o env.
- **VPS / VDS / Storage VPS**: os catálogos (`vps-catalog`, `vds-catalog`, `storage-vps-catalog`) e as tabelas de
  adicionais em `app/actions.ts` já trazem o preço com a margem de antes (custo × 2 = 100%). A margem configurada vira um
  **fator** `(1 + m/100) / 2` aplicado sobre esses preços em euro: `createVpsInvoice` (`sellRate`), a página
  `/vps-plans` e `GET /api/currency/euro?category=vps|vds|storage-vps` (devolve `rate`/`usdRate` já multiplicados e
  `scale`; `convertVpsPriceFromEuro` aceita `eurScale` para a exibição em euro). Windows entra em `vps`.
- Faturas já emitidas e renovações de VPS que usam o valor da assinatura não são recalculadas.

## Ao mexer

- Categoria nova: adicione em `SUPPLIERS` (`lib/pricing/margins.ts`), em `comparison.ts` e no ponto de cobrança dela.
- Produto de VPS novo com preço em euro: se passar por `createVpsInvoice`/rota de câmbio, a margem já vale; se calcular o
  preço por outro caminho, aplique `getVpsScale`.
