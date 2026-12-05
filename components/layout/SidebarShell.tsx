"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  LogOut,
  Shield,
  Menu,
  X,
  Home,
  Building2,
  Download,
  Loader2,
  Boxes,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { useConfiguracoes } from "@/lib/hooks/useConfiguracoes";
import { useSidebarMini, useUserStore } from "@/lib/store";
import { decidirVoltar } from "@/lib/navegacao/voltar";
import { rotaBloqueada } from "@/lib/acesso/telas-modulo";
import SidebarAlca from "@/components/layout/SidebarAlca";

/**
 * Esta ABA já navegou entre rotas depois de carregar?
 *
 * Vive no escopo do MÓDULO, e não num `useRef`, de propósito: o shell é do
 * layout de cada grupo de rotas e REMONTA a cada troca de módulo — um ref
 * zeraria a conta exatamente quando ela decide o destino do Voltar. Recarregar
 * a página zera (contexto de JS novo), que é o comportamento certo: depois de
 * um F5 o Voltar leva à home do módulo em vez de tentar adivinhar.
 */
let rotaJaVista: string | null = null;
let houveNavegacaoInterna = false;

/** Classe comum dos itens clicáveis do rodapé (mesmo visual discreto de antes). */
const ITEM_RODAPE =
  "sidebar-item group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-[7px] text-sm font-medium text-white/50 transition-all duration-150 hover:bg-white/[0.09] hover:text-white/85";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ElectronAPI = {
  getVersion?: () => Promise<string>;
  getInstallerUrl?: () => Promise<{ success: boolean; url?: string; error?: string }>;
  downloadUpdateFile?: (url: string) => Promise<{ success: boolean; path?: string; error?: string }>;
  runInstallerFile?: (path: string) => Promise<{ success: boolean; error?: string }>;
};

function getElectron(): ElectronAPI | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { electronAPI?: ElectronAPI }).electronAPI;
}

function SidebarUpdateButton() {
  const [state, setState] = useState<"idle" | "checking" | "downloading" | "up-to-date">("idle");

  async function handleClick() {
    const api = getElectron();
    if (!api) return;
    setState("checking");
    try {
      const resp = await fetch(
        "https://api.github.com/repos/joaojefferson-hash/Painel-SST--JCN Consultoria/releases/latest",
        { headers: { Accept: "application/vnd.github.v3+json" } }
      );
      if (!resp.ok) throw new Error("Falha ao consultar GitHub");
      const release = (await resp.json()) as { tag_name: string };
      const remote = release.tag_name.replace(/^v/, "");
      const current = (await api.getVersion?.()) ?? "0.0.0";
      const [rMaj, rMin, rPatch] = remote.split(".").map(Number);
      const [cMaj, cMin, cPatch] = current.split(".").map(Number);
      const newer =
        rMaj > cMaj ||
        (rMaj === cMaj && rMin > cMin) ||
        (rMaj === cMaj && rMin === cMin && rPatch > cPatch);

      if (!newer) {
        setState("up-to-date");
        setTimeout(() => setState("idle"), 3000);
        return;
      }

      setState("downloading");
      const urlResult = await api.getInstallerUrl?.();
      if (!urlResult?.success || !urlResult.url) throw new Error("URL não encontrada");
      const result = await api.downloadUpdateFile?.(urlResult.url);
      if (!result?.success || !result.path) throw new Error("Falha no download");
      await api.runInstallerFile?.(result.path);
      setState("idle");
    } catch (err) {
      setState("idle");
      toast.error(err instanceof Error ? err.message : "Erro ao verificar atualização");
    }
  }

  if (!getElectron()) return null;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={state === "checking" || state === "downloading"}
      data-label="Verificar atualização"
      className={cn(ITEM_RODAPE, "disabled:opacity-50")}
    >
      {state === "checking" || state === "downloading" ? (
        <Loader2 className="size-[15px] shrink-0 text-white/30 animate-spin" />
      ) : (
        <Download className="size-[15px] shrink-0 text-white/30" />
      )}
      <span className="sidebar-label truncate">
        {state === "checking"
          ? "Verificando…"
          : state === "downloading"
          ? "Baixando…"
          : state === "up-to-date"
          ? "Já atualizado"
          : "Verificar atualização"}
      </span>
    </button>
  );
}

/** Variante semântica do item — controla cor do ícone em estado inativo */
export type NavItemVariant =
  | "default"
  | "dashboard"
  | "action"
  | "config"
  | "report"
  | "back";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  variant?: NavItemVariant;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

interface Props {
  title: string;
  subtitle?: string;
  logoHref?: string;
  sections: NavSection[];
  backHref?: string;
}

// Cor do ícone quando item está inativo (texto recebe hover do grupo)
const ICON_COLOR: Record<NavItemVariant, string> = {
  default: "text-white/45 group-hover:text-white/80",
  dashboard: "text-sky-400/75 group-hover:text-sky-300",
  action: "text-emerald-400/75 group-hover:text-emerald-300",
  config: "text-slate-400/75 group-hover:text-slate-300",
  report: "text-amber-400/75 group-hover:text-amber-300",
  back: "text-white/30 group-hover:text-white/55",
};

// Cor do texto quando item está inativo
const TEXT_COLOR: Record<NavItemVariant, string> = {
  default: "text-white/72",
  dashboard: "text-white/82",
  action: "text-white/82",
  config: "text-white/62",
  report: "text-white/78",
  back: "text-white/48",
};

function NavItemView({
  href,
  label,
  icon: Icon,
  variant = "default",
  pathname,
  setMobileOpen,
}: NavItem & { pathname: string; setMobileOpen: (v: boolean) => void }) {
  const active =
    pathname === href ||
    (href !== "/dashboard" && pathname.startsWith(href + "/") &&
      // /empresas/grupos tem item próprio no menu de Empresas.
      !(href === "/empresas" && pathname.startsWith("/empresas/grupos")) &&
      // /consolidacao-grupo/por-empresa e /conciliacao têm item próprio no menu da Consolidação.
      !(href === "/consolidacao-grupo" && pathname.startsWith("/consolidacao-grupo/por-empresa")) &&
      !(href === "/consolidacao-grupo" && pathname.startsWith("/consolidacao-grupo/conciliacao")) &&
      !(href === "/consolidacao-grupo" && pathname.startsWith("/consolidacao-grupo/intervencoes")) &&
      !(href === "/consolidacao-grupo" && pathname.startsWith("/consolidacao-grupo/vendas")) &&
      !(href === "/consolidacao-grupo" && pathname.startsWith("/consolidacao-grupo/dashboard")) &&
      !(href === "/comercial-orcamentos" && pathname.startsWith("/comercial-orcamentos/catalogo")) &&
      !(href === "/comercial-orcamentos" && pathname.startsWith("/comercial-orcamentos/modelos")) &&
      !(href === "/comercial-orcamentos" && pathname.startsWith("/comercial-orcamentos/custos")) &&
      !(href === "/comercial-orcamentos" && pathname.startsWith("/comercial-orcamentos/porte")) &&
      !(href === "/comercial-orcamentos" && pathname.startsWith("/comercial-orcamentos/painel")) &&
      !(href === "/comercial-orcamentos" && pathname.startsWith("/comercial-orcamentos/assistente-ia")) &&
      // /inspecoes/minhas tem item próprio no menu do Painel.
      !(href === "/inspecoes" && pathname.startsWith("/inspecoes/minhas"))) ||
    (href === "/inspecoes" &&
      pathname.startsWith("/inspecoes") &&
      !pathname.startsWith("/inspecoes/nova") &&
      // v306: Minhas inspeções tem item próprio
      !pathname.startsWith("/inspecoes/minhas"));

  return (
    <Link
      href={href}
      onClick={() => setMobileOpen(false)}
      data-label={label}
      className={cn(
        "sidebar-item group relative flex items-center gap-2.5 rounded-lg px-3 py-[7px]",
        "text-sm font-medium transition-all duration-150",
        active
          ? "bg-white/[0.16] text-white shadow-sm"
          : cn(TEXT_COLOR[variant], "hover:bg-white/[0.09] hover:text-white hover:translate-x-0.5")
      )}
    >
      {active && (
        <span className="absolute left-0 top-[12%] h-[76%] w-[3px] rounded-r-full bg-marca-accent shadow-[0_0_6px_#0284c799]" />
      )}
      <Icon
        className={cn(
          "size-[15px] shrink-0 transition-colors duration-150",
          active ? "text-white" : ICON_COLOR[variant]
        )}
      />
      <span className="sidebar-label truncate leading-snug">{label}</span>
    </Link>
  );
}

export default function SidebarShell({
  title,
  subtitle = "JCN Consultoria",
  logoHref = "/inicio",
  sections,
  backHref,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useUserStore((s) => s.logout);
  const user = useUserStore((s) => s.user);
  const { data: configs } = useConfiguracoes();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mini = useSidebarMini((s) => s.mini);
  // Visualizar por tela (v347): a tela que a pessoa não vê some do menu; a seção que ficar vazia some junto.
  const secoesVisiveis = sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !rotaBloqueada(user, i.href)) }))
    .filter((s) => s.items.length > 0);

  // Quem desenha o recolhimento é o CSS (globals.css) a partir deste atributo.
  // O botão que alterna mora na ModuleTopbar; aqui só mantemos o <html> em dia.
  // Nenhuma marcação depende de `mini`, então servidor e cliente renderizam
  // igual — o script de pré-hidratação já deixou o atributo certo antes da
  // primeira pintura, e aqui só reagimos às MUDANÇAS.
  useEffect(() => {
    const root = document.documentElement;
    if (mini) root.setAttribute("data-sidebar", "mini");
    else root.removeAttribute("data-sidebar");
  }, [mini]);

  // Conta a navegação DESTA aba. Comparar com a última rota vista mantém o
  // StrictMode (que roda o efeito duas vezes em dev) fora do caminho.
  useEffect(() => {
    if (rotaJaVista === null) {
      rotaJaVista = pathname;
      return;
    }
    if (rotaJaVista === pathname) return;
    rotaJaVista = pathname;
    houveNavegacaoInterna = true;
  }, [pathname]);

  /**
   * O botão fazia `router.back()` cego e não fazia NADA para quem chegou por
   * link, favorito ou aba nova (medido em 01/09). A regra está em
   * `lib/navegacao/voltar.ts`, com teste.
   */
  function voltar() {
    setMobileOpen(false);
    const d = decidirVoltar({
      backHref,
      pathname,
      logoHref,
      temHistoricoInterno: houveNavegacaoInterna,
    });
    if (d.acao === "back") router.back();
    else router.push(d.destino);
  }

  // Atalho global p/ Empresas — disponível em todos os módulos (menos no próprio
  // cadastro de empresas e para Cliente, que usa o portal).
  const mostrarEmpresas = user?.perfil !== "Cliente" && !pathname.startsWith("/empresas");

  async function handleLogout() {
    // Sinaliza ao login para não fazer auto-login nesta navegação
    sessionStorage.setItem("intentional-logout", "1");
    const api = (window as Window & { electronAPI?: { clearCredentials?: () => Promise<void> } }).electronAPI;
    await api?.clearCredentials?.();
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // ignora falha de rede
    }
    logout();
    toast.success("Sessão encerrada");
    router.replace("/login");
  }

  const Content = (
    <>
      {/* Área do logotipo / título do módulo */}
      <Link
        href={logoHref}
        onClick={() => setMobileOpen(false)}
        className="sidebar-logo flex items-center gap-2.5 border-b border-white/[0.09] px-4 py-3.5 transition-colors hover:bg-white/[0.05]"
      >
        {configs?.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={configs.logo_url}
            alt="Logo"
            className="force-light h-8 w-auto max-w-[36px] rounded-md bg-white object-contain p-0.5 shadow"
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget as HTMLImageElement;
              if (!img.src.endsWith("/logo-jcn.svg")) img.src = "/logo-jcn.svg";
            }}
          />
        ) : (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-marca-primary text-white shadow">
            <Shield className="size-4" />
          </div>
        )}
        <div className="sidebar-label min-w-0 leading-tight">
          <p className="truncate text-[13px] font-bold tracking-tight text-white">{title}</p>
          <p className="text-[10px] tracking-wide text-white/48">{subtitle}</p>
        </div>
      </Link>

      {/* Seções de navegação */}
      <nav className="sidebar-nav flex-1 overflow-y-auto px-2 py-2">
        {secoesVisiveis.map((section, idx) => (
          <div key={section.label} className={idx > 0 ? "mt-2.5" : ""}>
            {/* Separador visual entre seções */}
            {idx > 0 && <div className="mb-2 border-t border-white/[0.07]" />}
            <p className="sidebar-secao-titulo mb-1 px-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/28">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavItemView key={item.href} {...item} pathname={pathname} setMobileOpen={setMobileOpen} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Rodapé: Voltar, Início e Sair — visual mais discreto que o nav */}
      <div className="border-t border-white/[0.07] px-2 py-2 space-y-0.5">
        <button
          type="button"
          onClick={voltar}
          data-label="Voltar"
          className={ITEM_RODAPE}
        >
          <ArrowLeft className="size-[15px] shrink-0 text-white/30" />
          <span className="sidebar-label">Voltar</span>
        </button>
        <Link
          href="/inicio"
          onClick={() => setMobileOpen(false)}
          data-label="Início"
          className={ITEM_RODAPE}
        >
          <Home className="size-[15px] shrink-0 text-white/30" />
          <span className="sidebar-label">Início</span>
        </Link>
        {/* Atalho fixo para o hub de módulos. Sem ele, trocar de módulo obriga a
            passar pela Visão geral primeiro — a queixa que originou este item. */}
        <Link
          href="/modulos"
          onClick={() => setMobileOpen(false)}
          data-label="Módulos"
          className={ITEM_RODAPE}
        >
          <Boxes className="size-[15px] shrink-0 text-white/30" />
          <span className="sidebar-label">Módulos</span>
        </Link>
        {mostrarEmpresas && (
          <Link
            href="/empresas"
            onClick={() => setMobileOpen(false)}
            data-label="Empresas"
            className={ITEM_RODAPE}
          >
            <Building2 className="size-[15px] shrink-0 text-white/30" />
            <span className="sidebar-label">Empresas</span>
          </Link>
        )}
        <SidebarUpdateButton />
        <button
          type="button"
          onClick={handleLogout}
          data-label="Sair"
          className={ITEM_RODAPE}
        >
          <LogOut className="size-[15px] shrink-0 text-white/30" />
          <span className="sidebar-label">Sair</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Botão hamburguer (mobile) */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-3 top-3 z-40 flex size-10 items-center justify-center rounded-md bg-marca-dark text-white shadow md:hidden print:hidden"
        aria-label="Abrir menu"
      >
        <Menu className="size-5" />
      </button>

      {/* Sidebar desktop — view-transition-name fixo: o shell não cruza entre páginas,
          só a área de conteúdo transiciona (ver globals.css). */}
      <aside className="sidebar-shell fixed inset-y-0 left-0 z-30 hidden w-[220px] flex-col md:flex print:hidden" style={{ background: "linear-gradient(180deg, #0369a1 0%, #0b1e33 60%, #071526 100%)", viewTransitionName: "sidebar" }}>
        {/* A largura (w-[220px]) vem de --sidebar-w no CSS: a SidebarAlca na borda deixa arrastar. */}
        {Content}
        <SidebarAlca />
      </aside>

      {/* Sidebar mobile com overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="absolute inset-y-0 left-0 flex w-[240px] flex-col shadow-2xl" style={{ background: "linear-gradient(180deg, #0369a1 0%, #0b1e33 60%, #071526 100%)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-2 rounded p-1 text-white/70 hover:bg-white/10"
              aria-label="Fechar menu"
            >
              <X className="size-5" />
            </button>
            {Content}
          </aside>
        </div>
      )}
    </>
  );
}
