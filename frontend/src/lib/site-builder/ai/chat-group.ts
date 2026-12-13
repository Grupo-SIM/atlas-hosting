const dayKey = (date: Date) =>
  date.toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" });

/** Grupo da conversa na lista, pelo dia de Fortaleza. */
export function chatGroup(date: Date, now = new Date()): string {
  const days = Math.round(
    (Date.parse(dayKey(now)) - Date.parse(dayKey(date))) / 86_400_000
  );
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  if (days <= 7) return "Últimos 7 dias";
  if (days <= 30) return "Últimos 30 dias";
  return "Mais antigas";
}
