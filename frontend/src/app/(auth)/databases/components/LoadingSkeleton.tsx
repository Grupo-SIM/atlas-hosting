import { AtlasLoader } from "@/components/ui/atlas-loader";

export function LoadingSkeleton() {
  return (
    <div className="flex min-h-[320px] items-center justify-center p-4">
      <AtlasLoader className="w-24" label="Carregando o banco de dados" />
    </div>
  );
}
