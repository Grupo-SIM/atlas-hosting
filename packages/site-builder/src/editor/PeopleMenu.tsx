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
 * Quem está neste editor agora (como no Figma): as bolinhas na barra de cima — clicar numa segue a pessoa (a tela
 * acompanha a dela: página, aparelho e rolagem, até você mexer na tela, apertar Esc ou clicar de novo) — e, na
 * setinha, a lista com a página, o aparelho e o item de cada um, com "Ir até" (leva a tela até a pessoa uma vez) e
 * "Seguir". Só aparece com os cursores ao vivo ligados e mais alguém no editor.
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
  const toggle = () => setOpen(o => !o);
  return (
    <div className="sbe-people" ref={ref}>
      <div
        className={open ? "sbe-people-btn on" : "sbe-people-btn"}
        style={leader ? ({ "--c": leader.color } as CSSProperties) : undefined}
      >
        {leader ? <Icon name="eye" size={13} /> : null}
        <span className="sbe-avatars">
          {/* Como no Figma: clicar na bolinha segue a pessoa (a tela vai até ela e acompanha); de novo, para. */}
          {shown.map(p => {
            const on = p.id === following;
            return (
              <button
                aria-label={
                  on ? `Parar de seguir ${p.name}` : `Seguir ${p.name}`
                }
                aria-pressed={on}
                className={on ? "sbe-avatar-btn on" : "sbe-avatar-btn"}
                key={p.id}
                onClick={() => {
                  setOpen(false);
                  if (on) onFollow(null);
                  else if (p.path) onFollow(p.id);
                  else setOpen(true);
                }}
                style={{ "--c": p.color } as CSSProperties}
                title={
                  on
                    ? `Seguindo ${p.name} — clique para parar`
                    : `${p.name}: clique para seguir (sua tela vai até onde ${p.name} está e acompanha)`
                }
                type="button"
              >
                <Avatar person={p} />
              </button>
            );
          })}
          {people.length > shown.length ? (
            <button
              className="sbe-avatar-btn"
              onClick={toggle}
              title="Ver todos no editor"
              type="button"
            >
              <span className="sbe-avatar more">
                +{people.length - shown.length}
              </span>
            </button>
          ) : null}
        </span>
        <button
          aria-expanded={open}
          aria-label="Quem está no editor"
          className="sbe-people-more"
          onClick={toggle}
          title={`${people.length} ${people.length === 1 ? "pessoa" : "pessoas"} no editor agora`}
          type="button"
        >
          <Icon name="chevron-down" size={12} />
        </button>
      </div>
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
                      : `Seguir ${p.name}: sua tela vai atrás do cursor de ${p.name} (o zoom não para; rolar, clicar ou Esc param)`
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
