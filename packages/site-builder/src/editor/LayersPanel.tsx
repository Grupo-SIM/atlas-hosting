"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { AI_SECTION } from "../blocks/ai-section.js";
import {
  getBlockDefinition,
  listBlockDefinitions,
} from "../blocks/registry.js";
import { isContainer } from "../blocks/section.js";
import type { BlockGroup } from "../blocks/types.js";
import { isAdPlaceBlock } from "../model/ad-access.js";
import type { Block } from "../model/index.js";
import type { ElementNode } from "./dom-tree.js";
import { Icon } from "./icons.js";
import type { DropPlace, DropTarget } from "./tree.js";

const GROUP_LABEL: Record<BlockGroup, string> = {
  blog: "Blog",
  charts: "Gráficos e tabelas",
  content: "Conteúdo",
  frames: "Molduras e mockups",
  graphics: "Elementos gráficos",
  kitConversion: "Conversão e preços",
  kitFeatures: "Recursos e benefícios",
  kitFloat: "Botões flutuantes",
  kitHeader: "Cabeçalho",
  kitHero: "Hero",
  kitImage: "Imagens",
  kitInfo: "Informações e fechamento",
  kitLinktree: "Linktree",
  kitNews: "Notícias",
  kitSocial: "Prova social",
  kitSocialIcons: "Redes sociais",
  kitVideo: "Vídeo",
  layout: "Estrutura",
  media: "Mídia",
  shapes: "Formas",
};

export interface LayerSection {
  blocks: Block[];
  key: string;
  label: string;
}

interface Props {
  elPath: string;
  /** O elemento foi excluído (oculto) pelo Delete? Aparece apagado, com o olho para mostrar de novo. */
  elementHidden?: (blockId: string, path: string) => boolean;
  onShowElement?: (blockId: string, path: string) => void;
  getElements: (blockId: string) => ElementNode[];
  onAdd: (type: string) => void;
  /** "+" de uma seção ou coluna: escolher o que entra dentro dela. */
  onAddInside?: (id: string) => void;
  /** "+" da página: abre o menu da seção nova, encostado no botão clicado. */
  onAddSection?: (target: DropTarget, button: Element) => void;
  onInsert: (type: string, target: DropTarget) => void;
  /**
   * Setinhas da camada do item selecionado: troca ele de lugar com o vizinho na montagem (−1 = antes, 1 = depois),
   * como na lista. A camada da frente/de trás fica em Estilo → Camada.
   */
  onStep?: (dir: -1 | 1) => void;
  onMove: (id: string, target: DropTarget) => void;
  /** O item não tem área na tela aberta (só do celular, dentro de um menu fechado): a linha avisa. */
  elementGone?: (blockId: string, path: string) => boolean;
  /** Mouse em cima de uma linha: a área dela acende no canvas (`null` ao sair). */
  onHover?: (at: { blockId: string; path: string } | null) => void;
  onSelect: (id: string) => void;
  onSelectElement: (blockId: string, path: string, label: string) => void;
  onToggleHidden: (id: string) => void;
  /** Site na regra antiga: o bloco "Anúncio" continua na lista de quem edita. */
  legacyAds?: boolean;
  /** Seção da lista que é a página aberta (`LayerSection.key`): é nela que o "+" abre seções novas. */
  pageKey?: string;
  sections: LayerSection[];
  selectedId: string | null;
}

/** Blocos que levam `id` dentro deles (do de fora para o de dentro), sem o próprio; `null` se ele não está em `blocks`. */
function blockChain(blocks: Block[], id: string): string[] | null {
  for (const b of blocks) {
    if (b.id === id) return [];
    const inner = b.children ? blockChain(b.children, id) : null;
    if (inner) return [b.id, ...inner];
  }
  return null;
}

/** Árvore de blocos da página aberta (cabeçalho, conteúdo e rodapé), como as camadas do protótipo. */
export function LayersPanel({
  elPath,
  elementHidden,
  onShowElement,
  getElements,
  onAdd,
  onAddInside,
  legacyAds = false,
  onAddSection,
  onInsert,
  onStep,
  onMove,
  elementGone,
  onHover,
  onSelect,
  onSelectElement,
  onToggleHidden,
  pageKey,
  sections,
  selectedId,
}: Props) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);

  // Arrastar e soltar: `drag` = o que está sendo arrastado; `over` = linha/zona sob o ponteiro.
  const [drag, setDrag] = useState<{ id?: string; type?: string } | null>(null);
  const [over, setOver] = useState<{ key: string; place: DropPlace } | null>(
    null
  );
  const endDrag = () => {
    setDrag(null);
    setOver(null);
  };
  const drop = (target: DropTarget) => {
    if (drag?.id) onMove(drag.id, target);
    else if (drag?.type) onInsert(drag.type, target);
    endDrag();
  };

  const toggle = (id: string) => setCollapsed(c => ({ ...c, [id]: !c[id] }));

  // O item selecionado sempre aparece: abre o caminho até ele (o bloco de colunas em volta de um bloco, a caixa em volta
  // do item) e rola a lista até a linha dele, como nas camadas do Canva.
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!selectedId) return;
    const chain = sections
      .map(sec => blockChain(sec.blocks, selectedId))
      .find(Boolean);
    const parts = elPath ? elPath.split(".") : [];
    const keys = [
      ...(chain ?? []),
      selectedId,
      ...parts
        .slice(0, -1)
        .map((_, i) => `${selectedId}:${parts.slice(0, i + 1).join(".")}`),
    ];
    setCollapsed(c => {
      const shut = keys.filter(k =>
        k === selectedId || k.includes(":") ? c[k] === true : c[k] !== false
      );
      if (!shut.length) return c;
      const next = { ...c };
      for (const k of shut) next[k] = false;
      return next;
    });
    const frame = requestAnimationFrame(() => {
      const root = rootRef.current;
      const row =
        root?.querySelector<HTMLElement>(".sbe-layer.el.on") ??
        root?.querySelector<HTMLElement>(`[data-layer-id="${selectedId}"]`);
      if (!(root && row)) return;
      // Só a lista rola (o `scrollIntoView` rolaria também o editor em volta).
      const box = root.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      if (r.top < box.top) root.scrollTop -= box.top - r.top + 8;
      else if (r.bottom > box.bottom)
        root.scrollTop += r.bottom - box.bottom + 8;
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, elPath]);

  const elementRows = (
    blockId: string,
    nodes: ElementNode[],
    depth: number
  ): ReactNode =>
    nodes.map(n => {
      const key = `${blockId}:${n.path}`;
      const closed = collapsed[key];
      const off = elementHidden?.(blockId, n.path) ?? false;
      const gone = !off && (elementGone?.(blockId, n.path) ?? false);
      return (
        <div key={n.path}>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: linha clicável da árvore */}
          <div
            className={[
              "sbe-layer el",
              selectedId === blockId && elPath === n.path ? "on" : "",
              off ? "off" : "",
              gone ? "gone" : "",
            ].join(" ")}
            onClick={() => onSelectElement(blockId, n.path, n.label)}
            onMouseEnter={() => onHover?.({ blockId, path: n.path })}
            onMouseLeave={() => onHover?.(null)}
            style={{ paddingLeft: 6 + depth * 14 }}
          >
            {n.children.length ? (
              <button
                className="eye"
                onClick={e => {
                  e.stopPropagation();
                  toggle(key);
                }}
                style={{ color: "#9a968e" }}
                type="button"
              >
                <Icon
                  name={closed ? "chevron-right" : "chevron-down"}
                  size={12}
                />
              </button>
            ) : (
              <span className="gap" />
            )}
            <span className="ico">
              <Icon name="box" size={11} />
            </span>
            <span className="name">{n.label}</span>
            {gone ? (
              <span
                className="tag"
                title="Não aparece agora: é de outro aparelho (veja no Celular) ou está dentro de algo que abre, como um menu."
              >
                fora da tela
              </span>
            ) : null}
            {off && onShowElement ? (
              <button
                className="eye off"
                onClick={e => {
                  e.stopPropagation();
                  onShowElement(blockId, n.path);
                }}
                title="Mostrar de novo"
                type="button"
              >
                <Icon name="eye-off" size={13} />
              </button>
            ) : null}
            {onStep && selectedId === blockId && elPath === n.path ? (
              <span className="lay">
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onStep(-1);
                  }}
                  title="Mover para cima (antes do item de cima)"
                  type="button"
                >
                  <Icon name="arrow-up" size={11} />
                </button>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onStep(1);
                  }}
                  title="Mover para baixo (depois do item de baixo)"
                  type="button"
                >
                  <Icon name="arrow-down" size={11} />
                </button>
              </span>
            ) : null}
          </div>
          {n.children.length && !closed
            ? elementRows(blockId, n.children, depth + 1)
            : null}
        </div>
      );
    });

  const rows = (blocks: Block[], depth: number, page = false) =>
    blocks.map(b => {
      const elements = b.hidden ? [] : getElements(b.id);
      const kids = (b.children?.length ?? 0) + elements.length;
      // Só o bloco selecionado abre sozinho; os demais abrem pelo chevron.
      const closed = collapsed[b.id] ?? selectedId !== b.id;
      return (
        <div key={b.id}>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: linha clicável da árvore */}
          <div
            className={[
              "sbe-layer",
              selectedId === b.id ? "on" : "",
              b.hidden ? "off" : "",
              drag?.id === b.id ? "dragging" : "",
              over?.key === b.id ? `drop-${over.place}` : "",
            ].join(" ")}
            data-layer-id={b.id}
            draggable
            onClick={() => onSelect(b.id)}
            onDragEnd={endDrag}
            onDragOver={e => {
              if (!drag || drag.id === b.id) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              const y = (e.clientY - r.top) / r.height;
              const place: DropPlace =
                Array.isArray(b.children) && y > 0.3 && y < 0.7
                  ? "inside"
                  : y < 0.5
                    ? "before"
                    : "after";
              if (over?.key !== b.id || over.place !== place)
                setOver({ key: b.id, place });
            }}
            onDragStart={e => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", b.id);
              setDrag({ id: b.id });
            }}
            onDrop={e => {
              e.preventDefault();
              if (over?.key === b.id) drop({ id: b.id, place: over.place });
              else endDrag();
            }}
            onMouseEnter={() => onHover?.({ blockId: b.id, path: "" })}
            onMouseLeave={() => onHover?.(null)}
            style={{ paddingLeft: 6 + depth * 14 }}
          >
            {kids ? (
              <button
                className="eye"
                onClick={e => {
                  e.stopPropagation();
                  toggle(b.id);
                }}
                style={{ color: "#9a968e" }}
                type="button"
              >
                <Icon
                  name={closed ? "chevron-right" : "chevron-down"}
                  size={12}
                />
              </button>
            ) : (
              <span className="gap" />
            )}
            <span className="ico">
              <Icon name="box" size={13} />
            </span>
            <span className="name">
              {getBlockDefinition(b.type)?.label ?? b.type}
            </span>
            {onAddInside && isContainer(b.type) ? (
              <button
                className="eye plus"
                onClick={e => {
                  e.stopPropagation();
                  onAddInside(b.id);
                }}
                title="Adicionar aqui dentro"
                type="button"
              >
                <Icon
                  name={page && onAddSection ? "layout-template" : "plus"}
                  size={page && onAddSection ? 12 : 14}
                />
              </button>
            ) : null}
            {page && onAddSection ? (
              <button
                className="eye plus"
                onClick={e => {
                  e.stopPropagation();
                  onAddSection({ id: b.id, place: "after" }, e.currentTarget);
                }}
                title="Nova seção abaixo desta"
                type="button"
              >
                <Icon name="plus" size={14} />
              </button>
            ) : null}
            <button
              className={b.hidden ? "eye off" : "eye"}
              onClick={e => {
                e.stopPropagation();
                onToggleHidden(b.id);
              }}
              title={b.hidden ? "Mostrar" : "Ocultar"}
              type="button"
            >
              <Icon name={b.hidden ? "eye-off" : "eye"} size={13} />
            </button>
          </div>
          {kids && !closed ? (
            <>
              {elementRows(b.id, elements, depth + 1)}
              {rows(b.children ?? [], depth + 1)}
            </>
          ) : null}
        </div>
      );
    });

  return (
    <div className="sbe-scroll" ref={rootRef}>
      <div className="sbe-layers">
        {sections.map(section => (
          <div key={section.key}>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: título da seção também recebe blocos soltos */}
            <div
              className={
                over?.key === `start:${section.key}`
                  ? "sbe-layer group drop-after"
                  : "sbe-layer group"
              }
              onDragOver={e => {
                if (!drag) return;
                e.preventDefault();
                if (over?.key !== `start:${section.key}`)
                  setOver({ key: `start:${section.key}`, place: "after" });
              }}
              onDrop={e => {
                e.preventDefault();
                drop({ end: false, root: section.key });
              }}
            >
              <span className="gap" />
              <span className="ico">
                <Icon name="file" size={13} />
              </span>
              <span className="name">{section.label}</span>
              {section.key === pageKey && onAddSection ? (
                <button
                  className="eye plus on"
                  onClick={e =>
                    onAddSection(
                      { end: false, root: section.key },
                      e.currentTarget
                    )
                  }
                  title="Nova seção no começo da página"
                  type="button"
                >
                  <Icon name="plus" size={14} />
                </button>
              ) : null}
            </div>
            {rows(section.blocks, 1, section.key === pageKey)}
            {section.key === pageKey && onAddSection ? (
              <button
                className="sbe-newsec"
                onClick={e =>
                  onAddSection(
                    { end: true, root: section.key },
                    e.currentTarget
                  )
                }
                type="button"
              >
                <Icon name="plus" size={14} />
                Nova seção
              </button>
            ) : null}
            {drag ? (
              // biome-ignore lint/a11y/noStaticElementInteractions: zona para soltar no fim da seção
              <div
                className={
                  over?.key === `end:${section.key}`
                    ? "sbe-dropend over"
                    : "sbe-dropend"
                }
                onDragOver={e => {
                  e.preventDefault();
                  if (over?.key !== `end:${section.key}`)
                    setOver({ key: `end:${section.key}`, place: "after" });
                }}
                onDrop={e => {
                  e.preventDefault();
                  drop({ end: true, root: section.key });
                }}
              />
            ) : null}
          </div>
        ))}
      </div>

      <div className="sbe-pad" style={{ paddingTop: 0 }}>
        <button
          aria-expanded={adding}
          className="sbe-addlink"
          onClick={() => setAdding(a => !a)}
          type="button"
        >
          <Icon name="plus" size={14} />
          Adicionar bloco
        </button>
        {adding
          ? (Object.keys(GROUP_LABEL) as BlockGroup[]).map(group => (
              <div key={group} style={{ display: "grid", gap: 6 }}>
                <h4 className="sbe-h">{GROUP_LABEL[group]}</h4>
                <div className="sbe-addgrid">
                  {listBlockDefinitions()
                    .filter(
                      d =>
                        d.group === group &&
                        d.type !== AI_SECTION &&
                        (legacyAds || !isAdPlaceBlock(d.type))
                    )
                    .map(d => (
                      <button
                        draggable
                        key={d.type}
                        onClick={() => {
                          onAdd(d.type);
                          setAdding(false);
                        }}
                        onDragEnd={endDrag}
                        onDragStart={e => {
                          e.dataTransfer.effectAllowed = "copy";
                          e.dataTransfer.setData("text/plain", d.type);
                          setDrag({ type: d.type });
                        }}
                        type="button"
                      >
                        <Icon name="plus" size={13} />
                        {d.label}
                      </button>
                    ))}
                </div>
              </div>
            ))
          : null}
      </div>
    </div>
  );
}
