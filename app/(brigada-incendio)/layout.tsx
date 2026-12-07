"use client";

import { type ReactNode } from "react";
import { Flame, Plus } from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";

// Brigada de Incêndio (0.3.385, banco v402): cálculo pela NT 2-11 do CBMERJ, gated pelo módulo "brigada_incendio".
// 0.3.386 (v403): cálculos salvos por empresa, revisões e PDF.
const sections: NavSection[] = [
  {
    label: "Brigada de Incêndio",
    items: [
      { href: "/brigada-incendio", label: "Cálculos salvos", icon: Flame },
      { href: "/brigada-incendio/novo", label: "Novo cálculo", icon: Plus },
    ],
  },
];

export default function BrigadaIncendioLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("brigada_incendio");

  return (
    <div className="casca min-h-screen">
      <SidebarShell title="Brigada de Incêndio" subtitle="JCN Consultoria" logoHref="/brigada-incendio" sections={sections} />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6" style={{ viewTransitionName: "content" }}>{children}</main>
      </div>
    </div>
  );
}
