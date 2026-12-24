"use client";

import { useState } from "react";
import type { FontFile } from "../renderer/fonts.js";
import { uploadSizeError } from "../upload-limits.js";

/** Lista de fontes da pessoa com a nova no fim (a de mesmo nome sai; no máximo 20). */
export const withFont = (custom: FontFile[], font: FontFile): FontFile[] =>
  [...custom.filter(c => c.name !== font.name), font].slice(-20);

/** Envio de um arquivo de fonte (painel da direita e aba Texto): guarda no tema e avisa qual entrou. */
export function useFontUpload({
  custom,
  onDone,
  onTheme,
  onUploadFont,
}: {
  custom: FontFile[];
  onDone?: (name: string) => void;
  onTheme: (patch: Record<string, string>, what: string) => void;
  onUploadFont?: (file: File) => Promise<FontFile>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upload = async (file: File | undefined) => {
    if (!(file && onUploadFont)) return;
    const tooBig = uploadSizeError(file, "font");
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const font = await onUploadFont(file);
      onTheme(
        { fontFiles: JSON.stringify(withFont(custom, font)) },
        `Fonte ${font.name}`
      );
      onDone?.(font.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, upload };
}
