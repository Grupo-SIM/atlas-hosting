import { z } from "zod";
import type { Site } from "./index.js";
import { blockSchema, POST_CAPTION_MAX, POST_SUBTITLE_MAX } from "./index.js";
import { STYLE_VALUE_MAX } from "./style.js";

const status = z.enum(["draft", "published"]);
const slug = z
  .string()
  .regex(/^([a-z0-9-]+(\/[a-z0-9-]+)*)?$/, "Slug inválido");

/** Valida o site inteiro antes de gravar — o editor roda no navegador, então o servidor não confia nele. */
export const siteSchema: z.ZodType<Site> = z.object({
  categories: z.array(
    z.object({ id: z.string(), name: z.string().min(1), slug: slug.min(1) })
  ),
  categoryLayout: z.array(blockSchema),
  footer: z.array(blockSchema),
  header: z.array(blockSchema),
  menu: z.array(
    z.object({
      children: z
        .array(z.object({ href: z.string(), label: z.string() }))
        .optional(),
      dynamic: z.enum(["categories"]).optional(),
      href: z.string(),
      label: z.string(),
    })
  ),
  name: z.string().min(1).max(120),
  pages: z.array(
    z.object({
      bare: z.boolean().optional(),
      blocks: z.array(blockSchema),
      colors: z
        .object({
          bg: z.string().max(STYLE_VALUE_MAX).optional(),
          text: z.string().max(STYLE_VALUE_MAX).optional(),
        })
        .optional(),
      id: z.string(),
      prose: z.boolean().optional(),
      slug,
      status,
      title: z.string().min(1),
      wide: z.boolean().optional(),
    })
  ),
  postLayout: z.array(blockSchema),
  posts: z.array(
    z.object({
      ads: z
        .object({
          count: z.number().int().min(0).max(10),
          every: z.number().int().min(1).max(20),
          side: z.boolean(),
        })
        .optional(),
      blocks: z.array(blockSchema),
      categoryId: z.string().nullable(),
      coverCaption: z.string().max(POST_CAPTION_MAX).optional(),
      coverImage: z.string().nullable(),
      excerpt: z.string(),
      gallery: z.array(z.string().max(2048)).max(12).optional(),
      id: z.string(),
      layout: z.literal("small").optional(),
      origem: z
        .object({ em: z.string().max(40), pdc: z.string().max(120) })
        .optional(),
      publishedAt: z.string().nullable(),
      slug: slug.min(1),
      status,
      subtitle: z.string().max(POST_SUBTITLE_MAX).optional(),
      textAlign: z.enum(["center", "left", "right"]).optional(),
      title: z.string().min(1),
    })
  ),
  theme: z.record(z.string()),
});
