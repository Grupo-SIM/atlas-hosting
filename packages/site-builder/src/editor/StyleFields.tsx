"use client";

import { type FieldDef, fieldVisible } from "../blocks/types.js";
import { FieldInput } from "./fields.js";
import { ColorField, PopRow, Slider } from "./inspector-controls.js";

/**
 * Campos do bloco que ficam na aba Estilo (`pin: "style"`), com os mesmos controles dela: seletor na linha, cor com o
 * "+" e o quadradinho, barra para número com `range` e a mídia na janelinha do lápis.
 */
export function StyleFields({
  fields,
  onProp,
  onUpload,
  values,
}: {
  fields: FieldDef[];
  onProp: (key: string, value: unknown) => void;
  onUpload?: (file: File) => Promise<string>;
  /** Todos os valores do bloco (com os padrões). */
  values: Record<string, unknown>;
}) {
  return fields
    .filter(f => fieldVisible(f, values))
    .map(field => {
      const { key, label } = field;
      const value = values[key];
      const str = value == null ? "" : String(value);
      const change = (v: unknown) => onProp(key, v);
      if (field.kind === "color")
        return (
          <ColorField
            key={key}
            label={label}
            onChange={change}
            reset="Tirar a cor"
            value={str}
          />
        );
      if (field.kind === "select")
        return (
          <div className="sbe-cf" key={key}>
            <span className="sbe-cf-l">{label}</span>
            <select
              aria-label={label}
              className="sbe-cf-select"
              onChange={e => change(e.target.value)}
              value={str}
            >
              {field.options?.map(o => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        );
      if (field.kind === "number" && field.range)
        return (
          <div className="sbe-stylerange" key={key}>
            <Slider
              label={label}
              max={field.range.max}
              min={field.range.min}
              onChange={change}
              suffix={field.range.unit}
              value={Number(value) || 0}
            />
          </div>
        );
      const input = (
        <FieldInput
          field={field}
          key={key}
          onChange={change}
          onUpload={onUpload}
          value={value}
        />
      );
      // A janelinha já tem o nome no alto: o `sbe-fold-body` deixa o título do campo só para leitores de tela.
      return field.kind === "image" || field.kind === "media" ? (
        <PopRow active={Boolean(str)} key={key} label={label} width={284}>
          <div className="sbe-fold-body">{input}</div>
        </PopRow>
      ) : (
        input
      );
    });
}
