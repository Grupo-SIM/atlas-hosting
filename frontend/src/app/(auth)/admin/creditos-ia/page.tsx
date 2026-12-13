import { desc, eq, like } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getRealUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pgAiBuilderCreditLot, pgUser } from "@/lib/db/schema";
import { isMasterAdmin } from "@/lib/permissions/master";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import { CREDIT_SCALE } from "@/lib/site-builder/ai/credits";
import { creditsLabel } from "@/lib/site-builder/ai/pricing";
import AddCreditsForm from "./AddCreditsForm";
import { ADMIN_GRANT_PREFIX } from "./limits";

export const metadata: Metadata = { title: "Créditos da Atlas IA - Admin" };

const day = (date: Date) =>
  date.toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" });

/** Só o admin master: coloca créditos da Atlas IA na conta de qualquer usuário. */
export default async function AiCreditsPage() {
  if (!isMasterAdmin(await getRealUser())) redirect("/home");
  const config = atlasCreditsConfigOrNull();
  const grants = await db
    .select({
      createdAt: pgAiBuilderCreditLot.createdAt,
      email: pgUser.email,
      expiresAt: pgAiBuilderCreditLot.expiresAt,
      granted: pgAiBuilderCreditLot.grantedUnits,
      id: pgAiBuilderCreditLot.id,
      name: pgUser.name,
      remaining: pgAiBuilderCreditLot.remainingUnits,
    })
    .from(pgAiBuilderCreditLot)
    .innerJoin(pgUser, eq(pgUser.id, pgAiBuilderCreditLot.userId))
    .where(like(pgAiBuilderCreditLot.sourceReference, `${ADMIN_GRANT_PREFIX}%`))
    .orderBy(desc(pgAiBuilderCreditLot.createdAt))
    .limit(50);
  const months = config?.topupValidityMonths;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="font-bold text-3xl tracking-tight">
          Créditos da Atlas IA
        </h1>
        <p className="mt-1 text-muted-foreground">
          Coloque créditos na conta de qualquer usuário
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adicionar créditos</CardTitle>
          <CardDescription>
            {months
              ? `Somam ao saldo da conta na hora e valem por ${months} ${months === 1 ? "mês" : "meses"}, como os pacotes extras.`
              : "Os créditos da Atlas IA não estão configurados no servidor."}
          </CardDescription>
        </CardHeader>
        <CardContent>{config && <AddCreditsForm />}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Últimos créditos adicionados</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Adicionados</TableHead>
                  <TableHead>Restam</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Validade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {grants.map(g => (
                  <TableRow key={g.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{g.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {g.email}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {creditsLabel(g.granted / CREDIT_SCALE)}
                    </TableCell>
                    <TableCell>
                      {creditsLabel(g.remaining / CREDIT_SCALE)}
                    </TableCell>
                    <TableCell>{day(g.createdAt)}</TableCell>
                    <TableCell>{day(g.expiresAt)}</TableCell>
                  </TableRow>
                ))}
                {grants.length === 0 && (
                  <TableRow>
                    <TableCell
                      className="py-10 text-center text-muted-foreground"
                      colSpan={5}
                    >
                      Nenhum crédito adicionado ainda
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
