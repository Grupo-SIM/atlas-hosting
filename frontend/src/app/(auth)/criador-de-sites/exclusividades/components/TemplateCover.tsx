import { peekTemplate, wordpressSourceId } from "@repo/site-builder";
import type { ReactNode } from "react";
import { templateThumb } from "@/lib/site-builder/template-thumbs";
import { templateName } from "@/lib/template-exclusivity/names";
import { TemplateThumbImage } from "../../novo/components/TemplateThumbImage";

/** Miniatura pré-gerada do template ou, se não houver, a cor de fundo dele. */
export function TemplateCover({
  children,
  className,
  templateId,
}: {
  children?: ReactNode;
  className?: string;
  templateId: string;
}) {
  const image = templateThumb(wordpressSourceId(templateId));
  const background = peekTemplate(templateId)?.site.theme.bg ?? "#1d1c1a";
  return (
    <div
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{ background }}
    >
      {image && (
        <TemplateThumbImage
          alt={`Prévia do template ${templateName(templateId)}`}
          thumb={image}
        />
      )}
      {children}
    </div>
  );
}

export const PILL_TONES = {
  err: "bg-[color:var(--sbx-err-bg)] text-[color:var(--sbx-err-fg)]",
  lime: "bg-[#d6f34a] text-[#1d1c1a]",
  neutral:
    "border border-[color:var(--sbx-line-soft)] bg-[color:var(--sbx-fill-b)] text-[color:var(--sbx-mid)]",
  ok: "bg-[color:var(--sbx-ok-bg)] text-[color:var(--sbx-ok-fg)]",
  warn: "bg-[color:var(--sbx-warn-bg)] text-[color:var(--sbx-warn-fg)]",
} as const;

export type PillTone = keyof typeof PILL_TONES;

export function StatusPill({
  children,
  className,
  dot,
  size = "sm",
  tone,
}: {
  children: ReactNode;
  className?: string;
  dot?: boolean;
  size?: "xs" | "sm";
  tone: PillTone;
}) {
  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full ${
        size === "xs" ? "px-[9px] py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${PILL_TONES[tone]} ${className ?? ""}`}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
