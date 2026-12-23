import { useSyncExternalStore } from "react";

/**
 * Seções do painel da direita (`escopo:título`). Várias podem ficar abertas; cada uma começa como o Inspector manda
 * (`defaultOpen`) e volta a isso quando a seleção muda (`resetSections`). Aqui fica só o que a pessoa mudou.
 */
let picked: ReadonlyMap<string, boolean> = new Map();
const listeners = new Set<() => void>();

const emit = () => {
  for (const fn of listeners) fn();
};

export function setSection(id: string, open: boolean) {
  picked = new Map(picked).set(id, open);
  emit();
}

export function resetSections() {
  if (picked.size === 0) return;
  picked = new Map();
  emit();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const none: ReadonlyMap<string, boolean> = new Map();

/** O que a pessoa abriu (`true`) ou fechou (`false`) desde que a seleção mudou. */
export function usePickedSections(): ReadonlyMap<string, boolean> {
  return useSyncExternalStore(
    subscribe,
    () => picked,
    () => none
  );
}
