# E-mail profissional (revenda do Purelymail)

O cliente contrata caixas de e-mail com o próprio domínio em **E-mail profissional** (`/email-profissional`), paga pelo
checkout de sempre e a caixa é criada no [Purelymail](https://purelymail.com) pela conta do Atlas. É separado do e-mail do
Plesk (`/email`, caixas grátis de quem tem site no Plesk), que não muda.

## Variáveis (Komodo)

| Variável | Para quê |
|---|---|
| `PURELYMAIL_API_TOKEN` | Token da API (purelymail.com/manage → API). Sem ele o item some do menu e a página diz "indisponível". |
| `PURELYMAIL_PROFIT_FEE` | **Markup** sobre o custo. Mesmo formato do `DOMAIN_PROFIT_FEE`: `300` = 300% (preço = 4× o custo), `20` / `0.2` / `1.2` = 20%. Sem ele, também não vende. |
| `PURELYMAIL_LOW_CREDIT_USD` | Opcional (padrão 5). Abaixo desse saldo pré-pago, o admin master recebe um alerta por dia. |

## Preço

`lib/email-pro/rules.ts` (puro, testado em `rules.test.ts`):

- Planos por espaço: Essencial 5 GB, Profissional 10 GB, Avançado 25 GB. O espaço é **uso justo**: a API do Purelymail não
  limita nem informa o uso por caixa.
- Custo por caixa = tabela "advanced pricing" do Purelymail (US$ 0,56 por GB/ano + folga de tráfego de US$ 2/ano) ÷ 12,
  convertido para BRL pelo câmbio do dia (`lib/server/apis/currency`).
- Preço por mês = custo × markup × (1 − desconto do prazo). Prazos como na Hostinger: 1 mês (0%), 12 meses (15%),
  24 meses (25%); o cliente paga o prazo inteiro na fatura.
- A renovação é cobrada pelo preço do dia (câmbio e markup atuais), no mesmo plano e prazo.

## Fluxo

1. **Pedido** (`orderMailbox`): valida, cria o domínio (`email_pro_domains`, um dono por domínio) e a caixa `pending`
   com a senha criptografada, e uma fatura `type: "subscription"`, referência `EMAIL-<caixa>`,
   `metadata.emailPro = { kind: "purchase", mailboxId }`. O cliente vai para `/checkout/<fatura>` (PIX liberado).
2. **Pagamento → entrega**: todos os caminhos de fatura paga chamam `fulfillSitePublishInvoice`, que desvia para
   `fulfillEmailProInvoice`. A caixa é reservada (`pending` → `provisioning`, só um processo segue).
3. **Domínio**: o Purelymail só aceita o domínio com o TXT de posse publicado. Se a zona está no Cloudflare do Atlas
   (`organization_domains.cloudflare_zone_id`), `syncEmailProDns` publica os 7 registros mexendo no mínimo
   (`planDnsChanges`): outros TXT ficam, o SPF existente ganha o include, MX de outro provedor sai, DKIM/DMARC sem proxy.
   Fora do Atlas, a página mostra os registros para o cliente criar. Sem verificação, a caixa fica `waiting_dns` e o
   agendador tenta a cada 15 min (o botão "Verificar DNS" tenta na hora).
4. **Caixa criada** (`createUser`): `active`, e o prazo começa a contar a partir daí.
5. **Renovação** (agendador `/api/internal/email-pro`, a cada 15 min): fatura 7 dias antes do vencimento, lembretes em 7
   e 1 dia. Vencida sem pagamento: `past_due` por 5 dias (funciona), depois `suspended` — a senha no Purelymail vira
   aleatória e os e-mails ficam guardados. Pagar devolve a senha guardada.
6. **Não renovar**: no vencimento a caixa é apagada no Purelymail (com os e-mails) e o endereço fica livre.
   Pedido não pago em 7 dias é cancelado.

## Regras que não podem quebrar

- Fatura de e-mail é `subscription`, mas **não é plano**: o webhook (`app/webhook/dom`) e o checkout tratam
  `isEmailProInvoice` junto com a exclusividade de template. Sem isso o webhook gravaria `EMAIL-…` como `planId`.
- Server actions da página checam a área `client_email` em cada chamada (contas de equipe).
- A senha da caixa fica só criptografada (`lib/encryption`), para recriar e reativar a caixa.
- O Purelymail cobra a conta do Atlas por uso, em créditos pré-pagos: sem saldo, **todas** as caixas param. Deixe a
  recarga automática ligada no painel deles; o alerta de saldo baixo é só uma rede de segurança.
- Os termos do Purelymail tornam o Atlas responsável por tudo que sai da conta: spam ou e-mail marketing de um cliente pode
  suspender a conta inteira.

## Banco

Migration `frontend/drizzle/0018_email_pro.sql` (só cria `email_pro_domains` e `email_pro_mailboxes`). Schema em
`frontend/src/lib/db/schema/tables/email-pro.ts`.
