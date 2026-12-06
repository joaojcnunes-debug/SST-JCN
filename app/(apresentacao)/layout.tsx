"use client";

import { type ReactNode } from "react";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";

/**
 * Apresentação de Indicadores (0.3.379): página ISOLADA, só de apresentação. Sem menu lateral nem barra superior do
 * sistema, e sem nenhum link para outra rota (regra 1 da especificação). Abre em nova aba a partir dos Indicadores.
 * Acesso: módulo "indicadores_seguranca" (v397) — Admins já têm; o Admin libera para gerentes e diretores.
 */
export default function ApresentacaoLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("indicadores_seguranca");
  return <div className="min-h-screen bg-[var(--color-app-bg)]">{children}</div>;
}
