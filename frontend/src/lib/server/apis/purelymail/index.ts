/**
 * Cliente da API do Purelymail (https://news.purelymail.com/api/index.html): POST JSON em
 * `https://purelymail.com/api/v0/<operação>`, autenticado pelo cabeçalho `Purelymail-Api-Token`
 * (variável `PURELYMAIL_API_TOKEN`, no Komodo). A resposta vem como `{ type: "success", result }` ou
 * `{ type: "error", code, message }`.
 */

const BASE_URL = "https://purelymail.com/api/v0";

export class PurelymailError extends Error {
  readonly code: string;

  constructor(message: string, code = "unknown") {
    super(message);
    this.code = code;
    this.name = "PurelymailError";
  }
}

export interface PurelymailDomain {
  dnsSummary: {
    passesDkim: boolean;
    passesDmarc: boolean;
    passesMx: boolean;
    passesSpf: boolean;
  };
  isShared: boolean;
  name: string;
}

export const purelymailToken = (): string =>
  process.env.PURELYMAIL_API_TOKEN?.trim() ?? "";

async function call<T>(operation: string, body: object = {}): Promise<T> {
  const token = purelymailToken();
  if (!token)
    throw new PurelymailError("PURELYMAIL_API_TOKEN não definido.", "no_token");
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/${operation}`, {
      body: JSON.stringify(body),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Purelymail-Api-Token": token,
      },
      method: "POST",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw new PurelymailError(
      `Purelymail fora do ar (${operation}): ${error instanceof Error ? error.message : String(error)}`,
      "network"
    );
  }
  const text = await res.text();
  let json: { code?: string; message?: string; result?: T; type?: string } = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    // resposta que não é JSON: cai no erro abaixo com o status
  }
  if (!res.ok || json.type === "error") {
    throw new PurelymailError(
      json.message || `Purelymail respondeu ${res.status} em ${operation}.`,
      json.code || String(res.status)
    );
  }
  return (json.result ?? {}) as T;
}

export const purelymail = {
  /** Adiciona o domínio à conta. Exige o TXT de posse (`getOwnershipCode`) já publicado no DNS. */
  addDomain: (domainName: string) =>
    call<Record<string, never>>("addDomain", { domainName }),

  /** Saldo pré-pago da conta (USD, como texto). */
  checkAccountCredit: () => call<{ credit: string }>("checkAccountCredit"),

  createUser: (args: {
    domainName: string;
    password: string;
    userName: string;
  }) =>
    call<Record<string, never>>("createUser", {
      domainName: args.domainName,
      enablePasswordReset: false,
      enableSearchIndexing: true,
      password: args.password,
      sendWelcomeEmail: false,
      userName: args.userName,
    }),

  /** Apaga a caixa e todos os e-mails dela. */
  deleteUser: (userName: string) =>
    call<Record<string, never>>("deleteUser", { userName }),

  /** Valor do TXT de posse (o mesmo para todos os domínios da conta do Atlas). */
  getOwnershipCode: () => call<{ code: string }>("getOwnershipCode"),

  listDomains: () =>
    call<{ domains: PurelymailDomain[] }>("listDomains", {
      includeShared: false,
    }),

  listUsers: () => call<{ users: string[] }>("listUser"),

  /** Pede ao Purelymail para conferir o DNS do domínio de novo. */
  recheckDns: (name: string) =>
    call<Record<string, never>>("updateDomainSettings", {
      name,
      recheckDns: true,
    }),

  /** Troca a senha da caixa (`userName` = endereço completo). */
  setPassword: (userName: string, newPassword: string) =>
    call<Record<string, never>>("modifyUser", { newPassword, userName }),
};
