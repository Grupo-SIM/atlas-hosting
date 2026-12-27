import { AtlasLoader } from "@/components/ui/atlas-loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SupplierSkeleton({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex justify-center py-10">
        <AtlasLoader className="w-20" label="Consultando fornecedor" />
      </CardContent>
    </Card>
  );
}
