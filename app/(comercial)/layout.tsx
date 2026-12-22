"use client";

// Módulo Comercial (2026-10-05): oportunidades de venda que as AEPs entregues
// indicaram (AET, DRPS/Questionário). 0.3.425 (v432): confidencial — entra só quem tem "Acessar" nas
// Permissões do comercial (o módulo "comercial" da conta e o perfil Admin não bastam); `comercial_dados` confere o mesmo.
// 0.3.341 (pedido do João): o Comercial virou 2 cards em Módulos › Comercial — Oportunidades (com a Matriz AIHA) e
// Orçamentos (com o Catálogo de preços) —, cada um com o seu menu.

import { type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { BarChart3, Calculator, FileText, FlaskConical, Gauge, Package, Grid3x3, Handshake, Home, LayoutTemplate, ListChecks, Sparkles, Stethoscope, Table2, Tags, LifeBuoy, ShieldCheck } from "lucide-react";
import SidebarShell, { type NavSection } from "@/components/layout/SidebarShell";
import ModuleTopbar from "@/components/layout/ModuleTopbar";
import { useAuth } from "@/lib/hooks/useAuth";
import { useRequireComercial } from "@/lib/hooks/useRequireComercial";
import { usePermissoesComercial, type PermissoesComercial } from "@/lib/hooks/usePrecificacao";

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
      // 0.3.411 (v420): os planos do orçamento (o Plano Essencial e os que a equipe criar).
      { href: "/comercial-orcamentos/planos", label: "Planos", icon: ListChecks },
      // 0.3.342 (pedido do João): modelos prontos para reaproveitar, como o catálogo de preços.
      { href: "/comercial-orcamentos/modelos", label: "Catálogo de modelos", icon: LayoutTemplate },
      // 0.3.372 (precificação, Fase 4): o Plano Essencial por faixa de vidas, com a base de custos vigente.
      { href: "/comercial-orcamentos/porte", label: "Tabela por porte", icon: Table2 },
    ],
  },
  NAVEGACAO,
];
// 0.3.419: a Ajuda do Orçamentos (para toda a equipe) fica no fim da seção, depois das telas do gestor.
const AJUDA = { href: "/comercial-orcamentos/ajuda", label: "Ajuda", icon: LifeBuoy };

// 0.3.369 (precificação, Fase 1): a Base de custos só aparece para o gestor de preços (a RLS também só deixa ele ler).
const BASE_CUSTOS = { href: "/comercial-orcamentos/custos", label: "Base de custos", icon: Calculator };
// 0.3.372 (Fase 4): o painel do comercial (conversão, desconto e margem) também é só do gestor.
const PAINEL = { href: "/comercial-orcamentos/painel", label: "Painel do comercial", icon: BarChart3 };
// 0.3.375 (Fase 5, etapa 3): o cadastro do assistente IA (base de conhecimento e regras de serviço) também é só do gestor.
const ASSISTENTE_IA = { href: "/comercial-orcamentos/assistente-ia", label: "Assistente IA", icon: Sparkles };
// 0.3.412 (v421): clínicas credenciadas, atendimento próprio e o custo de cada exame (só o gestor grava e vê os custos).
const CLINICAS = { href: "/comercial-orcamentos/clinicas", label: "Clínicas e exames", icon: Stethoscope };
// 0.3.414 (v423): os equipamentos de medição e o custo de 1 dia de uso (só o gestor).
const EQUIPAMENTOS = { href: "/comercial-orcamentos/equipamentos", label: "Equipamentos", icon: Gauge };
// 0.3.416 (v424): os laboratórios e as análises (custo por amostra; só o gestor).
const LABORATORIOS = { href: "/comercial-orcamentos/laboratorios", label: "Laboratórios", icon: FlaskConical };
// 0.3.417 (v425): os produtos de revenda (custo de compra; só o gestor).
const PRODUTOS = { href: "/comercial-orcamentos/produtos", label: "Produtos", icon: Package };
// 0.3.420 (v427, pedido do usuário): permissões por pessoa no lugar do "gestor de preços" único.
const PERMISSOES = { href: "/comercial-orcamentos/permissoes", label: "Permissões", icon: ShieldCheck };

/** O menu do Orçamentos de cada pessoa: as telas de custo abrem com "Ver custo" (só leitura sem a permissão de editar). */
function menuOrcamentos(p: PermissoesComercial | undefined): NavSection[] {
  const extra = [
    ...(p?.ver_custos ? [BASE_CUSTOS, CLINICAS, EQUIPAMENTOS, LABORATORIOS, PRODUTOS] : []),
    ...(p?.painel ? [PAINEL] : []),
    ...(p?.assistente_ia ? [ASSISTENTE_IA] : []),
    ...(p?.permissoes ? [PERMISSOES] : []),
  ];
  return [{ ...ORCAMENTOS[0], items: [...ORCAMENTOS[0].items, ...extra, AJUDA] }, NAVEGACAO];
}

export default function ComercialLayout({ children }: { children: ReactNode }) {
  useAuth();
  // 0.3.425 (v432): confidencial — só quem o dono liberou ("Acessar"), mesmo Admin.
  const liberado = useRequireComercial();
  const orcamentos = (usePathname() ?? "").startsWith("/comercial-orcamentos");
  const { data: permissoes } = usePermissoesComercial();

  return (
    <div className="casca min-h-screen">
      <SidebarShell
        title={orcamentos ? "Orçamentos" : "Comercial"}
        subtitle={orcamentos ? "Comercial" : "Oportunidades"}
        logoHref={orcamentos ? "/comercial-orcamentos" : "/comercial"}
        sections={orcamentos ? menuOrcamentos(permissoes) : OPORTUNIDADES}
        backHref="/modulos?c=comercial"
      />
      <div className="casca-folha md:pl-[220px] print:pl-0">
        <ModuleTopbar />
        <main className="px-4 py-6 md:px-6 print:p-0" style={{ viewTransitionName: "content" }}>
          {liberado ? children : <p className="text-sm text-gray-500">Conferindo o acesso ao Comercial…</p>}
        </main>
      </div>
    </div>
  );
}
