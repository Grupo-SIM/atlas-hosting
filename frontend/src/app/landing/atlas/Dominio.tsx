"use client";

import { type FormEvent, useRef, useState } from "react";
import { Linha } from "./Linha";

export const TLDS = [
  { desc: "A principal do Brasil.", tld: ".com.br" },
  { desc: "A mais usada do mundo.", tld: ".com" },
  { desc: "Entre as mais registradas, logo depois do .com.", tld: ".net" },
  {
    desc: "Também entre as mais registradas, muito usada por projetos e instituições.",
    tld: ".org",
  },
  { desc: "A preferida de startups e empresas de tecnologia.", tld: ".io" },
] as const;

export const PLACEHOLDER = "seunegocio";

/** O nome digitado, limpo para domínio (minúsculas, sem acento, só letras, números e hífen). */
export const cleanName = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(".")[0]
    .replace(/[^a-z0-9-]/g, "");

function problem(name: string): string {
  if (/\s/.test(name)) return "Sem espaço: junte as palavras ou use hífen.";
  if (/[^a-z0-9-]/i.test(name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
    return "Use só letras, números e hífen.";
  if (/^-|-$/.test(name))
    return "O nome não pode começar nem terminar com hífen.";
  return "";
}

/**
 * 03 — "Comece pelo nome.": a linha de campo gigante ("seunegocio" apagado + a terminação acesa), o ponto do ".com"
 * onde pousa o ponto que veio do globo, e as terminações. Buscar leva à busca de domínios de verdade.
 */
export function Dominio({
  name,
  onName,
  onTld,
  tld,
}: {
  name: string;
  onName: (v: string) => void;
  onTld: (v: string) => void;
  tld: string;
}) {
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dot, ...rest] = tld;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const raw = inputRef.current?.value ?? name;
    const bad = raw.trim() ? problem(raw.trim()) : "Digite o nome do seu site.";
    if (bad) {
      setError(bad);
      setShake(s => s + 1);
      inputRef.current?.focus();
      return;
    }
    window.location.href = `/domains/search?q=${encodeURIComponent(`${cleanName(raw)}${tld}`)}`;
  };

  return (
    <section className="al-dom" data-al-dominio="" id="dominio">
      <div className="al-dom__topo" data-revela="">
        <h2 className="al-titulo">
          <Linha>Comece</Linha>
          <Linha>pelo nome.</Linha>
        </h2>
        <p className="al-corpo al-sobe">
          Encontre um domínio e registre junto com sua VPS, no mesmo carrinho em
          um pagamento só.
        </p>
      </div>

      <form
        className="al-dom__form"
        data-erro={error ? "1" : undefined}
        data-treme={shake || undefined}
        key={shake}
        noValidate
        onSubmit={submit}
      >
        <label className="al-dom__rotulo" htmlFor="al-dominio">
          Nome do seu site
        </label>
        <div className="al-dom__linha">
          <div className="al-dom__campo">
            {/* O espelho mede o texto (ou o exemplo) para a terminação vir colada no fim. */}
            <span aria-hidden className="al-dom__espelho">
              <span className={name ? "" : "al-dom__exemplo"}>
                {name || PLACEHOLDER}
              </span>
              <span className="al-dom__sufixo">
                <span className="al-dom__ponto">
                  {dot}
                  <span className="al-dom__luz" data-al-alvo="" />
                </span>
                {rest.join("")}
              </span>
            </span>
            <input
              aria-describedby={error ? "al-dominio-erro" : undefined}
              aria-invalid={error ? true : undefined}
              autoCapitalize="none"
              autoComplete="off"
              className="al-dom__input"
              id="al-dominio"
              inputMode="url"
              maxLength={63}
              onChange={e => {
                const v = e.target.value;
                onName(v);
                if (error) setError(v ? problem(v) : "");
              }}
              ref={inputRef}
              spellCheck={false}
              type="text"
              value={name}
            />
          </div>
          <button
            className="al-botao al-botao--azul al-dom__buscar"
            type="submit"
          >
            <span className="al-botao__rotulo" data-r="Buscar">
              Buscar
            </span>
            <span aria-hidden className="al-seta">
              →
            </span>
          </button>
        </div>
        <p
          aria-live="polite"
          className="al-dom__erro"
          id="al-dominio-erro"
          role={error ? "alert" : undefined}
        >
          {error}
        </p>
      </form>

      <ul className="al-dom__tlds" data-revela="">
        {TLDS.map(t => (
          <li className="al-sobe" key={t.tld}>
            <button
              aria-pressed={t.tld === tld}
              className="al-tld"
              onClick={() => onTld(t.tld)}
              type="button"
            >
              <span aria-hidden className="al-tld__ponto" />
              <span className="al-tld__nome">{t.tld}</span>
            </button>
            <span className="al-tld__desc">{t.desc}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
