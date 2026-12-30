import { describe, expect, test } from "bun:test";
import { getClientNavigation } from "./navigation";

describe("getClientNavigation", () => {
  test("mostra o Criador de Sites ao usuário autorizado sem admin", () => {
    expect(
      getClientNavigation({ canAccessSiteBuilder: true, isAdmin: false }).some(
        item => item.href === "/criador-de-sites"
      )
    ).toBe(true);
  });

  test("Criador de Sites abre a conversa da Atlas IA quando aiBuilderHome (cliente comum)", () => {
    const builder = (aiBuilderHome: boolean) =>
      getClientNavigation({
        aiBuilderHome,
        canAccessSiteBuilder: true,
        isAdmin: false,
      }).find(item => item.name === "Criador de Sites");
    expect(builder(true)?.href).toBe("/criador-de-sites/novo/ia");
    // continua marcado como ativo em qualquer tela do criador
    expect(builder(true)?.match).toBe("/criador-de-sites");
    expect(builder(false)?.href).toBe("/criador-de-sites");
  });

  test("Criador de Sites abre a lista de sites para o master, mesmo com o item da IA", () => {
    expect(
      getClientNavigation({
        aiBuilderItem: true,
        canAccessSiteBuilder: true,
        isAdmin: true,
      }).find(item => item.name === "Criador de Sites")?.href
    ).toBe("/criador-de-sites");
  });

  test("Criador em blocos + item Criador com IA para a conta liberada na área", () => {
    const items = getClientNavigation({
      aiBuilderItem: true,
      canAccessSiteBuilder: true,
      isAdmin: false,
    });
    expect(items.find(i => i.name === "Criador de Sites")?.href).toBe(
      "/criador-de-sites"
    );
    expect(items.find(i => i.name === "Criador com IA")?.href).toBe(
      "/criador-de-sites/novo/ia"
    );
  });

  test("Criador com IA (tela do usuário comum) só aparece com aiBuilderItem", () => {
    const preview = (aiBuilderItem: boolean) =>
      getClientNavigation({
        aiBuilderItem,
        canAccessSiteBuilder: true,
        isAdmin: true,
      }).find(item => item.name === "Criador com IA");
    expect(preview(true)?.href).toBe("/criador-de-sites/novo/ia");
    expect(preview(false)).toBeUndefined();
  });

  test("oculta o Criador de Sites ao usuário não autorizado", () => {
    expect(
      getClientNavigation({ canAccessSiteBuilder: false, isAdmin: false }).some(
        item => item.href === "/criador-de-sites"
      )
    ).toBe(false);
  });

  test("conta com acesso de equipe só vê as áreas do cliente que foram liberadas", () => {
    const hrefs = (clientAreas: string[] | null) =>
      getClientNavigation({
        canAccessSiteBuilder: false,
        clientAreas,
        isAdmin: false,
      }).map(i => i.href);
    // sem nada liberado sobra só o Painel
    expect(hrefs([])).toEqual(["/home"]);
    expect(hrefs(["client_domains"])).toEqual(["/home", "/domains"]);
    expect(hrefs(["client_billing"])).toEqual([
      "/home",
      "/billing",
      "/carteira",
    ]);
    // cliente comum (sem restrição) vê tudo, como antes
    expect(hrefs(null)).toContain("/manage/vps");
    expect(hrefs(null)).toContain("/vouchers");
  });

  test("Subcontas só aparece para a conta principal do Criador de Sites", () => {
    const has = (manageSubaccounts: boolean) =>
      getClientNavigation({
        canAccessSiteBuilder: true,
        isAdmin: false,
        manageSubaccounts,
      }).some(i => i.href === "/criador-de-sites/subcontas");
    expect(has(true)).toBe(true);
    expect(has(false)).toBe(false);
  });

  test("o Criador de Sites segue a própria regra, não as áreas do cliente", () => {
    const hasBuilder = getClientNavigation({
      canAccessSiteBuilder: true,
      clientAreas: [],
      isAdmin: false,
    }).some(i => i.href === "/criador-de-sites");
    expect(hasBuilder).toBe(true);
  });

  // Item comentado em navigation.ts enquanto o e-mail profissional está desativado; volta junto com ele.
  // test("E-mail profissional: só com o Purelymail configurado, e para equipe só com a área E-mail", () => {
  //   const hasEmail = (emailPro: boolean, clientAreas: string[] | null) =>
  //     getClientNavigation({
  //       canAccessSiteBuilder: false,
  //       clientAreas,
  //       emailPro,
  //       isAdmin: false,
  //     }).some(i => i.href === "/email-profissional");
  //   expect(hasEmail(false, null)).toBe(false);
  //   expect(hasEmail(true, null)).toBe(true);
  //   expect(hasEmail(true, [])).toBe(false);
  //   expect(hasEmail(true, ["client_email"])).toBe(true);
  // });
});
