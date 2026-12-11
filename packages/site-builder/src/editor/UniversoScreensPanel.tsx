"use client";

import type { Block, Site } from "../model/index.js";
import { Icon } from "./icons.js";
import { findBlock, updateBlockProps } from "./tree.js";

export interface UniversoScreen {
  blockId: string;
  editorOption?: number;
  editorState: "fan" | "loader" | "carousel" | "back" | "countdown" | "panel";
  label: string;
  path: string;
}

/** Uma tela é uma vista do mesmo bloco; seu conteúdo continua nos campos originais. */
function screensOf(block: Block, path: string): UniversoScreen[] {
  const screen = (
    editorState: UniversoScreen["editorState"],
    label: string,
    editorOption?: number
  ): UniversoScreen => ({
    blockId: block.id,
    editorOption,
    editorState,
    label,
    path,
  });
  if (block.type === "uvPanel")
    return [screen("panel", "Links"), screen("countdown", "Redirecionamento")];
  if (block.type !== "uvStage") return [];
  const options = Array.isArray(block.props.options) ? block.props.options : [];
  return [
    screen("fan", "Cartas iniciais"),
    screen("loader", "Carregamento"),
    ...options.flatMap((option: unknown, index: number) => {
      const item: Record<string, unknown> =
        option && typeof option === "object"
          ? (option as Record<string, unknown>)
          : {};
      const title =
        typeof item.title === "string" && item.title.trim()
          ? item.title
          : `Opção ${index + 1}`;
      return [
        screen("carousel", `${title} · Frente`, index + 1),
        ...(item.kind === "links"
          ? []
          : [screen("back", `${title} · Verso`, index + 1)]),
      ];
    }),
    screen("countdown", "Redirecionamento"),
  ];
}

function blockScreens(blocks: Block[], path: string): UniversoScreen[] {
  return blocks.flatMap(block => [
    ...screensOf(block, path),
    ...blockScreens(block.children ?? [], path),
  ]);
}

/** Aplicado somente ao canvas e ao inspetor: nunca entra no histórico, no salvamento ou na publicação. */
export function universoScreenSite(
  site: Site,
  screen: UniversoScreen | null
): Site {
  if (site.theme.variant !== "universo" || !screen) return site;
  return updateBlockProps(site, screen.blockId, {
    editorState: screen.editorState,
    ...(screen.editorOption === undefined
      ? {}
      : { editorOption: screen.editorOption }),
  });
}

export function UniversoScreensPanel({
  site,
  path,
  onOpen,
}: {
  site: Site;
  path: string;
  onOpen: (screen: UniversoScreen) => void;
}) {
  return (
    <nav
      aria-label="Telas do Universo"
      className="sbe-scroll"
      style={{ padding: 14 }}
    >
      <h3 style={{ fontSize: 14, margin: "0 0 6px" }}>Telas do Universo</h3>
      <p
        style={{
          color: "var(--mute)",
          fontSize: 12,
          lineHeight: 1.5,
          margin: "0 0 16px",
        }}
      >
        Escolha uma tela e edite os textos, links e imagens no canvas ou no
        painel da direita.
      </p>
      {site.pages.map(page => {
        const pagePath = page.slug ? `/${page.slug}/` : "/";
        const screens = blockScreens(page.blocks, pagePath);
        if (!screens.length) return null;
        return (
          <section key={page.id} style={{ marginBottom: 18 }}>
            <h4
              style={{
                color: "var(--mute)",
                fontSize: 11,
                margin: "0 0 7px",
                textTransform: "uppercase",
              }}
            >
              {page.slug ? page.title : "Início"}
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              {screens.map(screen => {
                const block = findBlock(site, screen.blockId);
                const state =
                  block?.props.editorState ??
                  (block?.type === "uvStage" ? "fan" : "panel");
                const active =
                  path.replace(/\/$/, "") === pagePath.replace(/\/$/, "") &&
                  state === screen.editorState &&
                  (screen.editorOption === undefined ||
                    Number(block?.props.editorOption ?? 1) ===
                      screen.editorOption);
                return (
                  <button
                    aria-pressed={active}
                    key={`${screen.blockId}-${screen.editorState}-${screen.editorOption ?? 0}`}
                    onClick={() => onOpen(screen)}
                    style={{
                      alignItems: "center",
                      background: active ? "var(--ink)" : "#fff",
                      border: "1px solid var(--line)",
                      borderRadius: 9,
                      color: active ? "#fff" : "var(--ink)",
                      cursor: "pointer",
                      display: "flex",
                      fontSize: 12,
                      gap: 8,
                      lineHeight: 1.4,
                      padding: "10px 12px",
                      textAlign: "left",
                      width: "100%",
                    }}
                    type="button"
                  >
                    <Icon
                      name={
                        screen.editorState === "back"
                          ? "layers"
                          : "layout-template"
                      }
                      size={15}
                    />
                    <span>{screen.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </nav>
  );
}
