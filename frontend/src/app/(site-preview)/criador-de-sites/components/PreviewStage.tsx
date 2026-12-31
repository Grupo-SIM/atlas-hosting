"use client";

import { Monitor, Smartphone, Tablet } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import { PREVIEW_SCREENS, type PreviewScreen } from "./preview-screen";

const ORDER: PreviewScreen[] = ["computador", "tablet", "celular"];
const ICONS = { celular: Smartphone, computador: Monitor, tablet: Tablet };

/**
 * Pré-visualização do site com a escolha de tela (computador, tablet e celular), sem precisar do modo celular do
 * navegador: o DevTools do Chrome encolhe o player de vídeo de outro site (Vimeo, YouTube) e a prévia parecia quebrada.
 * No tablet e no celular o site abre num iframe da largura do aparelho, então as `@media` valem como na tela de verdade.
 */
export default function PreviewStage({
  actions,
  children,
  frameSrc,
  notice,
  screen: initial,
  title,
  width,
}: {
  actions?: ReactNode;
  /** O site na largura da janela (computador). */
  children: ReactNode;
  /** Endereço do site sozinho, sem as barras, para o iframe. */
  frameSrc: string;
  notice?: ReactNode;
  screen: PreviewScreen;
  title: ReactNode;
  /** Largura escolhida no editor para o aparelho inicial. */
  width?: number;
}) {
  const [screen, setScreen] = useState(initial);
  const framed = screen !== "computador";
  const px =
    screen === initial && width ? width : PREVIEW_SCREENS[screen].width;

  const choose = (next: PreviewScreen) => {
    setScreen(next);
    // Recarregar ou copiar o endereço abre na mesma tela.
    const url = new URL(window.location.href);
    url.searchParams.delete("largura");
    if (next === "computador") url.searchParams.delete("tela");
    else url.searchParams.set("tela", next);
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <div className={cn("flex flex-col", framed && "h-dvh")}>
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-2">
        <div className="text-sm">{title}</div>
        <fieldset
          aria-label="Tela da prévia"
          className="hidden items-center gap-1 rounded-lg border p-0.5 md:flex"
        >
          {ORDER.map(id => {
            const Icon = ICONS[id];
            return (
              <button
                aria-label={PREVIEW_SCREENS[id].label}
                aria-pressed={screen === id}
                className={cn(
                  "flex h-7 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground",
                  screen === id && "bg-muted text-foreground"
                )}
                key={id}
                onClick={() => choose(id)}
                title={PREVIEW_SCREENS[id].label}
                type="button"
              >
                <Icon aria-hidden className="h-4 w-4" />
              </button>
            );
          })}
        </fieldset>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      {notice}
      {framed ? (
        <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-muted p-4">
          <iframe
            className="h-full max-w-none shrink-0 rounded-xl bg-white shadow-lg ring-1 ring-border"
            key={screen}
            src={frameSrc}
            style={{ width: px }}
            title={`Prévia · ${PREVIEW_SCREENS[screen].label}`}
          />
        </div>
      ) : (
        children
      )}
    </div>
  );
}
