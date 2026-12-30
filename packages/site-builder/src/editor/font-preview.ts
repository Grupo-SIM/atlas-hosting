"use client";

import { useEffect, useState } from "react";

/**
 * Amostras das fontes no painel. O CSS do Google com `text=` devolve um arquivo só com as letras pedidas (~2 KB), e ele
 * entra com um **apelido** (`amostra Lora 400`): com o nome de verdade, a amostra tomaria o lugar da fonte do site e as
 * outras letras do canvas sumiriam. As que aparecem juntas na tela vão num pedido só.
 */
const SAMPLE = "AaBbCc";
const BATCH = 12;

/** O texto a mais entra no apelido: dois arquivos com o mesmo nome não se completam, o último esconde o outro. */
const alias = (name: string, weight: number, extra: string) =>
  `amostra ${name} ${weight} ${extra}`.trim();

interface Ask {
  alias: string;
  done: (ok: boolean) => void;
  name: string;
  text: string;
}

const asked = new Map<string, Promise<boolean>>();
const queue = new Map<number, Ask[]>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Endereço do CSS com só as letras de `text`. */
export const sampleUrl = (
  names: readonly string[],
  weight: number,
  text: string
) =>
  `https://fonts.googleapis.com/css2?${names
    .map(
      n =>
        `family=${n.replaceAll(" ", "+")}${weight === 400 ? "" : `:wght@${weight}`}`
    )
    .join("&")}&text=${encodeURIComponent([...new Set(text)].join(""))}`;

/** Família e arquivo de cada `@font-face` do CSS do Google. */
export function parseFaces(css: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of css.matchAll(
    /font-family:\s*'([^']+)'[^}]*?src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+)\)/g
  ))
    if (m[1] && m[2]) out.set(m[1], m[2]);
  return out;
}

async function load(weight: number, asks: Ask[]) {
  let faces = new Map<string, string>();
  try {
    const res = await fetch(
      sampleUrl(
        asks.map(a => a.name),
        weight,
        asks.map(a => a.text).join("")
      )
    );
    if (res.ok) faces = parseFaces(await res.text());
  } catch {
    // Sem internet ou com o Google bloqueado: a linha fica com a letra do editor.
  }
  await Promise.all(
    asks.map(async a => {
      const url = faces.get(a.name);
      if (!url) return a.done(false);
      try {
        const face = new FontFace(a.alias, `url(${url})`);
        await face.load();
        document.fonts.add(face);
        a.done(true);
      } catch {
        a.done(false);
      }
    })
  );
}

function flush() {
  timer = undefined;
  for (const [weight, asks] of queue)
    for (let i = 0; i < asks.length; i += BATCH)
      void load(weight, asks.slice(i, i + BATCH));
  queue.clear();
}

function ask(name: string, weight: number, extra: string): Promise<boolean> {
  const key = `${name}|${weight}|${extra}`;
  const had = asked.get(key);
  if (had) return had;
  const wait = new Promise<boolean>(done => {
    const list = queue.get(weight) ?? [];
    list.push({
      alias: alias(name, weight, extra),
      done,
      name,
      text: `${name}${SAMPLE}${extra}`,
    });
    queue.set(weight, list);
    if (!timer) timer = setTimeout(flush, 40);
  }).then(ok => {
    // Falhou (rede caiu): da próxima vez que a linha aparecer, tenta de novo.
    if (!ok) asked.delete(key);
    return ok;
  });
  asked.set(key, wait);
  return wait;
}

/**
 * `font-family` da amostra. Só pede o arquivo com `visible`; até ele chegar (ou sem internet) devolve `undefined`.
 * `own`: fonte enviada pela pessoa, que o canvas já carregou com o nome dela.
 */
export function useFontSample(
  name: string,
  {
    extra = "",
    own = false,
    visible = true,
    weight = 400,
  }: { extra?: string; own?: boolean; visible?: boolean; weight?: number } = {}
): string | undefined {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (own || !visible) return;
    let on = true;
    void ask(name, weight, extra).then(ok => {
      if (on) setReady(ok);
    });
    return () => {
      on = false;
    };
  }, [name, weight, extra, own, visible]);
  return own
    ? `'${name}', sans-serif`
    : ready
      ? `'${alias(name, weight, extra)}', sans-serif`
      : undefined;
}
