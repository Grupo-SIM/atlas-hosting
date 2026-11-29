import { type NextRequest, NextResponse } from "next/server";

const cut = (v: unknown, max: number) =>
  typeof v === "string" ? v.slice(0, max) : undefined;

/** Recebe os erros que o navegador reporta (`reportClientError`) e escreve no log do servidor. */
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (raw.length > 20_000) return new NextResponse(null, { status: 413 });
    const data = JSON.parse(raw) as Record<string, unknown>;
    console.error("[client-error]", {
      digest: cut(data.digest, 100),
      message: cut(data.message, 500),
      name: cut(data.name, 100),
      stack: cut(data.stack, 4000),
      ua: cut(req.headers.get("user-agent"), 300),
      url: cut(data.url, 500),
      where: cut(data.where, 100),
    });
  } catch {
    // Corpo inválido: nada a registrar.
  }
  return new NextResponse(null, { status: 204 });
}
