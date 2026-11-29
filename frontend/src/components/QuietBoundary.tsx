"use client";

import { Component, type ReactNode } from "react";
import { reportClientError } from "@/lib/client-error";

interface Props {
  children: ReactNode;
  /** O que aparece no lugar da parte que quebrou (padrão: nada). */
  fallback?: ReactNode;
  /** Nome da parte, para o log. */
  name: string;
}

/**
 * Isola uma parte da página que não é essencial (animação, widget, seção): se ela quebrar no navegador do
 * cliente, some sozinha e o erro vai para o log — em vez de derrubar a página inteira na tela "Algo deu errado".
 */
export class QuietBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error(`[${this.props.name}]`, error);
    reportClientError(error, this.props.name);
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
