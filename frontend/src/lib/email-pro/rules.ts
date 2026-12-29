/**
 * E-mail profissional (revenda do Purelymail) — regras puras, sem banco nem rede: planos, preço, validação de
 * endereço e o plano de mudanças no DNS. O resto (`service.ts`) chama o Purelymail, o Cloudflare e o banco.
 */

export interface EmailProPlan {
  id: "essencial" | "profissional" | "avancado";
  label: string;
  /** Espaço da caixa (uso justo: o Purelymail não aplica limite por caixa). */
  storageGb: number;
}

export const EMAIL_PRO_PLANS: readonly EmailProPlan[] = [
  { id: "essencial", label: "Essencial", storageGb: 5 },
  { id: "profissional", label: "Profissional", storageGb: 10 },
  { id: "avancado", label: "Avançado", storageGb: 25 },
];

/** Prazos de contratação, como na Hostinger: paga o prazo inteiro na hora; prazo maior sai mais barato por mês. */
export const EMAIL_PRO_TERMS = [
  { discount: 0, months: 1 },
  { discount: 0.15, months: 12 },
  { discount: 0.25, months: 24 },
] as const;

export type EmailProTermMonths = (typeof EMAIL_PRO_TERMS)[number]["months"];

/**
 * Tabela "advanced pricing" do Purelymail (purelymail.com/advancedpricing), em USD por ano:
 * armazenamento a US$ 0,56 por GB, mais uma folga de tráfego por caixa — cerca de 1.000 e-mails recebidos e 500
 * enviados por mês (US$ 0,03 e US$ 0,23 por mil) ≈ US$ 1,75/ano, arredondado para US$ 2.
 */
export const PURELYMAIL_RATES = {
  storageUsdPerGbYear: 0.56,
  trafficUsdPerMailboxYear: 2,
} as const;

export const findPlan = (id: string): EmailProPlan | undefined =>
  EMAIL_PRO_PLANS.find(p => p.id === id);

export const findTerm = (months: number) =>
  EMAIL_PRO_TERMS.find(t => t.months === months);

let liveRates: {
  storageUsdPerGbYear: number;
  trafficUsdPerMailboxYear: number;
} | null = null;

/** Tarifas lidas do site do Purelymail (`lib/server/pricing/purelymail-live.ts`); `null` volta às fixas acima. */
export function applyPurelymailRates(rates: typeof liveRates) {
  liveRates = rates;
}

/** Custo de uma caixa do plano para o Atlas, em USD por mês. */
export function mailboxCostUsdPerMonth(plan: EmailProPlan): number {
  const rates = liveRates ?? PURELYMAIL_RATES;
  return (
    (plan.storageGb * rates.storageUsdPerGbYear +
      rates.trafficUsdPerMailboxYear) /
    12
  );
}

/**
 * Markup do Komodo (`PURELYMAIL_PROFIT_FEE`) → multiplicador sobre o custo. Mesma leitura do `DOMAIN_PROFIT_FEE`:
 * `0.2` = 20%, `1.2` = 20%, `20` = 20%, `300` = 300% (preço = 4× o custo). Vazio ou inválido = `null`
 * (o e-mail profissional não é vendido sem markup definido).
 */
export function parseProfitFee(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === "") return null;
  const value = Number.parseFloat(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0) return null;
  const percent =
    value > 0 && value < 1
      ? value * 100
      : value >= 1 && value < 5
        ? (value - 1) * 100
        : value;
  return 1 + percent / 100;
}

const ceilCents = (n: number) => Math.ceil(n * 100 - 1e-9) / 100;

export interface EmailProQuote {
  /** Custo do Atlas por mês, em BRL. */
  costBrlPerMonth: number;
  discount: number;
  /** Preço por mês já com markup e desconto do prazo. */
  monthlyBrl: number;
  months: number;
  planId: EmailProPlan["id"];
  /** Total cobrado na fatura: o prazo inteiro. */
  totalBrl: number;
}

/** Preço de uma caixa: custo do Purelymail → BRL × markup, com o desconto do prazo. */
export function quoteMailbox(args: {
  multiplier: number;
  months: number;
  planId: string;
  usdToBrl: number;
}): EmailProQuote | null {
  const plan = findPlan(args.planId);
  const term = findTerm(args.months);
  if (!(plan && term)) return null;
  if (!(Number.isFinite(args.usdToBrl) && args.usdToBrl > 0)) return null;
  const costBrlPerMonth = mailboxCostUsdPerMonth(plan) * args.usdToBrl;
  const monthlyBrl = ceilCents(
    costBrlPerMonth * args.multiplier * (1 - term.discount)
  );
  return {
    costBrlPerMonth,
    discount: term.discount,
    monthlyBrl,
    months: term.months,
    planId: plan.id,
    totalBrl: Math.round(monthlyBrl * term.months * 100) / 100,
  };
}

/** Domínio digitado → `empresa.com.br` (sem protocolo, caminho, `www.` nem ponto final), ou `null` se inválido. */
export function normalizeDomain(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.$/, "")
    .replace(/^www\./, "");
  if (host.length > 253) return null;
  const labels = host.split(".");
  if (labels.length < 2) return null;
  const ok = labels.every(
    l => /^[a-z0-9-]{1,63}$/.test(l) && !l.startsWith("-") && !l.endsWith("-")
  );
  const tld = labels[labels.length - 1];
  return ok && /^[a-z]{2,}$/.test(tld) ? host : null;
}

/** Parte antes do @ (`contato`, `joao.silva`): letras, números, ponto, hífen e sublinhado; ou `null`. */
export function normalizeLocalPart(input: string): string | null {
  const local = input.trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/.test(local)) return null;
  return local.includes("..") ? null : local;
}

/** Motivo para recusar a senha, ou `null` se serve. */
export function passwordProblem(password: string): string | null {
  if (password.length < 10)
    return "A senha precisa ter pelo menos 10 caracteres.";
  if (password.length > 128)
    return "A senha pode ter no máximo 128 caracteres.";
  if (!(/[a-zA-Z]/.test(password) && /\d/.test(password)))
    return "Use letras e números na senha.";
  return null;
}

/** Servidores para configurar a caixa no celular, Outlook, Thunderbird… (purelymail.com/docs/setup/technical). */
export const EMAIL_PRO_SETTINGS = {
  imap: { host: "imap.purelymail.com", port: 993, security: "SSL/TLS" },
  pop3: { host: "pop3.purelymail.com", port: 995, security: "SSL/TLS" },
  smtp: { host: "smtp.purelymail.com", port: 465, security: "SSL/TLS" },
  smtpStarttls: {
    host: "smtp.purelymail.com",
    port: 587,
    security: "STARTTLS",
  },
  webmail: "https://inbox.purelymail.com",
} as const;

export interface DnsRecordSpec {
  content: string;
  /** Nome completo (`empresa.com.br`, `_dmarc.empresa.com.br`). */
  name: string;
  priority?: number;
  /** Para que serve, na tela do cliente. */
  purpose: string;
  type: "CNAME" | "MX" | "TXT";
}

export const PURELYMAIL_MX = "mailserver.purelymail.com";
export const PURELYMAIL_SPF_INCLUDE = "include:_spf.purelymail.com";

/** Registros que o Purelymail exige no domínio (purelymail.com/docs/domainDocs). */
export function emailProDnsRecords(
  domain: string,
  ownershipCode: string
): DnsRecordSpec[] {
  return [
    {
      content: PURELYMAIL_MX,
      name: domain,
      priority: 50,
      purpose: "Recebimento (MX)",
      type: "MX",
    },
    {
      content: `v=spf1 ${PURELYMAIL_SPF_INCLUDE} ~all`,
      name: domain,
      purpose: "Autoriza o envio (SPF)",
      type: "TXT",
    },
    {
      content: ownershipCode,
      name: domain,
      purpose: "Prova que o domínio é seu",
      type: "TXT",
    },
    ...[1, 2, 3].map(n => ({
      content: `key${n}.dkimroot.purelymail.com`,
      name: `purelymail${n}._domainkey.${domain}`,
      purpose: "Assinatura dos e-mails (DKIM)",
      type: "CNAME" as const,
    })),
    {
      content: "dmarcroot.purelymail.com",
      name: `_dmarc.${domain}`,
      purpose: "Política contra falsificação (DMARC)",
      type: "CNAME",
    },
  ];
}

/** Registro como vem do Cloudflare (TXT com aspas). */
export interface ExistingDnsRecord {
  content: string;
  id: string;
  name: string;
  priority?: number;
  type: string;
}

export interface DnsPlan {
  create: DnsRecordSpec[];
  /** MX de outro provedor na raiz: o e-mail do domínio passa a ser o do Purelymail. */
  remove: ExistingDnsRecord[];
  update: { id: string; record: DnsRecordSpec }[];
}

const unquote = (s: string) =>
  s.startsWith('"') && s.endsWith('"')
    ? s.slice(1, -1).replace(/"\s*"/g, "").replace(/\\"/g, '"')
    : s;

const same = (a: string, b: string) =>
  a.toLowerCase().replace(/\.$/, "") === b.toLowerCase().replace(/\.$/, "");

/** SPF existente + o include do Purelymail, antes do `all` final (sem duplicar). */
export function mergeSpf(current: string): string {
  if (current.toLowerCase().includes(PURELYMAIL_SPF_INCLUDE)) return current;
  const parts = current.trim().split(/\s+/);
  const allAt = parts.findIndex(p => /^[-~+?]?all$/i.test(p));
  if (allAt === -1) return `${parts.join(" ")} ${PURELYMAIL_SPF_INCLUDE} ~all`;
  parts.splice(allAt, 0, PURELYMAIL_SPF_INCLUDE);
  return parts.join(" ");
}

/**
 * O que mudar numa zona para o Purelymail funcionar, mexendo no mínimo:
 * - TXT da raiz: os outros (verificação do Google, etc.) ficam; o SPF existente ganha o include (um domínio só pode
 *   ter um SPF); o TXT de posse só é criado se faltar;
 * - MX da raiz: os de outro provedor saem (o e-mail do domínio passa a chegar no Purelymail);
 * - CNAMEs de DKIM/DMARC: criados, ou corrigidos se apontam para outro lugar. Um registro de outro tipo no mesmo
 *   nome (ex.: TXT `_dmarc`) impediria o CNAME, então sai também.
 */
export function planDnsChanges(
  existing: ExistingDnsRecord[],
  wanted: DnsRecordSpec[]
): DnsPlan {
  const plan: DnsPlan = { create: [], remove: [], update: [] };
  for (const rec of wanted) {
    const atName = existing.filter(e => same(e.name, rec.name));
    if (rec.type === "MX") {
      const mx = atName.filter(e => e.type === "MX");
      if (!mx.some(e => same(e.content, rec.content))) plan.create.push(rec);
      plan.remove.push(...mx.filter(e => !same(e.content, rec.content)));
      continue;
    }
    if (rec.type === "TXT") {
      const txt = atName
        .filter(e => e.type === "TXT")
        .map(e => ({ ...e, text: unquote(e.content) }));
      if (rec.content.startsWith("v=spf1")) {
        const spf = txt.find(e => e.text.toLowerCase().startsWith("v=spf1"));
        if (!spf) plan.create.push(rec);
        else if (!spf.text.toLowerCase().includes(PURELYMAIL_SPF_INCLUDE))
          plan.update.push({
            id: spf.id,
            record: { ...rec, content: mergeSpf(spf.text) },
          });
      } else if (!txt.some(e => e.text === rec.content)) {
        plan.create.push(rec);
      }
      continue;
    }
    // CNAME
    const cname = atName.find(e => e.type === "CNAME");
    if (cname) {
      if (!same(cname.content, rec.content))
        plan.update.push({ id: cname.id, record: rec });
    } else {
      plan.remove.push(...atName);
      plan.create.push(rec);
    }
  }
  return plan;
}
