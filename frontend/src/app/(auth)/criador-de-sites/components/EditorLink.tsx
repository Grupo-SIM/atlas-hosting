"use client";

import { Loader2 } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";

type LinkProps = Omit<ComponentProps<typeof Link>, "children" | "href">;

/**
 * Link que abre o editor ("Editar site", miniatura do cartão, "Editar template"…). Enquanto a página do editor não
 * chega, o ícone vira um spinner (sem `icon` e sem texto, como a miniatura, o spinner aparece no meio do link): antes o
 * clique não dava sinal nenhum e parecia que o botão não tinha funcionado.
 *
 * Sem prefetch ao aparecer na tela (uma lista de sites gerava um pedido por cartão); o prefetch acontece quando o mouse
 * passa, o dedo toca ou o teclado foca o link, e traz a tela "Carregando o site…" — o clique troca de tela na hora.
 */
export function EditorLink({
  children,
  href,
  icon,
  prefetch = false,
  spinnerClassName = "size-[1.1em]",
  ...props
}: LinkProps & {
  children?: ReactNode;
  href: string;
  icon?: ReactNode;
  /** Tamanho do spinner no lugar do ícone (o mesmo do ícone). */
  spinnerClassName?: string;
}) {
  const router = useRouter();
  const warm = () => {
    if (prefetch === false) router.prefetch(href);
  };
  return (
    <Link
      {...props}
      href={href}
      onFocus={warm}
      onPointerEnter={warm}
      onTouchStart={warm}
      prefetch={prefetch}
    >
      <Pending icon={icon} spinnerClassName={spinnerClassName}>
        {children}
      </Pending>
    </Link>
  );
}

/** Precisa estar dentro do `<Link>`: `useLinkStatus` lê a navegação do link pai. */
function Pending({
  children,
  icon,
  spinnerClassName,
}: {
  children?: ReactNode;
  icon?: ReactNode;
  spinnerClassName: string;
}) {
  const { pending } = useLinkStatus();
  const spinner = (
    <Loader2
      aria-label="Abrindo"
      className={`${spinnerClassName} shrink-0 animate-spin`}
    />
  );
  if (!(icon || children))
    return pending ? (
      <span className="flex size-full items-center justify-center bg-black/20 text-white">
        <Loader2 aria-label="Abrindo" className="size-6 animate-spin" />
      </span>
    ) : null;
  return (
    <>
      {pending ? spinner : icon}
      {children}
    </>
  );
}
