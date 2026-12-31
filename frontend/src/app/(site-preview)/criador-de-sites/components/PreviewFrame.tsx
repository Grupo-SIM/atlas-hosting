import type { ReactNode } from "react";

/**
 * O site dentro do iframe da prévia. Sem a barra de rolagem na largura de celular e tablet: ela ocupava 15 px, e o site
 * ficava mais estreito que no canvas e no aparelho de verdade (onde a barra passa por cima).
 */
export default function PreviewFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{"@media (max-width:1024px){html{scrollbar-width:none}}"}</style>
      {children}
    </>
  );
}
