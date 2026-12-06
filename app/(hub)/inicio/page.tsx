"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import toast from "react-hot-toast";
import { useUserStore } from "@/lib/store";
import { useConfiguracoes } from "@/lib/hooks/useConfiguracoes";
import { useVisaoGeralUnidades } from "@/lib/hooks/useVisaoGeralUnidades";
import { useHomeStats } from "@/lib/hooks/useHomeStats";
import { useAtividadeContexto } from "@/lib/hooks/useAtividadeContexto";
import { useVencimentos } from "@/lib/hooks/useVencimentos";
import { useUltimoAcidenteAfastamento } from "@/lib/hooks/useUltimoAcidenteAfastamento";
import { useAcoesPulso } from "@/lib/hooks/useAcoesPulso";
import { calcularPulso, contarAcoes } from "@/lib/visao-geral/pulso";
import { itensPulsoSaude } from "@/lib/apresentacao/secoesE4b";
import { useGravarSnapshot } from "@/lib/hooks/useIndicadoresSnapshot";
import { contarSaude } from "@/lib/visao-geral/saude";
import { hojeSP } from "@/lib/inspecoes/prioridade";
import { useLaudosValidade } from "@/lib/hooks/useLaudosValidade";
import { useInspecoesStatus } from "@/lib/hooks/useInspecoesStatus";
import { useInspecoesPorMes } from "@/lib/hooks/useInspecoesPorMes";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import VisaoGeralView, { type PendenciaItem } from "@/components/visao-geral/VisaoGeralView";
import NotificacoesSino, { linkNotificacao } from "@/components/gestao/NotificacoesSino";
import { useNotificacoes } from "@/lib/hooks/useGestao";
import { useMeuPapelGestao } from "@/lib/hooks/useGestaoAcesso";
import { podeGerirUsuarios } from "@/lib/usuarios/gestao-supervisor";

export default function VisaoGeralPage() {
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  const logout = useUserStore((s) => s.logout);
  const { data: configs } = useConfiguracoes();
  const { data, isLoading, error } = useVisaoGeralUnidades();
  const stats = useHomeStats();
  const { data: ctx, isLoading: ctxLoading } = useAtividadeContexto();
  const { data: vencimentos, isLoading: vencLoading } = useVencimentos();
  const ultimoAcidente = useUltimoAcidenteAfastamento();
  const acoesPulso = useAcoesPulso();
  const { data: laudosVal = [], isLoading: laudosLoading } = useLaudosValidade();
  const { data: inspecoesPorStatus = [] } = useInspecoesStatus();
  const { data: serieInspecoes = [] } = useInspecoesPorMes();
  // Notificações da Gestão também na página inicial (sino + número no menu) — só para quem
  // usa a Gestão (papel não nulo). A lista vem filtrada ao destinatário pelo banco (RLS).
  const { data: papelGestao } = useMeuPapelGestao();
  const { data: notificacoes = [] } = useNotificacoes();
  const usaGestao = !!papelGestao;
  const gestaoNaoLidas = usaGestao ? notificacoes.filter((n) => !n.lida).length : 0;

  // Saúde dos documentos (anel): total + composição por status de validade.
  // Enquanto carrega devolve undefined: a Visão geral ESCONDE o anel nesse caso,
  // e desenhar "0 documentos" seria afirmar algo que ainda não se sabe.
  // Conta em lib/visao-geral/saude.ts (a Apresentação de Indicadores usa a mesma).
  const saude = useMemo(() => {
    if (laudosLoading) return undefined;
    return contarSaude(laudosVal, new Date());
  }, [laudosVal, laudosLoading]);

  // Pulso de segurança (Etapa 4): documentos válidos (70%) + ações 5W2H no prazo (30%).
  const pulso = useMemo(() => {
    if (!saude || laudosLoading || !acoesPulso.data) return undefined;
    return calcularPulso(saude, contarAcoes(acoesPulso.data, hojeSP()));
  }, [saude, laudosLoading, acoesPulso.data]);

  // Foto do mês que fechou (banco v400): o 1º Admin a abrir o Início num mês novo grava Pulso e saúde dos documentos,
  // com estas mesmas contas, para a evolução mês a mês da Apresentação de Indicadores. Uma vez por mês, sem sobrescrever.
  const itensFoto = useMemo(() => (saude && pulso ? itensPulsoSaude(saude, pulso.nota) : null), [saude, pulso]);
  useGravarSnapshot(itensFoto, "", "pulso_saude");

  // Laudos por tipo (donut) — exclui inspeções.
  const laudosPorTipo = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of laudosVal) {
      if (l.tipo === "Inspeção") continue;
      m.set(l.tipo, (m.get(l.tipo) ?? 0) + 1);
    }
    return [...m.entries()]
      .map(([tipo, valor]) => ({ tipo, valor }))
      .sort((a, b) => b.valor - a.valor);
  }, [laudosVal]);

  // Inspeções por mês (barras) — últimos 6 meses, CONCLUÍDAS pela data de
  // conclusão: o mesmo número do card do dashboard, pela mesma régua. Até
  // 15/09 contava por conta própria pela data da VISITA (via laudosVal) e
  // mostrava 140 para agosto onde o dashboard mostra 153.
  const inspecoesPorMes = useMemo(
    () => serieInspecoes.map((m) => ({ mes: m.mes, valor: m.concluidas })),
    [serieInspecoes],
  );

  // Enriquece a atividade com nome da empresa + técnico vinculado (via id_empresa).
  const atividade = stats.atividadeRecente.map((a) => ({
    ...a,
    empresaNome: a.id_empresa ? ctx?.nomePorEmpresa.get(a.id_empresa) ?? null : null,
    tecnicoVinculado: a.id_empresa ? ctx?.tecnicoPorEmpresa.get(a.id_empresa) ?? null : null,
  }));

  // Pendências = itens não finalizados por módulo (rascunho/em andamento).
  const pendencias: PendenciaItem[] = [
    { label: "Inspeções (Painel SST)", pendente: stats.painel?.pendente ?? 0, href: "/dashboard" },
    { label: "Conformidade", pendente: stats.conformidade?.pendente ?? 0, href: "/relatorio-conformidade" },
    { label: "Não Conformidade", pendente: stats.nao_conformidade?.pendente ?? 0, href: "/relatorio-nao-conformidade" },
    { label: "Psicossocial (DRPS)", pendente: stats.psicossocial?.pendente ?? 0, href: "/psicossocial" },
    { label: "Apreciação NR-12", pendente: stats.apreciacao_maquinas?.pendente ?? 0, href: "/apreciacao-maquinas" },
    { label: "AET", pendente: stats.aet?.pendente ?? 0, href: "/aet" },
    { label: "AEP", pendente: stats.aep?.pendente ?? 0, href: "/aep" },
  ]
    .filter((p) => p.pendente > 0)
    .sort((a, b) => b.pendente - a.pendente);

  // Cliente não acessa o painel interno — vai pro portal.
  useEffect(() => {
    if (user?.perfil === "Cliente") router.replace("/portal-cliente/inicio");
  }, [user?.perfil, router]);

  async function handleLogout() {
    try {
      await createSupabaseBrowserClient().auth.signOut();
    } catch {
      /* segue mesmo offline */
    }
    logout();
    toast.success("Sessão encerrada");
    router.replace("/login");
  }

  return (
    <VisaoGeralView
      logoUrl={configs?.logo_url}
      userNome={user?.nome}
      userPerfil={user?.perfil}
      // Só mostra o atalho Sistema: 10/11 (v355) o supervisor também entra (em Usuários).
      isAdmin={podeGerirUsuarios(user)}
      vinculadasCount={user?.empresas_vinculadas?.length ?? 0}
      data={data}
      isLoading={isLoading}
      hasError={!!error}
      atividade={atividade}
      pendencias={pendencias}
      statsLoading={stats.isLoading || ctxLoading}
      vencimentos={vencimentos}
      vencimentosLoading={vencLoading}
      saude={saude}
      laudosPorTipo={laudosPorTipo}
      inspecoesPorMes={inspecoesPorMes}
      inspecoesPorStatus={inspecoesPorStatus}
      ultimoAcidenteAfastamento={ultimoAcidente.data}
      acidenteLoading={ultimoAcidente.isLoading}
      pulso={pulso}
      pulsoLoading={laudosLoading || acoesPulso.isLoading}
      onLogout={handleLogout}
      gestaoNaoLidas={gestaoNaoLidas}
      sinoNotificacoes={
        usaGestao ? (
          <NotificacoesSino
            alinhar="esquerda"
            onAbrir={(n) => router.push(linkNotificacao(n))}
          />
        ) : null
      }
    />
  );
}
