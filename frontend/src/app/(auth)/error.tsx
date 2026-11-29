"use client";

import { RouteError } from "@/components/RouteError";

export default function PanelError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteError {...props} where="painel" />;
}
