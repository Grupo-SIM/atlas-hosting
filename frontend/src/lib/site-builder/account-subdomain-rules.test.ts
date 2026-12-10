import { describe, expect, test } from "bun:test";
import { describeSubdomains, dnsConflicts } from "./account-subdomain-rules";

const records = [
  { content: "1.1.1.1", name: "exemplo.com", type: "A" },
  { content: "exemplo.com", name: "www.exemplo.com", type: "CNAME" },
  { content: "2.2.2.2", name: "blog.exemplo.com", type: "A" },
  { content: "3.3.3.3", name: "loja.exemplo.com", type: "A" },
  { content: "mx.provedor.com", name: "mail.exemplo.com", type: "CNAME" },
  { content: "v=spf1", name: "spf.exemplo.com", type: "TXT" },
  { content: "4.4.4.4", name: "a.b.exemplo.com", type: "A" },
  { content: "5.5.5.5", name: "*.exemplo.com", type: "A" },
  { content: "6.6.6.6", name: "outro.com", type: "A" },
];

describe("describeSubdomains", () => {
  test("lista só subdomínios de um nível que apontam para um servidor, com o que cada um é", () => {
    const list = describeSubdomains(
      "exemplo.com",
      records,
      [
        { domain: "blog.exemplo.com", siteId: "site-1" },
        { domain: "loja.exemplo.com", siteId: "site-2" },
      ],
      "site-1"
    );
    expect(list.map(sub => [sub.label, sub.status, sub.points])).toEqual([
      ["blog", "this_site", "2.2.2.2"],
      ["loja", "other_site", "3.3.3.3"],
      ["mail", "in_use", "mx.provedor.com"],
      ["www", "in_use", "exemplo.com"],
    ]);
  });
});

describe("dnsConflicts", () => {
  test("registro que aponta para outro lugar é conflito", () => {
    expect(dnsConflicts("mail.exemplo.com", records, [])).toHaveLength(1);
  });

  test("o servidor atual deste site não é conflito", () => {
    expect(dnsConflicts("blog.exemplo.com", records, ["2.2.2.2"])).toEqual([]);
  });

  test("subdomínio novo e registros que não apontam servidor (TXT) não são conflito", () => {
    expect(dnsConflicts("novo.exemplo.com", records, [])).toEqual([]);
    expect(dnsConflicts("spf.exemplo.com", records, [])).toEqual([]);
  });
});
