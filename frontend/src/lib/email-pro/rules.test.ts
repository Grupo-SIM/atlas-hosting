import { describe, expect, test } from "bun:test";
import {
  emailProDnsRecords,
  mailboxCostUsdPerMonth,
  mergeSpf,
  normalizeDomain,
  normalizeLocalPart,
  parseProfitFee,
  passwordProblem,
  planDnsChanges,
  quoteMailbox,
} from "./rules";

describe("e-mail profissional: preço", () => {
  test("markup do Komodo no mesmo formato do DOMAIN_PROFIT_FEE", () => {
    expect(parseProfitFee("300")).toBe(4);
    expect(parseProfitFee("20")).toBeCloseTo(1.2);
    expect(parseProfitFee("0.2")).toBeCloseTo(1.2);
    expect(parseProfitFee("1.5")).toBeCloseTo(1.5);
    expect(parseProfitFee("")).toBeNull();
    expect(parseProfitFee(undefined)).toBeNull();
    expect(parseProfitFee("abc")).toBeNull();
  });

  test("custo do plano pela tabela do Purelymail (armazenamento + folga de tráfego)", () => {
    expect(
      mailboxCostUsdPerMonth({ id: "essencial", label: "", storageGb: 5 })
    ).toBeCloseTo((5 * 0.56 + 2) / 12);
  });

  test("preço: custo × câmbio × markup, com desconto do prazo, e o prazo inteiro na fatura", () => {
    const month = quoteMailbox({
      months: 1,
      multiplier: 4,
      planId: "essencial",
      usdToBrl: 5,
    });
    // (5 × 0,56 + 2) / 12 = 0,40 USD → R$ 2,00 × 4 = R$ 8,00
    expect(month?.monthlyBrl).toBe(8);
    expect(month?.totalBrl).toBe(8);
    const year = quoteMailbox({
      months: 12,
      multiplier: 4,
      planId: "essencial",
      usdToBrl: 5,
    });
    expect(year?.monthlyBrl).toBe(6.8);
    expect(year?.totalBrl).toBe(81.6);
    expect(
      quoteMailbox({
        months: 3,
        multiplier: 4,
        planId: "essencial",
        usdToBrl: 5,
      })
    ).toBeNull();
    expect(
      quoteMailbox({ months: 1, multiplier: 4, planId: "x", usdToBrl: 5 })
    ).toBeNull();
  });
});

describe("e-mail profissional: endereço", () => {
  test("domínio digitado de qualquer jeito vira o nome limpo", () => {
    expect(normalizeDomain("https://www.Empresa.com.br/contato")).toBe(
      "empresa.com.br"
    );
    expect(normalizeDomain("loja.com.")).toBe("loja.com");
    expect(normalizeDomain("semponto")).toBeNull();
    expect(normalizeDomain("-ruim.com")).toBeNull();
    expect(normalizeDomain("a.b1")).toBeNull();
  });

  test("parte antes do @", () => {
    expect(normalizeLocalPart(" Joao.Silva ")).toBe("joao.silva");
    expect(normalizeLocalPart("contato")).toBe("contato");
    expect(normalizeLocalPart(".contato")).toBeNull();
    expect(normalizeLocalPart("a..b")).toBeNull();
    expect(normalizeLocalPart("com espaço")).toBeNull();
  });

  test("senha forte o bastante", () => {
    expect(passwordProblem("curta1")).not.toBeNull();
    expect(passwordProblem("semnumerosaqui")).not.toBeNull();
    expect(passwordProblem("senhaboa123")).toBeNull();
  });
});

describe("e-mail profissional: DNS", () => {
  const wanted = emailProDnsRecords(
    "empresa.com",
    "purelymail_ownership_proof=abc"
  );

  test("zona vazia: cria os 7 registros", () => {
    const plan = planDnsChanges([], wanted);
    expect(plan.create).toHaveLength(7);
    expect(plan.update).toHaveLength(0);
    expect(plan.remove).toHaveLength(0);
  });

  test("mexe no mínimo: outros TXT ficam, SPF ganha o include, MX antigo sai, CNAME errado é corrigido", () => {
    const plan = planDnsChanges(
      [
        {
          content: '"google-site-verification=xyz"',
          id: "g",
          name: "empresa.com",
          type: "TXT",
        },
        {
          content: '"v=spf1 include:_spf.google.com ~all"',
          id: "spf",
          name: "empresa.com",
          type: "TXT",
        },
        {
          content: "aspmx.l.google.com",
          id: "mx1",
          name: "empresa.com",
          priority: 1,
          type: "MX",
        },
        {
          content: "outro.exemplo.com",
          id: "dm",
          name: "_dmarc.empresa.com",
          type: "CNAME",
        },
        {
          content: '"v=DMARC1; p=none"',
          id: "dtxt",
          name: "_dmarc.empresa.com",
          type: "TXT",
        },
      ],
      wanted
    );
    expect(plan.update.find(u => u.id === "spf")?.record.content).toBe(
      "v=spf1 include:_spf.google.com include:_spf.purelymail.com ~all"
    );
    expect(plan.remove.map(r => r.id)).toEqual(["mx1"]);
    expect(plan.update.find(u => u.id === "dm")?.record.content).toBe(
      "dmarcroot.purelymail.com"
    );
    // o TXT do Google não é tocado; o de posse é criado
    expect(plan.update.some(u => u.id === "g")).toBe(false);
    expect(
      plan.create.some(r => r.content === "purelymail_ownership_proof=abc")
    ).toBe(true);
  });

  test("tudo já certo: nada a fazer", () => {
    const existing = wanted.map((r, i) => ({
      content: r.type === "TXT" ? `"${r.content}"` : r.content,
      id: String(i),
      name: r.name,
      priority: r.priority,
      type: r.type,
    }));
    const plan = planDnsChanges(existing, wanted);
    expect(plan).toEqual({ create: [], remove: [], update: [] });
  });

  test("TXT no lugar do CNAME (ex.: _dmarc) sai para o CNAME entrar", () => {
    const plan = planDnsChanges(
      [
        {
          content: '"v=DMARC1; p=none"',
          id: "d",
          name: "_dmarc.empresa.com",
          type: "TXT",
        },
      ],
      wanted
    );
    expect(plan.remove.map(r => r.id)).toEqual(["d"]);
  });

  test("SPF sem 'all' recebe o include e um ~all", () => {
    expect(mergeSpf("v=spf1 a mx")).toBe(
      "v=spf1 a mx include:_spf.purelymail.com ~all"
    );
  });
});
