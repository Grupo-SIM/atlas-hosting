import type { ReactNode } from "react";

/** Uma linha de título que sobe da máscara quando o bloco `[data-revela]` entra na tela. */
export function Linha({ children }: { children: ReactNode }) {
  return (
    <span className="al-linha">
      <span>{children}</span>
    </span>
  );
}
