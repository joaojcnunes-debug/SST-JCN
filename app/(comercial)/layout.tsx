"use client";

// Módulo Comercial (2026-10-05): oportunidades de venda que as AEPs entregues
// indicaram (AET, DRPS/Questionário). Precisa do módulo "comercial" na conta;
// os dados vêm da RPC `comercial_dados`, que confere a mesma permissão.
// 0.3.341 (pedido do João): o Comercial virou 2 cards em Módulos › Comercial — Oportunidades (com a Matriz AIHA) e
// Orçamentos (com o Catálogo de preços) —, cada um com o seu menu.

import { type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FileText, Grid3x3, Handshake, Home, LayoutTemplate, Tags } from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";

const NAVEGACAO: NavSection = { label: "Navegação", items: [{ href: "/inicio", label: "Início", icon: Home }] };

const OPORTUNIDADES: NavSection[] = [
  {
    label: "Oportunidades",
    items: [
      { href: "/comercial", label: "Oportunidades", icon: Handshake },
      { href: "/comercial-matriz-aiha", label: "Matriz AIHA", icon: Grid3x3 },
    ],
  },
  NAVEGACAO,
];

// 0.3.339: orçamentos no padrão de cada marca; 0.3.341: o catálogo de preços virou tela do menu.
const ORCAMENTOS: NavSection[] = [
  {
    label: "Orçamentos",
    items: [
      { href: "/comercial-orcamentos", label: "Orçamentos", icon: FileText },
      { href: "/comercial-orcamentos/catalogo", label: "Catálogo de preços", icon: Tags },
      // 0.3.342 (pedido do João): modelos prontos para reaproveitar, como o catálogo de preços.
      { href: "/comercial-orcamentos/modelos", label: "Catálogo de modelos", icon: LayoutTemplate },
    ],
  },
  NAVEGACAO,
];

export default function ComercialLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("comercial");
  const orcamentos = (usePathname() ?? "").startsWith("/comercial-orcamentos");

  return (
    <div className="casca min-h-screen">
      <SidebarShell
        title={orcamentos ? "Orçamentos" : "Comercial"}
        subtitle={orcamentos ? "Comercial" : "Oportunidades"}
        logoHref={orcamentos ? "/comercial-orcamentos" : "/comercial"}
        sections={orcamentos ? ORCAMENTOS : OPORTUNIDADES}
        backHref="/modulos?c=comercial"
      />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6 print:p-0" style={{ viewTransitionName: "content" }}>
          {children}
        </main>
      </div>
    </div>
  );
}
