import { NextResponse } from "next/server";
import currencyConversion from "@/lib/server/apis/currency";
import { ensureLiveCosts } from "@/lib/server/pricing/contabo-live";
import { getVpsScale } from "@/lib/server/pricing/margins";

const CATEGORIES = ["vps", "vds", "storage-vps"] as const;

/**
 * Câmbio do euro para as telas de VPS. Com `?category=vps|vds|storage-vps` devolve também `scale`, o fator da margem
 * configurada em Administração → Financeiro, e `rate`/`usdRate` já multiplicados por ele: os preços do catálogo (em
 * euro, com a margem de antes) viram o preço configurado só de passar pelo câmbio. `costs` traz o custo atual da Contabo (lido do site dela), que os catálogos usam no lugar dos valores fixos. Sem a categoria, câmbio puro.
 */
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("category");
  const category = CATEGORIES.find(c => c === requested);
  try {
    const [[rate], [usdRate], scale, costs] = await Promise.all([
      currencyConversion.convertMultiple({
        amounts: [1],
        from: "eur",
        to: "brl",
      }),
      currencyConversion.convertMultiple({
        amounts: [1],
        from: "eur",
        to: "usd",
      }),
      category ? getVpsScale(category) : Promise.resolve(1),
      category ? ensureLiveCosts() : Promise.resolve(null),
    ]);

    return NextResponse.json({
      costs,
      rate: rate * scale,
      scale,
      timestamp: new Date().toISOString(),
      usdRate: usdRate * scale,
    });
  } catch (error) {
    console.error("Error fetching euro rate:", error);
    return NextResponse.json(
      { error: "Failed to fetch", rate: 5.86, scale: 1, usdRate: 1.08 },
      { status: 500 }
    );
  }
}
