"use client";

import { type ReactNode } from "react";
import { FileText, Plus, Tags } from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";

// Relação de Máquinas e Equipamentos (0.3.421, banco v428): gated pelo módulo "relacao_maquinas".
// Sem ligação com o inventário de equipamentos da JCN nem com a Apreciação de Máquinas.
const sections: NavSection[] = [
  {
    label: "Relação de Máquinas",
    items: [
      { href: "/relacao-maquinas", label: "Relações salvas", icon: Tags },
      { href: "/relacao-maquinas/novo", label: "Nova relação", icon: Plus },
      // 0.3.426 (v433): capítulos do PDF (introdução, base legal, considerações) antes/depois da tabela.
      { href: "/relacao-maquinas/texto-padrao", label: "Texto Padrão", icon: FileText },
    ],
  },
];

export default function RelacaoMaquinasLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("relacao_maquinas");

  return (
    <div className="casca min-h-screen">
      <SidebarShell title="Relação de Máquinas" subtitle="JCN Consultoria" logoHref="/relacao-maquinas" sections={sections} />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6" style={{ viewTransitionName: "content" }}>{children}</main>
      </div>
    </div>
  );
}
