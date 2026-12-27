"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { AI_CREATOR_PUBLIC_HREF } from "@/lib/site-builder/ai/pending-prompt";

const IDEIAS = [
  "Um site para minha cafeteria, com cardápio e fotos",
  "Uma página para vender meu curso online",
  "Um portfólio de fotografia bem minimalista",
  "Um site para minha clínica, com botão de WhatsApp",
];

/** Exemplos de pedido que se escrevem e se apagam sozinhos. */
function Digitando() {
  const [texto, setTexto] = useState(IDEIAS[0]);
  useEffect(() => {
    // Com movimento reduzido, fica o primeiro exemplo parado.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ideia = 0;
    let letras = 0;
    let apagando = false;
    let timer: ReturnType<typeof setTimeout>;
    const passo = () => {
      letras += apagando ? -1 : 1;
      setTexto(IDEIAS[ideia].slice(0, letras));
      let espera = apagando ? 16 : 42;
      if (!apagando && letras === IDEIAS[ideia].length) {
        apagando = true;
        espera = 2200;
      } else if (apagando && letras === 0) {
        apagando = false;
        ideia = (ideia + 1) % IDEIAS.length;
        espera = 350;
      }
      timer = setTimeout(passo, espera);
    };
    timer = setTimeout(passo, 900);
    return () => clearTimeout(timer);
  }, []);
  return (
    <span aria-hidden className="al-ideia__texto">
      {texto}
      <span className="al-ideia__cursor" />
    </span>
  );
}

/** Cartão da seção do Criador com IA: ele inteiro leva ao criador. */
export function Ideia({ children }: { children: ReactNode }) {
  return (
    <Link className="al-ideia al-sobe" href={AI_CREATOR_PUBLIC_HREF}>
      <Digitando />
      <span className="al-botao al-botao--ia">{children}</span>
    </Link>
  );
}
