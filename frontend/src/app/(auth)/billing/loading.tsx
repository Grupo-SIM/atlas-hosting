import { AtlasLoader } from "@/components/ui/atlas-loader";

export function BillingListLoading() {
  return (
    <div className="flex justify-center py-24">
      <AtlasLoader label="Carregando as faturas" />
    </div>
  );
}

export default function BillingLoading() {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center">
      <AtlasLoader label="Carregando as faturas" />
    </div>
  );
}
