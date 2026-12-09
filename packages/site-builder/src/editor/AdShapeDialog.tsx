"use client";

import { type SpotShape, spotShapeSize } from "../blocks/ads.js";
import { Tip } from "./fields.js";
import { Modal } from "./Modal.js";

/** Clique num espaço da coluna da direita que troca de forma (`AdBox` com `column`): o que perguntar. */
export interface AdShapeAsk {
  /** O espaço mostra um anúncio agora (a imagem dele foi pensada para a forma de agora). */
  hasAd: boolean;
  /** A forma de agora. */
  shape: SpotShape;
  slotId: string;
}

const NAMES: Record<SpotShape, string> = {
  quadrado: "quadrado",
  retangulo: "retângulo",
};

/** Desenho da forma na coluna: o espaço (roxo) e, no quadrado, o de baixo — o retângulo ocupa os dois. */
function Shape({ shape }: { shape: SpotShape }) {
  return (
    <span className="col">
      {shape === "retangulo" ? (
        <i className="on tall" />
      ) : (
        <>
          <i className="on" />
          <i />
        </>
      )}
    </span>
  );
}

/**
 * Aviso ao clicar num espaço da coluna da direita (no editor e na prévia do modal Anúncios): trocar de quadrado para o
 * retângulo grande — que ocupa o espaço de dois quadrados — ou o contrário, ou continuar com a forma de agora (e, no
 * editor, mudar a publicidade do espaço).
 */
export function AdShapeDialog({
  ask,
  keepSuffix = "",
  onClose,
  onKeep,
  onSwitch,
  theme,
}: {
  ask: AdShapeAsk;
  /** Completa o botão de continuar ("e mudar a publicidade"). */
  keepSuffix?: string;
  onClose: () => void;
  onKeep: () => void;
  onSwitch: () => void;
  theme: Record<string, string>;
}) {
  const to: SpotShape = ask.shape === "quadrado" ? "retangulo" : "quadrado";
  const size = (s: SpotShape) => {
    const z = spotShapeSize(theme, s);
    return `${z.w} × ${z.h}`;
  };
  const title =
    to === "retangulo"
      ? "Trocar para o retângulo grande?"
      : "Trocar para o quadrado?";
  return (
    <Modal className="sbe-confirm sbe-adshape" label={title} onClose={onClose}>
      {({ close, leave }) => (
        <>
          <header>
            <div>
              <h3>{title}</h3>
              <p>
                {to === "retangulo"
                  ? `O retângulo (${size("retangulo")}) ocupa o espaço de dois quadrados.`
                  : `O quadrado (${size("quadrado")}) ocupa metade do retângulo.`}
              </p>
            </div>
          </header>
          <div aria-hidden="true" className="sbe-adshape-draw">
            <Shape shape={ask.shape} />
            <span>→</span>
            <Shape shape={to} />
          </div>
          <div className="sbe-adshape-tip">
            <Tip
              items={[
                "Vale só para este espaço: os outros da coluna continuam como estão.",
                to === "retangulo"
                  ? "Os espaços de baixo descem; os que não couberem ao lado das notícias não aparecem."
                  : "Os espaços de baixo sobem, e cabe mais um anúncio na coluna.",
                ...(ask.hasAd
                  ? [
                      `A publicidade de agora foi pensada para o ${NAMES[ask.shape]}: no ${NAMES[to]} ela pode aparecer cortada. O tamanho ideal é ${size(to)} px.`,
                    ]
                  : []),
              ]}
            />
          </div>
          <footer>
            <button
              className="sbe-btn round dark"
              onClick={() => leave(onSwitch)}
              type="button"
            >
              Trocar para {NAMES[to]}
            </button>
            <button
              className="sbe-btn round"
              onClick={() => leave(onKeep)}
              type="button"
            >
              Continuar com o {NAMES[ask.shape]}
              {keepSuffix ? ` ${keepSuffix}` : ""}
            </button>
            <button className="sbe-btn round" onClick={close} type="button">
              Cancelar
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}
