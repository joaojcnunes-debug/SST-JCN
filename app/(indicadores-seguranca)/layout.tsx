"use client";

import { type ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";

// Tela de gestão (Prompt 3), gated pelo módulo "indicadores_seguranca" (v397). Só leitura.
const sections: NavSection[] = [
  {
    label: "Indicadores",
    items: [{ href: "/indicadores-seguranca", label: "Segurança do Trabalho", icon: BarChart3 }],
  },
];

export default function IndicadoresSegurancaLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("indicadores_seguranca");

  return (
    <div className="casca min-h-screen">
      <SidebarShell title="Indicadores" subtitle="JCN Consultoria" logoHref="/indicadores-seguranca" sections={sections} />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6" style={{ viewTransitionName: "content" }}>{children}</main>
      </div>
    </div>
  );
}
