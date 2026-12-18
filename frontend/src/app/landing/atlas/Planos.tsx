"use client";

import Link from "next/link";
import { Linha } from "./Linha";
import type { LandingPlan } from "./useVpsPrices";

/**
 * 04 — "Potência dedicada para tirar seus projetos do papel.": os Cloud VPS em linhas de tipografia larga (sem
 * cards), o "Mais vendido" aceso, o switch do backup automático (os preços rolam ao trocar) e o link para o VDS.
 * Cada linha leva à configuração do plano.
 */
export function Planos({
  backup,
  onBackup,
  plans,
}: {
  backup: boolean;
  onBackup: (v: boolean) => void;
  plans: LandingPlan[];
}) {
  return (
    <section className="al-planos" id="planos">
      <div className="al-planos__topo" data-revela="">
        <h2 className="al-titulo">
          <Linha>Potência dedicada</Linha>
          <Linha>para tirar seus projetos do papel.</Linha>
        </h2>
        <button
          aria-checked={backup}
          className="al-switch al-sobe"
          onClick={() => onBackup(!backup)}
          role="switch"
          type="button"
        >
          <span aria-hidden className="al-switch__trilho">
            <span />
          </span>
          <span className="al-switch__rotulo">Backup automático ·</span>
          <strong>{backup ? "Ativado" : "Desativado"}</strong>
        </button>
      </div>

      <ol className="al-planos__lista" data-revela="">
        {plans.map((p, i) => (
          <li
            className="al-plano"
            data-pop={p.popular ? "1" : undefined}
            key={p.id}
            style={{ ["--i" as string]: i }}
          >
            <Link
              aria-label={`${p.name}: ${p.specs}. ${p.price.full} por mês em 24 meses`}
              className="al-plano__link"
              href={`/vps/configure/${p.id}?duration=24&backup=${backup}`}
            >
              <span aria-hidden className="al-plano__ponto" />
              <span className="al-plano__nome">
                <span className="al-plano__nome-longo">{p.name}</span>
                <span className="al-plano__nome-curto">{p.short}</span>
                {p.popular ? (
                  <span className="al-plano__selo">Mais vendido</span>
                ) : null}
              </span>
              <span className="al-plano__spec">{p.specs}</span>
              <span className="al-plano__preco">
                {p.old ? (
                  <s className="al-plano__antigo">{p.old.full}</s>
                ) : null}
                <span className="al-plano__moeda">{p.price.symbol}</span>
                <span className="al-plano__valor">
                  {/* Ao trocar o backup a cópia nova entra por baixo. */}
                  <span key={`${backup}-${p.price.value}`}>
                    {p.price.value}
                  </span>
                </span>
                <span className="al-plano__mes">
                  /mês
                  <small>24 meses</small>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <p className="al-planos__vds">
        Quer ainda mais potência?{" "}
        <Link className="al-link al-link--azul" href="/vds">
          Escolha um VDS.
        </Link>
      </p>
    </section>
  );
}
