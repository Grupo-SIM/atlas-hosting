import { AtlasLoader } from "@/components/ui/atlas-loader";

export default function LoadingState() {
  return (
    <div className="flex min-h-[200px] items-center justify-center py-20">
      <AtlasLoader label="Verificando disponibilidade" />
    </div>
  );
}
