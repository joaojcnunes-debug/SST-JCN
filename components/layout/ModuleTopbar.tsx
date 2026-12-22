"use client";

import { usePermissoesComercial } from "@/lib/hooks/usePrecificacao";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, ChevronsLeft, ChevronsRight, Home, Smartphone } from "lucide-react";
import { useSidebarMini, useUserStore } from "@/lib/store";
import { useOperacoesOffline } from "@/lib/hooks/useOperacoesOffline";
import UnidadeAtivaChip from "@/components/layout/UnidadeAtivaChip";
import ThemeToggle from "@/components/layout/ThemeToggle";
import MenuDaFoto from "@/components/layout/MenuDaFoto";
import NotificacoesSino, { linkNotificacao } from "@/components/gestao/NotificacoesSino";
import { useMeuPapelGestao } from "@/lib/hooks/useGestaoAcesso";

// ─── Breadcrumb mapping ───────────────────────────────────────────────────────

const ROUTE_LABELS: Record<string, string> = {
  dashboard:             "Dashboard",
  empresas:              "Empresas",
  grupos:                "Grupos",
  inspecoes:             "Inspeções",
  relatorios:            "Relatórios",
  nova:                  "Nova",
  relatorio:             "Relatório",
  "texto-padrao":        "Texto Padrão",
  acoes:                 "Plano de Ação",
  usuarios:              "Usuários",
  config:                "Configurações",
  "pdfs-gerados":        "PDFs Gerados",
  "inspecoes-ficha":     "Ficha em Branco",
  ficha:                 "Ficha em Branco",
  unidades:              "Unidades",
  documentos:            "Documentos SST",
  projecoes:             "Projeções",
  registros:             "Registros",
  // Sem isto o caminho mostraria "pendencias" cru, em minúsculas — o segmento
  // tem 10 caracteres e passa direto pelo corte que esconde ids.
  pendencias:            "No aparelho",
  escala:                "Escala",
  configuracao:          "Configuração",
  padrao:                "Padrão Semanal",
  conferencia:           "Conferência",
  calendario:            "Calendário",
  comercial:             "Oportunidades",
  "comercial-orcamentos": "Orçamentos",
  catalogo:              "Catálogo de preços",
  modelos:               "Catálogo de modelos",
  planos:                "Planos",
  clinicas:              "Clínicas e exames",
  porte:                 "Tabela por porte",
  painel:                "Painel",
  "assistente-ia":       "Assistente IA",
  // 0.3.419: as outras telas do Orçamentos e a Ajuda (antes saíam com o nome da pasta, em minúsculo).
  equipamentos:          "Equipamentos",
  laboratorios:          "Laboratórios",
  produtos:              "Produtos",
  ajuda:                 "Ajuda",
  permissoes:            "Permissões",
  novo:                  "Novo",
  intervencoes:          "Intervenções",
  vendas:                "Vendas",
  gestao:                "Gestão JCN Consultoria",
  "por-empresa":         "Consolidação por empresa",
  conciliacao:           "Conciliação DRPS/QPS × AEP",
  "conciliacao-grupo":   "Conciliação por grupo",
  minhas:                "Minhas inspeções",
};

function buildCrumbs(pathname: string): { label: string; href: string }[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; href: string }[] = [];
  let path = "";
  for (const seg of segments) {
    path += `/${seg}`;
    const label = ROUTE_LABELS[seg] ?? (seg.length > 12 ? null : seg);
    if (label === null) continue; // IDs de relatório — não exibir no breadcrumb
    crumbs.push({ label, href: path });
  }
  return crumbs;
}

const PERFIL_COLORS: Record<string, string> = {
  Admin:        "bg-sky-500/20 text-sky-100 ring-sky-400/30",
  Tecnico:      "bg-emerald-500/20 text-emerald-100 ring-emerald-400/30",
  Visualizador: "bg-white/10 text-white/70 ring-white/20",
};

/**
 * O que está guardado no aparelho e ainda não subiu.
 *
 * MORA NA BARRA SUPERIOR, e não no menu, porque a barra é a única peça que os
 * dezenove módulos compartilham. Colocar no menu obrigaria a repetir o item em
 * cada um deles — e bastaria esquecer um para o técnico que trabalha ali nunca
 * descobrir que tem registro parado no celular.
 *
 * SÓ APARECE QUANDO HÁ O QUE RESOLVER. É a mesma régua do menu da Frota: um
 * indicador permanente e quase sempre vazio vira ruído; um que surge com número
 * é aviso.
 *
 * De quebra, é aqui que o gatilho de "voltou a rede" passa a viver para o
 * sistema inteiro — antes ele só existia nas telas de inspeção.
 */
function PendenciasChip() {
  const { naoResolvidas } = useOperacoesOffline();
  if (naoResolvidas === 0) return null;

  return (
    <Link
      href="/pendencias"
      title="Registros guardados no aparelho, aguardando envio"
      className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25"
    >
      <Smartphone className="size-3.5" />
      <span className="tabular-nums">{naoResolvidas}</span>
      <span className="hidden sm:inline">no aparelho</span>
    </Link>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

// Sem props: o que a barra mostra e a TRILHA, montada do pathname por
// buildCrumbs(). O antigo prop `title` era passado por 21 lugares e nunca
// chegou a ser desenhado.
/**
 * `recolher=false`: telas com menu próprio (Gestão), onde o botão de recolher a SidebarShell não faz nada.
 * `avisos`/`onAvisos` (Gestão): bolinha vermelha com o número de notificações não lidas na foto; clicar na foto
 * abre o menu (MenuDaFoto), e o item Notificações chama `onAvisos`.
 */
export default function ModuleTopbar({ recolher = true, avisos = 0, onAvisos }: { recolher?: boolean; avisos?: number; onAvisos?: () => void } = {}) {
  const user = useUserStore((s) => s.user);
  const router = useRouter();
  // Fora da Gestão (sem onAvisos): quem usa a Gestão vê o contador na sigla e abre a lista ali mesmo.
  const { data: papelGestao } = useMeuPapelGestao();
  // 0.3.338: quem tem o Comercial também vê o sino (os avisos de oportunidade nova, v374), mesmo sem papel na Gestão.
  // 0.3.425 (v432): o aviso vai para quem o dono liberou no Comercial ("Acessar"), não mais para o módulo.
  const { data: permComercial } = usePermissoesComercial();
  const temComercial = !!permComercial?.acessar;
  // 0.3.400: quem tem Férias e Escala também recebe os avisos de férias no sino.
  const temFerias = !!user?.modulos_permitidos?.includes("ferias_rh");
  const notifGlobal = !onAvisos && (!!papelGestao || temComercial || temFerias) && user?.perfil !== "Cliente";
  const toggleSidebar = useSidebarMini((s) => s.toggle);
  const pathname = usePathname();
  const crumbs = buildCrumbs(pathname);
  const perfilColor = PERFIL_COLORS[user?.perfil ?? ""] ?? PERFIL_COLORS.Visualizador;

  return (
    <header
      className="sticky top-0 z-20 flex h-[54px] items-center justify-between border-b border-black/[0.12] px-4 md:px-6 text-white shadow-md print:hidden"
      style={{ background: "linear-gradient(90deg, #0369a1 0%, #0284c7 100%)", viewTransitionName: "topbar" }}
    >
      {/* ── Esquerda: minimizador + breadcrumb ────────── */}
      <div className="ml-12 flex min-w-0 items-center gap-2 md:ml-0">
        {/* Recolhe/expande a sidebar. Só no desktop — no celular o menu é
            gaveta. Qual seta aparece quem decide é o CSS (globals.css), a
            partir do data-sidebar no <html>: assim nada aqui depende de
            estado e servidor e cliente renderizam igual. */}
        {recolher && (
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Recolher ou expandir o menu"
          title="Recolher ou expandir o menu"
          className="hidden size-7 shrink-0 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white md:flex"
        >
          <ChevronsLeft className="sidebar-seta-fechar size-4" />
          <ChevronsRight className="sidebar-seta-abrir size-4" />
        </button>
        )}

        <nav className="flex min-w-0 items-center gap-1" aria-label="breadcrumb">
          <Link
            href="/dashboard"
            className="flex items-center text-white/50 transition hover:text-white/90"
            title="Dashboard"
          >
            <Home className="size-3.5" />
          </Link>

          {crumbs.map((c, idx) => (
            <span key={c.href} className="flex items-center gap-1">
              <ChevronRight className="size-3 text-white/30" />
              {idx === crumbs.length - 1 ? (
                <span className="text-sm font-semibold text-white">{c.label}</span>
              ) : (
                <Link
                  href={c.href}
                  className="text-sm text-white/60 transition hover:text-white/90"
                >
                  {c.label}
                </Link>
              )}
            </span>
          ))}
        </nav>
      </div>

      {/* ── Direita: pendências + unidade ativa + usuário ─────────── */}
      <div className="flex items-center gap-3">
        <PendenciasChip />
        <ThemeToggle />
        <UnidadeAtivaChip variant="topbar" />
        {user && (
          <div className="flex items-center gap-2.5">
            <div className="hidden flex-col items-end sm:flex">
              <span className="text-[13px] font-semibold leading-tight text-white">
                {user.nome}
              </span>
              <span
                className={`mt-0.5 inline-flex items-center rounded-full px-1.5 py-px text-[10px] font-semibold ring-1 ${perfilColor}`}
              >
                {user.perfil}
              </span>
            </div>
            {/* Foto = menu (09/11/2026): Notificações, as duas OS da T.I e Sair. */}
            {notifGlobal ? (
              <NotificacoesSino
                onAbrir={(n) => router.push(linkNotificacao(n))}
                gatilho={({ naoLidas, alternar }) => <MenuDaFoto avisos={naoLidas} onNotificacoes={alternar} />}
              />
            ) : (
              <MenuDaFoto avisos={avisos} onNotificacoes={onAvisos} />
            )}
          </div>
        )}
      </div>
    </header>
  );
}
