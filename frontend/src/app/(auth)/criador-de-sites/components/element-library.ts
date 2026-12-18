"use client";

import type { Block } from "@repo/site-builder";
import type {
  ElementLibrary,
  ElementScope,
  SavedElement,
} from "@repo/site-builder/editor";
import {
  deleteElement,
  listElements,
  renameElement,
  restoreElement,
  saveElement,
} from "@/lib/site-builder/editor-client";

/**
 * "Meus elementos" do editor: os da conta dona do site, ou os de quem usa (editor de templates), mais os elementos
 * padrão (de todos). O admin master ainda salva para todos e tem a lixeira ("Excluídos").
 */
export function elementLibrary(siteId?: string): ElementLibrary {
  return {
    list: async () => (await listElements(siteId)).items as SavedElement[],
    overview: async () => {
      const out = await listElements(siteId);
      return {
        canShare: out.master,
        items: out.items as SavedElement[],
        trash: out.trash as SavedElement[],
      };
    },
    remove: (key: string) => deleteElement(key, siteId),
    removeForever: (key: string) => deleteElement(key, siteId, true),
    rename: async (key: string, name: string, category?: string) =>
      (await renameElement(key, name, siteId, category)) as SavedElement,
    restore: async (key: string) =>
      (await restoreElement(key, siteId)) as SavedElement,
    save: async (
      name: string,
      block: Block,
      category?: string,
      scope?: ElementScope
    ) =>
      (await saveElement(name, block, siteId, category, scope)) as SavedElement,
  };
}
