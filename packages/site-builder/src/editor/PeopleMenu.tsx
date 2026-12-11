import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Icon } from "./icons.js";
import type { PeerInfo } from "./LiveCursors.js";
import type { PresenceDevice } from "./types.js";

const DEVICE_ICON = {
  desktop: "monitor",
  mobile: "smartphone",
  tablet: "tablet",
} as const satisfies Record<PresenceDevice, string>;

const DEVICE_NAME: Record<PresenceDevice, string> = {
  desktop: "Computador",
  mobile: "Celular",
  tablet: "Tablet",
};

/** Iniciais para a bolinha da pessoa ("Breno Lima" → "BL"; "Anônimo" → "A"). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

function Avatar({ person }: { person: PeerInfo }) {
  return (
    <span
      className="sbe-avatar"
      style={{ "--c": person.color } as CSSProperties}
    >
      {initials(person.name)}
    </span>
  );
}

/**
 * Quem está neste editor agora (como no Figma): as bolinhas na barra de cima e, ao clicar, a lista com a página, o
 * aparelho e o item de cada um. "Ir até" leva a tela até a pessoa uma vez; "Seguir" faz a tela acompanhar a dela
 * (página, aparelho e rolagem) até você mexer na tela ou apertar Esc. Só aparece com os cursores ao vivo ligados e
 * mais alguém no editor.
 */
export function PeopleMenu({
  following,
  onFocus,
  onFollow,
  pageName,
  people,
}: {
  following: string | null;
  onFocus: (id: string) => void;
  onFollow: (id: string | null) => void;
  /** Nome da página (ou post) de um caminho do site. */
  pageName: (path: string) => string;
  people: PeerInfo[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  if (!people.length) return null;
  const leader = people.find(p => p.id === following);
  const shown = people.slice(0, 3);
  return (
    <div className="sbe-people" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbe-people-btn on" : "sbe-people-btn"}
        onClick={() => setOpen(o => !o)}
        style={leader ? ({ "--c": leader.color } as CSSProperties) : undefined}
        title={
          leader
            ? `Seguindo ${leader.name}`
            : `${people.length} ${people.length === 1 ? "pessoa" : "pessoas"} no editor agora`
        }
        type="button"
      >
        {leader ? <Icon name="eye" size={13} /> : null}
        <span className="sbe-avatars">
          {shown.map(p => (
            <Avatar key={p.id} person={p} />
          ))}
          {people.length > shown.length ? (
            <span className="sbe-avatar more">
              +{people.length - shown.length}
            </span>
          ) : null}
        </span>
      </button>
      {open ? (
        <div className="sbe-people-pop">
          <b>No editor agora</b>
          {people.map(p => {
            const where = [
              p.path === undefined ? "" : pageName(p.path),
              p.item ?? "",
            ].filter(Boolean);
            const on = p.id === following;
            return (
              <div className={on ? "sbe-person on" : "sbe-person"} key={p.id}>
                <Avatar person={p} />
                <div className="sbe-person-txt">
                  <strong>{p.name}</strong>
                  {where.length ? (
                    <span
                      title={[...where, p.device ? DEVICE_NAME[p.device] : ""]
                        .filter(Boolean)
                        .join(" · ")}
                    >
                      {p.device ? (
                        <Icon name={DEVICE_ICON[p.device]} size={11} />
                      ) : null}
                      {where.join(" · ")}
                    </span>
                  ) : null}
                </div>
                <button
                  className="sbe-ibtn"
                  disabled={!p.path}
                  onClick={() => {
                    onFollow(null);
                    onFocus(p.id);
                    setOpen(false);
                  }}
                  title={`Ir até onde ${p.name} está`}
                  type="button"
                >
                  <Icon name="crosshair" size={14} />
                </button>
                <button
                  aria-pressed={on}
                  className={on ? "sbe-follow on" : "sbe-follow"}
                  disabled={!(on || p.path)}
                  onClick={() => {
                    onFollow(on ? null : p.id);
                    setOpen(false);
                  }}
                  title={
                    on
                      ? "Parar de seguir"
                      : `Seguir ${p.name}: sua tela acompanha a tela de ${p.name} até você mexer nela (ou apertar Esc)`
                  }
                  type="button"
                >
                  {on ? "Parar" : "Seguir"}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/** Faixa "Seguindo Fulano" em volta do canvas, com o botão de parar. */
export function FollowBadge({
  leader,
  onStop,
}: {
  leader: PeerInfo;
  onStop: () => void;
}) {
  return (
    <div
      className="sbe-following"
      style={{ "--c": leader.color } as CSSProperties}
    >
      <span>
        <Icon name="eye" size={12} />
        Seguindo {leader.name}
      </span>
      <button
        aria-label="Parar de seguir"
        className="sbe-following-x"
        onClick={onStop}
        title="Parar de seguir (Esc)"
        type="button"
      >
        <Icon name="x" size={12} />
      </button>
    </div>
  );
}
