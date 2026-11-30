"use client";

import { type ReactNode, useMemo } from "react";
import {
  BookMarked,
  BookOpen,
  Brain,
  ClipboardCheck,
  ClipboardPen,
  HelpCircle,
  Grid3x3,
  LayoutDashboard,
  List,
  Plus,
  Printer,
} from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireModule } from "@/lib/hooks/useRequireModule";
import { useUserStore } from "@/lib/store";
import { usePathname } from "next/navigation";
import { ehSupervisor } from "@/lib/hooks/useUsuario";
import TravaRota from "@/components/layout/TravaRota";
import { ROTAS_CONFIG_AEP } from "@/lib/acesso/rotas-protegidas";

export default function AepLayout({ children }: { children: ReactNode }) {
  useAuth();
  useRequireModule("aep");

  const user = useUserStore((s) => s.user);
  const isAdmin = ehSupervisor(user); // v229: configuração do módulo é de quem supervisiona
  const pathname = usePathname();

  // 0.3.345: o editor é /aep/<id> (sem barra no fim); o laudo continua em /aep/<id>/laudo.
  const match = pathname.match(/^\/aep\/([^/]+)/);
  const idRelatorio = match?.[1];
  const isConfigPage = ["dashboard", "novo", "formulario-branco", "texto-padrao", "ajuda", "matriz-aiha", "biblioteca"].includes(idRelatorio ?? "");

  const sections = useMemo<NavSection[]>(() => {
    const base: NavSection[] = [
      {
        label: "AEP",
        items: [
          { href: "/aep/dashboard",             label: "Dashboard",            icon: LayoutDashboard, variant: "dashboard" },
          { href: "/aep",                       label: "Análises",             icon: List },
          { href: "/aep/novo",                  label: "Nova Análise",         icon: Plus, variant: "action" },
          { href: "/aep/formulario-branco",     label: "Formulário em Branco", icon: ClipboardPen },
          { href: "/sinalizacao-psicossocial",  label: "Sinalização Psicoss.", icon: Brain },
          { href: "/aep/matriz-aiha",           label: "Matriz AIHA",          icon: Grid3x3 },
          { href: "/aep/biblioteca",            label: "Biblioteca psicossocial", icon: BookMarked },
          { href: "/aep/ajuda",                 label: "Ajuda",                icon: HelpCircle },
        ],
      },
      ...(isAdmin
        ? [
            {
              label: "Configuração",
              items: [
                { href: "/aep/texto-padrao", label: "Texto Padrão", icon: BookOpen, variant: "config" as const },
              ],
            },
          ]
        : []),
    ];

    if (idRelatorio && !isConfigPage) {
      base.push({
        label: "Análise Atual",
        items: [
          // 0.3.345 (pedido do usuário): Dados / Conclusão, Setores / Triagem e Checklist de gestão são abas de uma página só.
          { href: `/aep/${idRelatorio}`,         label: "Editar análise",   icon: ClipboardCheck },
          { href: `/aep/${idRelatorio}/laudo`,   label: "Laudo / Imprimir",  icon: Printer, variant: "report" as const },
        ],
      });
    }

    return base;
  }, [idRelatorio, isConfigPage, isAdmin]);

  return (
    <div className="casca min-h-screen">
      <SidebarShell
        title="AEP"
        subtitle="JCN Consultoria"
        logoHref="/aep"
        sections={sections}
      />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6 print:p-0" style={{ viewTransitionName: "content" }}>
          <TravaRota rotas={ROTAS_CONFIG_AEP} permitido={isAdmin} destino="/aep">{children}</TravaRota>
        </main>
      </div>
    </div>
  );
}
