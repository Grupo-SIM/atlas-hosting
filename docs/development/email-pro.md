# E-mail profissional (revenda do Purelymail)

A equipe gerencia as caixas de e-mail com o domínio dos clientes em **Administração → E-mail profissional**
(`/admin/email-profissional`, área `admin_email`): atribui uma caixa nova ou importa uma que já existe no
[Purelymail](https://purelymail.com) (conta do Atlas), e troca senha, suspende, reativa, muda dono/cobrança ou exclui. A
rota `/email-profissional` do cliente foi removida (404). É separado do e-mail do
Plesk (`/email`, caixas grátis de quem tem site no Plesk), que não muda.

## Variáveis (Komodo)

| Variável | Para quê |
|---|---|
| `PURELYMAIL_API_TOKEN` | Token da API (purelymail.com/manage → API). Sem ele o item some do menu e a página diz "indisponível". |
| `PURELYMAIL_LOW_CREDIT_USD` | Opcional (padrão 5). Abaixo desse saldo pré-pago, o admin master recebe um alerta por dia. |

## Preço

`lib/email-pro/rules.ts` (puro, testado em `rules.test.ts`):

- Planos por espaço: Essencial 5 GB, Profissional 10 GB, Avançado 25 GB. O espaço é **uso justo**: a API do Purelymail não
  limita nem informa o uso por caixa.
- Custo por caixa = tabela "advanced pricing" do Purelymail (US$ 0,56 por GB/ano + folga de tráfego de US$ 2/ano) ÷ 12,
  convertido para BRL pelo câmbio do dia (`lib/server/apis/currency`).
- Preço por mês = custo × (1 + margem do Financeiro) × (1 − desconto do prazo). Prazos como na Hostinger: 1 mês (0%), 12 meses (15%),
  24 meses (25%); o cliente paga o prazo inteiro na fatura.
- A renovação é cobrada pelo preço do dia (câmbio e markup atuais), no mesmo plano e prazo.

## Fluxo (`lib/email-pro/admin.ts`)

1. **Atribuir** (`assignMailbox`): o admin escolhe usuário, um domínio que ele tem no Atlas (organização dele ou
   domínio liberado em `domain_to_user`; conferido no servidor) e o endereço. A cobrança é escolhida a cada atribuição:
   - **Cortesia**: `planId = "cortesia"`, `termMonths = 0`, sem fatura nem vencimento (`isCourtesy`). Entra já como
     `waiting_dns` (a fila do agendador cria no Purelymail; se o DNS estiver pronto, sai `active` na hora); o custo
     no Purelymail fica com o Atlas.
   - **Cobrada**: plano e prazo com preço do dia (`quoteNow`; precisa da margem no Financeiro), fatura
     `type: "subscription"`, `EMAIL-<id>`, vencimento em 3 dias, e a caixa fica `pending` até o pagamento.
2. **Importar** (`importMailbox`): vincula caixas que só existem no Purelymail (`listImportCandidates`, sem mexer nos
   e-mails nem no DNS) a um usuário que tem o domínio. Senha nova opcional mantém a atual; **cobrada exige senha nova**,
   porque a API não devolve a senha e o Atlas precisa dela para reativar depois de uma suspensão. Cobrada nasce `active`
   com vencimento em 7 dias (a fatura sai na hora; com a caixa funcionando). Sem senha nova, a suspensão é possível, mas
   não a reativação (o admin define senha em Trocar senha e reativa).
3. **Domínio**: o Purelymail só aceita o domínio com o TXT de posse publicado. Se a zona está no Cloudflare do Atlas
   (`organization_domains.cloudflare_zone_id`), `syncEmailProDns` publica os 7 registros mexendo no mínimo
   (`planDnsChanges`): outros TXT ficam, o SPF existente ganha o include, MX de outro provedor sai, DKIM/DMARC sem proxy.
   Sem verificação, a caixa fica `waiting_dns`, o agendador tenta a cada 15 min (o aviso ao cliente com os registros
   sai uma vez só, `config.dnsNotified`) e "Verificar agora" tenta na hora.
4. **Caixa criada** (`provisionMailbox`): `active`; o prazo (se cobrada) começa a contar daí.
5. **Renovação** (agendador `/api/internal/email-pro`, a cada 15 min; roda com o token mesmo sem margem salva): fatura 7
   dias antes do vencimento, lembretes em 7 e 1 dia. Vencida sem pagamento: `past_due` por 5 dias (funciona), depois
   `suspended` — a senha no Purelymail vira aleatória e os e-mails ficam guardados. Pagar devolve a senha guardada...
   exceto se a suspensão foi pela equipe (`config.suspendedByAdmin`): pagar estende o prazo, mas só "Reativar" devolve
   o acesso. Reativar com o prazo vencido devolve a caixa `past_due` com nova carência de 5 dias.
6. **Não renovar / excluir**: no vencimento a caixa é apagada no Purelymail (com os e-mails) e o endereço fica livre.
   Excluir pela equipe apaga na hora, expira faturas em aberto e recusa com pagamento `processing`. Se o `deleteUser`
   falhar mas a caixa não existir mais no Purelymail, encerra mesmo assim.
7. **Mudar dono/cobrança** (`reassignMailbox`): troca o usuário (que precisa ter o domínio; o domínio de e-mail vai para
   a organização do novo dono) e/ou a cobrança; faturas em aberto expiram. Passar a cobrar exige senha guardada e
   emite fatura com vencimento em 7 dias. Caixas em cortesia nunca geram fatura.

## Regras que não podem quebrar

- Fatura de e-mail é `subscription`, mas **não é plano**: o webhook (`app/webhook/dom`) e o checkout tratam
  `isEmailProInvoice` junto com a exclusividade de template. Sem isso o webhook gravaria `EMAIL-…` como `planId`.
- Coluna e constante de cortesia é `term_months = 0` (`isCourtesy`): nunca a trate como plano/prazo válido em `quoteMailbox`.
- Server actions (`app/(auth)/admin/email-profissional/actions.ts`) checam `admin_email` em cada chamada:
  `view` vê a lista, `edit` muda algo. Toda ação refaz a checagem.
- A senha da caixa fica só criptografada (`lib/encryption`), para recriar e reativar a caixa. Caixa importada sem
  senha nova tem `encrypted_password = ''` e não pode ser reativada nem cobrada até alguém definir uma.
- Caixas criadas/importadas pela equipe não têm página do cliente: os avisos vão pelo sino/e-mail e o cliente chega ao
  checkout pela fatura.
- O Purelymail cobra a conta do Atlas por uso, em créditos pré-pagos: sem saldo, **todas** as caixas param. Deixe a
  recarga automática ligada no painel deles; o alerta de saldo baixo é só uma rede de segurança.
- Os termos do Purelymail tornam o Atlas responsável por tudo que sai da conta: spam ou e-mail marketing de um cliente pode
  suspender a conta inteira.

## Banco

Migration `frontend/drizzle/0018_email_pro.sql` (só cria `email_pro_domains` e `email_pro_mailboxes`). A gestão pela
equipe não mudou o schema: usa `term_months = 0` para cortesia e chaves novas em `config` (`suspendedByAdmin`,
`dnsNotified`). Domínio e caixa continuam guardando `user_id`/`org_id`; o índice `email_pro_mailboxes_address_live_idx`
impede dois endereços vivos iguais. Schema em
`frontend/src/lib/db/schema/tables/email-pro.ts`.
