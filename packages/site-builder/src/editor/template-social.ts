import { findNetwork, SOCIAL_NETWORKS } from "../blocks/social-networks.js";
import type { FieldDef } from "../blocks/types.js";

/**
 * Ícones de redes sociais que vêm no template (rodapés, barras do topo, laterais…). O bloco guarda as redes numa
 * lista `{ label, url }` ou num texto, uma por linha (`nome | link | …`), e o ícone sai do nome (ou do endereço) pela
 * `SocialIcon`. Aqui se acha a rede do ícone clicado e se troca, duplica ou exclui só ela — o mesmo menu "Rede" do
 * elemento "Redes sociais", mas direto no template.
 */

const norm = (v: string | undefined) =>
  (v ?? "").replace(/\s+/g, " ").trim().toLowerCase();

interface SocialItem {
  label: string;
  url?: string;
}

/** Rede do ícone clicado e o valor novo do campo para cada ação (o campo inteiro, pronto para gravar). */
export interface TemplateSocial {
  /** Cópia logo depois dela. */
  duplicate: () => unknown;
  index: number;
  key: string;
  network: string;
  remove: () => unknown;
  /** Troca a rede (o nome; o link de exemplo acompanha). */
  setNetwork: (id: string) => unknown;
  /** Link de agora (para avisar quando ele é o perfil na rede antiga). */
  url: string;
}

const isItem = (v: unknown): v is SocialItem =>
  Boolean(v) &&
  typeof v === "object" &&
  typeof (v as SocialItem).label === "string";

/** Linhas com conteúdo do texto (as vazias não viram ícone). */
const textLines = (text: string) =>
  text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);

/**
 * A rede do ícone clicado: o link é o `position`-ésimo de `count` irmãos, a lista (ou o texto, uma por linha) tem
 * esse tamanho, a rede naquela posição é conhecida e, se o link tem nome (`aria-label`/`title`), é o dela.
 */
export function socialItemAt(input: {
  count: number;
  fields: FieldDef[];
  /** `aria-label` ou `title` do link, quando tem. */
  name?: string;
  position: number;
  stored: (key: string) => unknown;
}): TemplateSocial | undefined {
  const { count, fields, name, position: index, stored } = input;
  if (!(count > 0 && index >= 0 && index < count)) return undefined;
  const named = (label: string) => !name || norm(name) === norm(label);
  for (const f of fields) {
    const value = stored(f.key);
    if (
      f.kind === "list" &&
      f.itemFields?.some(i => i.key === "label") &&
      Array.isArray(value) &&
      value.length === count
    ) {
      const item = value[index];
      if (!(isItem(item) && named(item.label))) continue;
      const net = findNetwork(item.label, item.url);
      if (!net) continue;
      return {
        duplicate: () => [
          ...value.slice(0, index + 1),
          { ...item },
          ...value.slice(index + 1),
        ],
        index,
        key: f.key,
        network: net.id,
        remove: () => value.filter((_, i) => i !== index),
        setNetwork: id =>
          value.map((it, i) =>
            i === index ? withNetwork(item, net.id, id) : it
          ),
        url: item.url ?? "",
      };
    }
    if (
      (f.kind === "textarea" || f.kind === "text") &&
      typeof value === "string"
    ) {
      const lines = textLines(value);
      if (lines.length !== count || !lines.every(l => l.includes("|")))
        continue;
      const parts = (lines[index] ?? "").split("|").map(s => s.trim());
      const [label = "", url = ""] = parts;
      if (!named(label)) continue;
      const net = findNetwork(label, url);
      if (!net) continue;
      const join = (list: string[]) => list.join("\n");
      return {
        duplicate: () =>
          join([
            ...lines.slice(0, index + 1),
            lines[index] ?? "",
            ...lines.slice(index + 1),
          ]),
        index,
        key: f.key,
        network: net.id,
        remove: () => join(lines.filter((_, i) => i !== index)),
        setNetwork: id => {
          const next = withNetwork({ label, url }, net.id, id);
          const line = [next.label, next.url ?? "", ...parts.slice(2)].join(
            " | "
          );
          return join(lines.map((l, i) => (i === index ? line : l)));
        },
        url,
      };
    }
  }
  return undefined;
}

/**
 * Link depois de trocar a rede: se ainda é o de exemplo da rede antiga (ou está vazio), vira o da nova; link próprio
 * (o perfil de verdade) ou "#" fica como está.
 */
export function swapNetworkUrl(
  url: string,
  fromId: string,
  toId: string
): string {
  const old = SOCIAL_NETWORKS.find(n => n.id === fromId);
  const next = SOCIAL_NETWORKS.find(n => n.id === toId);
  const clean = url.trim().replace(/\/+$/, "");
  const placeholder =
    !clean || Boolean(old?.hosts.some(h => clean === `https://${h}`));
  return placeholder && next?.hosts[0] ? `https://${next.hosts[0]}/` : url;
}

/** O item com a rede trocada: o nome vira o da rede (é dele que sai o ícone) e o link de exemplo acompanha. */
export function withNetwork<T extends SocialItem>(
  item: T,
  fromId: string,
  toId: string
): T {
  const net = SOCIAL_NETWORKS.find(n => n.id === toId);
  if (!net) return item;
  return {
    ...item,
    label: net.label,
    ...(item.url === undefined
      ? {}
      : { url: swapNetworkUrl(item.url, fromId, toId) }),
  };
}
