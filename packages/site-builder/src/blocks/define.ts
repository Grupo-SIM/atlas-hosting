import { z } from "zod";
import {
  addAutoVideoFields,
  autoVideoShape,
  withAutoVideos,
} from "./auto-videos.js";
import type { BlockDefinition, BlockSpec } from "./types.js";

/**
 * Liga schema → render. As props salvas são validadas na hora de renderizar;
 * dados inválidos/antigos caem nos defaults do schema em vez de quebrar a página.
 * Com `autoVideo`, o bloco ganha o vídeo automático do canal (ver `auto-videos.ts`).
 */
export function defineBlock<S extends z.ZodTypeAny>(
  base: S,
  spec: BlockSpec<S>
): BlockDefinition {
  const auto = spec.autoVideo;
  if (auto && !(base instanceof z.ZodObject))
    throw new Error(`${spec.type}: vídeo automático pede um z.object`);
  const schema: z.ZodTypeAny =
    auto && base instanceof z.ZodObject
      ? base.extend(autoVideoShape(auto))
      : base;
  const defaults = schema.parse({}) as Record<string, unknown>;
  return {
    anchor: spec.anchor,
    autoVideo: auto,
    defaults,
    derive: spec.derive,
    fields: auto ? addAutoVideoFields(spec.fields, auto) : spec.fields,
    floating: spec.floating,
    group: spec.group,
    itemPosts: spec.itemPosts,
    label: spec.label,
    page: spec.page,
    part: spec.part,
    render: (props, ctx, children) => {
      const parsed = schema.safeParse(props);
      let data = (parsed.success ? parsed.data : defaults) as Record<
        string,
        unknown
      >;
      const fed = auto ? withAutoVideos(auto, data) : data;
      if (fed !== data) {
        // O vídeo do canal no lugar do manual; passa pelo schema de novo para os itens da lista ganharem os padrões.
        const again = schema.safeParse(fed);
        if (again.success) data = again.data as Record<string, unknown>;
      }
      return spec.render(data as z.infer<S>, ctx, children);
    },
    schema,
    type: spec.type,
  };
}
