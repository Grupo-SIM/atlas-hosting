import { useSyncExternalStore } from "react";

/**
 * Seção aberta do painel da direita (`escopo:título`). Uma por vez: abrir uma fecha a que estava aberta; todas começam
 * fechadas e voltam a fechar quando a seleção muda (`closeSections`, chamada pelo Inspector).
 */
let open: string | null = null;
const listeners = new Set<() => void>();

const emit = () => {
  for (const fn of listeners) fn();
};

export function toggleSection(id: string) {
  open = open === id ? null : id;
  emit();
}

export function closeSections() {
  if (open === null) return;
  open = null;
  emit();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** Qual seção está aberta (`null` = todas fechadas). */
export function useOpenSection(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => null
  );
}
