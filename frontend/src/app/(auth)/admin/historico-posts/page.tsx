import { redirect } from "next/navigation";

/** A tela mudou para o Criador de Sites (lá o admin continua vendo todos os sites). */
export default function AdminPostHistoryRedirect() {
  redirect("/criador-de-sites/historico");
}
