"use client";

import { useEffect, useState } from "react";
import { Tip } from "./fields.js";
import { LinkInput } from "./LinkInput.js";
import { linkProblem, normalizeLink } from "./link-rules.js";

/** Link do item selecionado: para onde vai quem clicar nele (ou, num vídeo de link, o endereço do vídeo). */
export interface ItemLink {
  onChange: (value: string) => void;
  value: string;
  /** O item é um vídeo de link (YouTube, Vimeo): o endereço é o do vídeo. */
  video?: boolean;
}

/**
 * Campo do link do item, igual no "Link" da barra e na seção Link do painel da direita: escolhe uma página do site
 * ou cola o link de outro site, e aplica. `onApplied` roda depois de aplicar (a barra fecha a janela).
 */
export function LinkField({
  autoFocus,
  link,
  onApplied,
}: {
  autoFocus?: boolean;
  link: ItemLink;
  onApplied?: () => void;
}) {
  const [draft, setDraft] = useState(link.value);
  useEffect(() => setDraft(link.value), [link.value]);
  const problem = linkProblem(draft);
  const external = /^https?:\/\//i.test(normalizeLink(draft.trim()));
  const apply = () => {
    if (problem) return;
    link.onChange(normalizeLink(draft.trim()));
    onApplied?.();
  };
  if (link.video)
    return (
      <>
        <b>Link do vídeo</b>
        <input
          // biome-ignore lint/a11y/noAutofocus: a janela abre para trocar o link
          autoFocus={autoFocus}
          inputMode="url"
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") apply();
          }}
          placeholder="https://www.youtube.com/watch?v=…"
          type="text"
          value={draft}
        />
        <Tip
          items={[
            "Este é o link do vídeo que aparece aqui.",
            "Para trocar, cole o link de outro vídeo do YouTube ou do Vimeo.",
          ]}
        />
        <div className="sbq-ops">
          <button
            disabled={Boolean(problem) || draft.trim() === link.value}
            onClick={apply}
            type="button"
          >
            Trocar vídeo
          </button>
        </div>
      </>
    );
  return (
    <>
      <b>Ao clicar, vai para</b>
      <LinkInput
        autoFocus={autoFocus}
        onChange={setDraft}
        onEnter={apply}
        value={draft}
      />
      <Tip>
        {external
          ? "Outro site: abre em uma nova aba, e o seu site continua aberto."
          : "Ligue o switch para escolher uma página ou categoria do site. Desligado, cole o link de outro site (https://…)."}
      </Tip>
      <div className="sbq-ops">
        <button disabled={Boolean(problem)} onClick={apply} type="button">
          Aplicar link
        </button>
      </div>
    </>
  );
}
