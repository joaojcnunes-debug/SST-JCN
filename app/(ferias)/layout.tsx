"use client";

import { type ReactNode } from "react";
import { CalendarCheck, CalendarDays, Clock, FileSpreadsheet, LayoutGrid, Loader2, Settings, Users } from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";
import { useSouRh } from "@/lib/hooks/useFerias";
import { useUserStore } from "@/lib/store";

// Férias e Escala (0.3.397, banco v410), gated pelo módulo "ferias_rh". Etapa 1: setores, responsáveis e colaboradores; Etapa 2 (0.3.398, v411): férias, prazos e importação; Etapa 3 (0.3.399, v412): escala 5x2 e gestor.
export default function FeriasLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("ferias_rh");
  const souRh = useSouRh();
  const carregado = !!useUserStore((s) => s.user);

  const sections: NavSection[] = [
    {
      label: "Férias e Escala",
      items: [
        { href: "/ferias", label: "Visão geral", icon: LayoutGrid },
        { href: "/ferias/ferias", label: "Férias", icon: CalendarCheck },
        { href: "/ferias/calendario", label: "Calendário", icon: CalendarDays },
        { href: "/ferias/escala", label: "Escala", icon: Clock },
        { href: "/ferias/colaboradores", label: "Colaboradores", icon: Users },
        ...(souRh
          ? [
              { href: "/ferias/importar", label: "Importar planilha", icon: FileSpreadsheet },
              { href: "/ferias/configuracao", label: "Configuração", icon: Settings },
            ]
          : []),
      ],
    },
  ];

  return (
    <div className="casca min-h-screen">
      <SidebarShell title="Férias e Escala" subtitle="RH · por unidade e setor" logoHref="/ferias" sections={sections} />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6" style={{ viewTransitionName: "content" }}>
          {/* Sem o usuário carregado, as telas achariam que a pessoa não é RH. */}
          {carregado ? children : <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500"><Loader2 className="size-4 animate-spin" /> Carregando…</div>}
        </main>
      </div>
    </div>
  );
}
