import {
  LANDING_TEMPLATE_ID,
  listTemplates,
  listWordpressTemplates,
} from "@repo/site-builder";

/** Nome amigável do template (ou o próprio id, se sumiu do registry). Inclui as cópias do WordPress. */
export function templateName(templateId: string): string {
  if (templateId === LANDING_TEMPLATE_ID) return "Criado com Atlas IA";
  return (
    [...listTemplates(), ...listWordpressTemplates()].find(
      item => item.id === templateId
    )?.name ?? templateId
  );
}
