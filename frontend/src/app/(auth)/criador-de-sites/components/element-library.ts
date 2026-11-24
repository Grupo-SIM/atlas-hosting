"use client";

import type { Block } from "@repo/site-builder";
import type { ElementLibrary, SavedElement } from "@repo/site-builder/editor";
import {
  deleteElement,
  listElements,
  renameElement,
  saveElement,
} from "@/lib/site-builder/editor-client";

/** "Meus elementos" do editor: os da conta dona do site, ou os de quem usa (editor de templates). */
export function elementLibrary(siteId?: string): ElementLibrary {
  return {
    list: async () => (await listElements(siteId)) as SavedElement[],
    remove: (key: string) => deleteElement(key, siteId),
    rename: async (key: string, name: string) =>
      (await renameElement(key, name, siteId)) as SavedElement,
    save: async (name: string, block: Block) =>
      (await saveElement(name, block, siteId)) as SavedElement,
  };
}
