"use client";

import { type ReactNode, useMemo } from "react";
import {
  BookOpen,
  Brain,
  ClipboardCheck,
  ClipboardPen,
  Grid3x3,
  HelpCircle,
  LayoutDashboard,
  List,
  Plus,
  Printer,
  Settings2,
  Sliders,
  Users,
} from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";
import { useUserStore } from "@/lib/store";
import { usePathname } from "next/navigation";
import { ehSupervisor } from "@/lib/hooks/useUsuario";
import TravaRota from "@/components/layout/TravaRota";
import { ROTAS_CONFIG_AET } from "@/lib/acesso/rotas-protegidas";

export default function AetLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("aet");

  const user = useUserStore((s) => s.user);
  const isAdmin = ehSupervisor(user); // v229: configuração do módulo é de quem supervisiona
  const pathname = usePathname();

  // 0.3.347: o editor é /aet/<id> (sem barra no fim); o laudo continua em /aet/<id>/laudo.
  const match = pathname.match(/^\/aet\/([^/]+)/);
  const idRelatorio = match?.[1];
  const isConfigPage = ["dashboard", "novo", "formulario-branco", "texto-padrao", "owas-config", "perfis-owas", "13fatores-config", "ajuda", "matriz-risco"].includes(idRelatorio ?? "");

  const sections = useMemo<NavSection[]>(() => {
    const base: NavSection[] = [
      {
        label: "AET",
        items: [
          { href: "/aet/dashboard", label: "Dashboard", icon: LayoutDashboard, variant: "dashboard" },
          { href: "/aet", label: "Laudos", icon: List },
          { href: "/aet/novo", label: "Novo Laudo", icon: Plus, variant: "action" },
          { href: "/aet/formulario-branco", label: "Formulário em Branco", icon: ClipboardPen },
          { href: "/aet/matriz-risco", label: "Matriz de Risco", icon: Grid3x3 },
          { href: "/aet/ajuda", label: "Ajuda", icon: HelpCircle },
        ],
      },
      ...(isAdmin
        ? [
            {
              label: "Configuração",
              items: [
                { href: "/aet/texto-padrao",      label: "Texto Padrão",       icon: BookOpen,  variant: "config" as const },
                { href: "/aet/owas-config",       label: "Config. OWAS",       icon: Sliders,   variant: "config" as const },
                { href: "/aet/perfis-owas",       label: "Perfis OWAS",        icon: Users,     variant: "config" as const },
                { href: "/aet/13fatores-config",  label: "Config. 13 Fatores", icon: Brain,     variant: "config" as const },
              ],
            },
          ]
        : []),
    ];

    if (idRelatorio && !isConfigPage) {
      base.push({
        label: "Laudo Atual",
        items: [
          // 0.3.347 (pedido do usuário): Dados, Setores / Riscos, Análise, Psicossocial e Plano de ação são abas de uma
          // página só (/aet/<id>), como na inspeção.
          { href: `/aet/${idRelatorio}`,              label: "Editar laudo",      icon: ClipboardCheck },
          { href: `/aet/${idRelatorio}/laudo`,        label: "Laudo / Imprimir",  icon: Printer, variant: "report" as const },
        ],
      });
    }

    return base;
  }, [idRelatorio, isConfigPage, isAdmin]);

  return (
    <div className="casca min-h-screen">
      <SidebarShell
        title="AET"
        subtitle="JCN Consultoria"
        logoHref="/aet"
        sections={sections}
      />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6 print:p-0" style={{ viewTransitionName: "content" }}>
          <TravaRota rotas={ROTAS_CONFIG_AET} permitido={isAdmin} destino="/aet">{children}</TravaRota>
        </main>
      </div>
    </div>
  );
}
