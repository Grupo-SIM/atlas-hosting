import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";

/** Sem mexer (mouse, teclado, toque, rolagem) por este tempo, o editor mostra o aviso de inatividade. */
export const IDLE_MS = 15 * 60_000;

export type IdleSave = "error" | "saved" | "saving" | "unsaved";
/** Busca do que outras pessoas salvaram enquanto a pessoa estava parada (`null`: editor sem edição em conjunto). */
export type IdleSync = "checking" | "fail" | "ok" | null;

const hhmm = (t: number) =>
  new Date(t).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

/** "há 3 h 5 min", "há 20 min". */
export function idleFor(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(min / 60);
  const rest = min % 60;
  if (!h) return `há ${min} min`;
  return rest ? `há ${h} h ${rest} min` : `há ${h} h`;
}

/**
 * Aviso de inatividade: a pessoa ficou um tempo sem mexer (a aba aberta, o computador dormindo). Ao abrir, o editor
 * já salva o que faltava e busca o que outras pessoas salvaram; o aviso mostra os dois resultados e só fecha pelo
 * "Continuar editando", para ninguém seguir editando uma versão velha sem saber.
 */
export function IdleDialog({
  error,
  now,
  onContinue,
  onSave,
  save,
  since,
  sync,
}: {
  error?: string;
  now: number;
  onContinue: () => void;
  onSave: () => void;
  save: IdleSave;
  since: number;
  sync: IdleSync;
}) {
  return (
    <Modal className="sbe-idle" label="Inatividade" onClose={onContinue}>
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>Você ficou um tempo sem mexer</h3>
              <p>
                Parado desde {hhmm(since)} · {idleFor(now - since)}
              </p>
            </div>
          </header>
          <div className="body">
            <div className={`sbe-idle-row ${save}`}>
              <Icon
                name={
                  save === "saved"
                    ? "circle-check"
                    : save === "saving"
                      ? "loader-circle"
                      : "circle-alert"
                }
                size={16}
              />
              <span>
                {save === "saved"
                  ? "Tudo o que você fez está salvo"
                  : save === "saving"
                    ? "Salvando o que faltava…"
                    : save === "unsaved"
                      ? "Há alterações não salvas"
                      : `Não deu para salvar${error ? `: ${error}` : ""}`}
              </span>
              {save === "unsaved" || save === "error" ? (
                <button className="sbe-btn" onClick={onSave} type="button">
                  {save === "error" ? "Tentar de novo" : "Salvar agora"}
                </button>
              ) : null}
            </div>
            {sync ? (
              <div className={`sbe-idle-row ${sync}`}>
                <Icon
                  name={
                    sync === "ok"
                      ? "circle-check"
                      : sync === "checking"
                        ? "loader-circle"
                        : "circle-alert"
                  }
                  size={16}
                />
                <span>
                  {sync === "ok"
                    ? "Em dia com o que outras pessoas salvaram"
                    : sync === "checking"
                      ? "Buscando o que outras pessoas salvaram…"
                      : "Não deu para buscar as alterações de outras pessoas agora"}
                </span>
              </div>
            ) : null}
            <Tip
              items={[
                "Depois de 15 min sem mexer, o editor salva o que faltava e traz o que outras pessoas salvaram nesse tempo.",
                "Nada do que você fez se perde: o que não deu para salvar fica guardado neste navegador e o editor tenta de novo sozinho.",
                "Quem edita junto vê as suas alterações poucos segundos depois de salvas.",
              ]}
            />
          </div>
          <footer>
            <button className="sbe-lime" onClick={close} type="button">
              Continuar editando
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}
