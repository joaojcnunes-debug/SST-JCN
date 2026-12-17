"use client";

import React, { use, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { baixarPdfAssinado } from "@/lib/pdf/baixar-assinado";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  Camera,
  Briefcase,
  ShieldCheck,
  Flame,
  GraduationCap,
  Wrench,
  BadgeCheck,
  Download,
  Loader2,
  Undo2,
} from "lucide-react";
import toast from "react-hot-toast";
import { comemorar } from "@/components/ui/Comemoracao";
import { usePdfAssinado } from "@/lib/hooks/usePdfsGerados";
import BotaoAssinarPdf from "@/components/ui/BotaoAssinarPdf";
import AssinaturaRelatorio from "@/components/ui/AssinaturaRelatorio";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import StorageImg from "@/components/ui/StorageImg";
import { abrirMidiaAssinada } from "@/lib/storage/abrir-midia-assinada";
import { useInspecao, useSalvarElaboracao } from "@/lib/hooks/useInspecao";
import { useVoltaInspecao } from "@/lib/hooks/useVoltaInspecao";
import { rotuloVolta } from "@/lib/inspecoes/volta";
import { ehSupervisor, useCurrentUser } from "@/lib/hooks/useUsuario";
import AssociadosElaboracao from "@/components/inspecoes/AssociadosElaboracao";
import CorrecaoConclusao from "@/components/inspecoes/CorrecaoConclusao";
import AguardandoInicio, { useAguardandoInicio } from "@/components/inspecoes/AguardandoInicio";
import { soConsultaDocumento } from "@/lib/inspecoes/acoes-lista";
import PainelTempoDocumento from "@/components/inspecoes/PainelTempoDocumento";
import TempoCampoRelatorio from "@/components/inspecoes/TempoCampoRelatorio";
import {
  MINUTOS_DESFAZER_CONCLUSAO,
  useAgora,
  useDesfazerConclusao,
  useIniciarSessao,
  useSessoesDocumentos,
} from "@/lib/hooks/useDocumentoSessoes";
import { ConfirmHost, confirmar } from "@/components/ui/confirm";
import EnviarRiscosSgg from "@/components/inspecoes/EnviarRiscosSgg";
import { useAssociarUsuario, useInspecaoAssociados } from "@/lib/hooks/useInspecaoAssociados";
import { situacaoDocumento } from "@/lib/inspecoes/documento";
import { ehResponsavelDocumento, estaNoDocumento, podeConcluirDocumento, responsavelAoConcluir } from "@/lib/inspecoes/inicio";
import { FileSignature, Play } from "lucide-react";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import EmpresaInfoPanel from "@/components/empresas/EmpresaInfoPanel";
import DocumentosEmpresaPainel from "@/components/empresas/DocumentosEmpresaPainel";
import { useConfiguracoes } from "@/lib/hooks/useConfiguracoes";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import NivelBadge from "@/components/riscos/NivelBadge";
import { laudoForaDoPgr } from "@/lib/ergonomia/riscos-do-laudo";
import TextosPadraoPrint from "@/components/textos-padrao/TextosPadraoPrint";
import { useTextosPadrao } from "@/lib/hooks/useTextosPadrao";
import {
  montarValoresEmpresa,
  formatarDataBR,
  substituirVariaveisTexto,
} from "@/lib/textos-padrao/variaveis";
import {
  fmtData,
  fmtDataHora,
  formatCNPJ,
  formatCPF,
  formatCEI,
  formatCAEPF,
  formatCNO,
  parseMedidas,
} from "@/lib/utils";
import { NIVEL_CONFIG } from "@/lib/constants";
import {
  corSituacaoExtintor,
  extintorCritico,
  causaCritica,
  rotuloSituacao,
} from "@/lib/inspecoes/extintores";
import { useTipoIcone } from "@/lib/hooks/useV3";
import type {
  EpiEpc,
  Extintor,
  Foto,
  InspecaoMaquina,
  NivelRisco,
  PaeContato,
  Risco,
  Setor,
  Cargo,
  TreinamentoNR,
  TreinamentoSetorRel,
} from "@/lib/supabase/types";

interface Props {
  params: Promise<{ id: string }>;
}

export default function RelatorioChabraPage({ params }: Props) {
  const { id } = use(params);
  const volta = useVoltaInspecao(id);
  const { data, isLoading } = useInspecao(id);
  const { data: empresa } = useEmpresa(data?.inspecao?.id_empresa);
  const { data: configs } = useConfiguracoes();
  const iconeDe = useTipoIcone();

  // Mapa chave → texto real das perguntas cadastradas no banco
  const { data: perguntasMap = new Map<string, string>() } = useQuery({
    queryKey: ["perguntas-todas-chaves"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data } = await createSupabaseBrowserClient()
        .from("perguntas_tipo_risco")
        .select("chave, texto");
      const m = new Map<string, string>();
      for (const p of (data ?? []) as { chave: string; texto: string }[]) m.set(p.chave, p.texto);
      return m;
    },
  });

  const ctx = useMemo(() => {
    if (!data) return null;
    const setoresOrdenados = [...data.setores].sort((a, b) =>
      a.setor_ghe.localeCompare(b.setor_ghe)
    );
    const naoConformes = data.setores.filter(
      (s) => (s.nao_conformidade ?? "").trim() !== ""
    ).length;

    // Contagens globais
    const porNivel: Record<string, number> = {
      Trivial: 0,
      Baixo: 0,
      Moderado: 0,
      Alto: 0,
      "Muito Alto": 0,
    };
    const porTipo: Record<string, number> = {};
    for (const r of data.riscos) {
      const n = r.nivel_risco ?? "Baixo";
      porNivel[n] = (porNivel[n] ?? 0) + 1;
      porTipo[r.tipo_risco] = (porTipo[r.tipo_risco] ?? 0) + 1;
    }

    // EPIs por risco (acesso O(1))
    const episPorRisco = new Map<string, EpiEpc[]>();
    for (const e of data.epis) {
      const arr = episPorRisco.get(e.id_risco) ?? [];
      arr.push(e);
      episPorRisco.set(e.id_risco, arr);
    }

    // Riscos por setor → tipo
    const riscosPorSetor = new Map<string, Map<string, Risco[]>>();
    for (const r of data.riscos) {
      const idSet = r.id_setor ?? "_sem_setor";
      const porTipoMap =
        riscosPorSetor.get(idSet) ?? new Map<string, Risco[]>();
      const lista = porTipoMap.get(r.tipo_risco) ?? [];
      lista.push(r);
      porTipoMap.set(r.tipo_risco, lista);
      riscosPorSetor.set(idSet, porTipoMap);
    }

    // Cargos por setor
    const cargosPorSetor = new Map<string, Cargo[]>();
    for (const c of data.cargos) {
      const arr = cargosPorSetor.get(c.id_setor) ?? [];
      arr.push(c);
      cargosPorSetor.set(c.id_setor, arr);
    }

    // Fotos por setor
    const fotosPorSetor = new Map<string, Foto[]>();
    const fotosGerais: Foto[] = [];
    for (const f of data.fotos) {
      if (f.id_setor) {
        const arr = fotosPorSetor.get(f.id_setor) ?? [];
        arr.push(f);
        fotosPorSetor.set(f.id_setor, arr);
      } else {
        fotosGerais.push(f);
      }
    }

    // Extintores por setor
    const extintoresPorSetor = new Map<string, Extintor[]>();
    const extintoresGerais: Extintor[] = [];
    for (const e of data.extintores) {
      if (e.id_setor) {
        const arr = extintoresPorSetor.get(e.id_setor) ?? [];
        arr.push(e);
        extintoresPorSetor.set(e.id_setor, arr);
      } else {
        extintoresGerais.push(e);
      }
    }

    // Treinamentos por setor
    const treinamentosPorSetor = new Map<string, TreinamentoNR[]>();
    const treMap = new Map(
      (data.treinamentos ?? []).map((t) => [t.id_treinamento, t])
    );
    for (const rel of (data.treinamentosSetor ?? []) as TreinamentoSetorRel[]) {
      const t = treMap.get(rel.id_treinamento);
      if (!t) continue;
      const arr = treinamentosPorSetor.get(rel.id_setor) ?? [];
      if (!arr.find((x) => x.id_treinamento === t.id_treinamento)) arr.push(t);
      treinamentosPorSetor.set(rel.id_setor, arr);
    }
    // Treinamentos sem setor vinculado (aplica-se a toda a inspeção)
    const treIdsComSetor = new Set(
      (data.treinamentosSetor ?? []).map((r) => r.id_treinamento)
    );
    const treinamentosGerais = (data.treinamentos ?? []).filter(
      (t) => !treIdsComSetor.has(t.id_treinamento)
    );

    // Máquinas (NR-12) por setor + gerais (sem setor vinculado)
    const maquinasPorSetor = new Map<string, InspecaoMaquina[]>();
    const maquinasGerais: InspecaoMaquina[] = [];
    for (const m of data.maquinas ?? []) {
      // v160: a máquina pode servir a vários setores — sai sob CADA um deles.
      const ids = m.ids_setores ?? [];
      if (ids.length > 0) {
        for (const idSetor of ids) {
          const arr = maquinasPorSetor.get(idSetor) ?? [];
          arr.push(m);
          maquinasPorSetor.set(idSetor, arr);
        }
      } else {
        maquinasGerais.push(m);
      }
    }

    return {
      setores: setoresOrdenados,
      naoConformes,
      porNivel,
      porTipo,
      episPorRisco,
      riscosPorSetor,
      cargosPorSetor,
      fotosPorSetor,
      fotosGerais,
      extintoresPorSetor,
      extintoresGerais,
      treinamentosPorSetor,
      treinamentosGerais,
      maquinasPorSetor,
      maquinasGerais,
    };
  }, [data]);

  const { pdfAssinado, recarregar } = usePdfAssinado("inspecoes_relatorio", id);
  const [baixando, setBaixando] = useState(false);
  const user = useCurrentUser();
  const associarSelf = useAssociarUsuario();
  // Mesma consulta que o bloco de Associados faz logo abaixo (React Query
  // devolve do cache): o card precisa dela para dizer quem está no documento.
  const { data: associados = [] } = useInspecaoAssociados(id);
  // A elaboração do documento (SGG) é feita por usuários internos — inclusive
  // Visualizadores (que leem a inspeção e montam o documento). Só Cliente não.
  const podeElaborar = !!user && user.perfil !== "Cliente";
  // v334: quem tem a marca em Usuários só consulta: sem Assumir e sem Associar-me.
  const soConsulta = soConsultaDocumento(user, ehSupervisor(user));
  const salvarElab = useSalvarElaboracao(id);
  // 28/10 (v309): quem já está no documento "inicia" (não precisa se associar de novo).
  // 10/11 (v332): o responsável sem linha de associado também conta, como na fila e no banco.
  const souAssociado = !!user && estaNoDocumento(user, associados, data?.inspecao.elaboracao_responsavel);

  async function handleBaixarPdf() {
    if (!pdfAssinado) return;
    setBaixando(true);
    try {
      await baixarPdfAssinado(pdfAssinado.pdf_path, "relatorio-assinado.pdf");
    } catch { toast.error("Erro ao baixar o PDF."); }
    finally { setBaixando(false); }
  }

  const { data: capitulosSst = [] } = useTextosPadrao("sst");
  // 30/10: associado só abre o documento com a própria sessão de tempo aberta (supervisor/admin abrem direto).
  const inicio = useAguardandoInicio(id, data?.inspecao.elaboracao_status, data?.inspecao.elaboracao_responsavel);
  const sessoesDoc = useSessoesDocumentos([id]);
  const agora = useAgora();
  const iniciarSessao = useIniciarSessao();
  const desfazer = useDesfazerConclusao();

  if (isLoading || inicio.carregando) return <LoadingSkeleton rows={10} />;
  if (!data || !ctx) return null;
  if (inicio.aguardando) return <AguardandoInicio idInspecao={id} empresa={empresa?.nome_empresa} jaTrabalhou={inicio.jaTrabalhou} volta={volta} />;

  const { inspecao, responsaveis, paeContatos } = data;

  const valoresSst: Record<string, string> = {
    ...montarValoresEmpresa(empresa ?? null),
    data_inspecao: formatarDataBR(inspecao.data_inspecao),
    revisao: String(inspecao.revisao ?? ""),
    responsavel: inspecao.responsavel ?? "",
    carimbo: inspecao.responsavel ?? "",
    importado: formatarDataBR(inspecao.created_at),
  };

  // Unificado: blocos (editáveis + seções do sistema) antes/depois do corpo do
  // relatório (sst_corpo) por ordem. Sem seções do sistema, mantém o legado.
  const temFixosSst = capitulosSst.some((c) => c.tipo === "fixo");
  const ordemCorpoSst = capitulosSst.find((c) => c.slug_fixo === "sst_corpo")?.ordem ?? 2000;
  // Blocos ativos exceto o próprio corpo (sst_corpo é renderizado por este componente).
  const blocosSst = [...capitulosSst]
    .filter((c) => c.ativo !== false && c.slug_fixo !== "sst_corpo")
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  // Títulos do sumário (na ordem; exclui o próprio sumário).
  const sumarioTitulosSst = blocosSst
    .filter((c) => c.slug_fixo !== "sumario" && !c.bg_imagem_url && (c.titulo ?? "").trim().toLowerCase() !== "capa")
    .map((c) =>
      c.tipo === "fixo" ? c.titulo : substituirVariaveisTexto(c.titulo, valoresSst),
    )
    .filter((t) => t && t.trim());
  function renderBlocoSst(c: (typeof blocosSst)[number]): React.ReactNode {
    if (c.tipo === "fixo") {
      const classeQuebra =
        c.quebra_pagina === "continua"
          ? "textos-padrao-capitulo--continua"
          : c.quebra_pagina === "nova"
            ? "textos-padrao-capitulo--nova-pagina"
            : "";
      if (c.slug_fixo === "identificacao_empresa") {
        return (
          <div key={c.id_capitulo} className={`mb-6 break-inside-avoid ${classeQuebra}`}>
            <h2 className="mb-2 border-b-2 border-sky-700 pb-1 text-sm font-bold text-sky-900">
              Identificação da Empresa
            </h2>
            <EmpresaInfoPanel empresa={empresa ?? null} />
          </div>
        );
      }
      if (c.slug_fixo === "sumario") {
        return (
          <div key={c.id_capitulo} className={`mb-6 break-inside-avoid ${classeQuebra}`}>
            <h2 className="mb-2 border-b-2 border-sky-700 pb-1 text-sm font-bold text-sky-900">
              Sumário
            </h2>
            <ol className="space-y-1">
              {sumarioTitulosSst.map((t, i) => (
                <li key={i} className="flex items-baseline gap-2 border-b border-dotted border-gray-300 py-0.5 text-xs text-gray-700">
                  <span className="min-w-5 font-bold text-sky-800">{i + 1}.</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      }
      return null;
    }
    return (
      <TextosPadraoPrint key={c.id_capitulo} modulo="sst" capituloId={c.id_capitulo} valores={valoresSst} />
    );
  }
  const antesSst = temFixosSst
    ? blocosSst.filter((c) => (c.ordem ?? 0) < ordemCorpoSst).map(renderBlocoSst)
    : <TextosPadraoPrint modulo="sst" valores={valoresSst} posicao="antes" />;
  const depoisSst = temFixosSst
    ? blocosSst.filter((c) => (c.ordem ?? 0) >= ordemCorpoSst).map(renderBlocoSst)
    : null;
  const dataInspFmt = fmtData(inspecao.data_inspecao);
  // v314: o Desfazer aparece para quem concluiu, por 10 min a partir da conclusão.
  const concluidaMs = inspecao.elaboracao_concluida_em ? new Date(inspecao.elaboracao_concluida_em).getTime() : 0;
  const limiteDesfazer = concluidaMs + MINUTOS_DESFAZER_CONCLUSAO * 60_000;
  const podeDesfazer =
    inspecao.elaboracao_status === "CONCLUIDO" &&
    !!user?.email &&
    inspecao.elaboracao_concluida_por === user.email.toLowerCase() &&
    agora < limiteDesfazer;
  const desfazerAte = new Date(limiteDesfazer).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  // 05/11: qualquer associado conclui. O Liberar segue com o responsável e o supervisor: ele para o tempo de todos.
  const souResponsavel = ehResponsavelDocumento(user?.nome, inspecao.elaboracao_responsavel);
  const podeConcluir = podeConcluirDocumento({
    elaboracaoStatus: inspecao.elaboracao_status,
    supervisor: ehSupervisor(user),
    associado: souAssociado,
    responsavel: souResponsavel,
    soConsulta,
  });
  const podeLiberar = inspecao.elaboracao_status === "EM_ELABORACAO" && (souResponsavel || ehSupervisor(user));
  // Atribuído e não iniciado: sem esta porta, o Concluir sumia e parecia que só saindo e assumindo de novo.
  const podeIniciarNoCard = souAssociado && !soConsulta && (inspecao.elaboracao_status ?? "PENDENTE") === "PENDENTE";

  return (
    <div className="space-y-4">
      {/* Toolbar (não imprime) */}
      <div className="no-print flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-4">
          {volta && (
            <Link href={volta} className="flex items-center gap-1 text-sm font-medium text-marca-primary hover:underline">
              <ArrowLeft className="size-4" /> {rotuloVolta(volta)}
            </Link>
          )}
          <Link
            href={`/inspecoes/${id}`}
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="size-4" /> Voltar ao editor
          </Link>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/inspecoes/${id}/pgr`}
            className="rounded-md border border-amber-warning bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-warning hover:bg-amber-100"
          >
            Versão PGR (NR-1)
          </Link>
          {pdfAssinado ? (
            <>
              <div className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
                <BadgeCheck className="size-3.5 shrink-0" />
                Assinado em {new Date(pdfAssinado.assinado_em).toLocaleDateString("pt-BR")}
              </div>
              <button type="button" onClick={handleBaixarPdf} disabled={baixando}
                className="inline-flex items-center gap-1.5 rounded-md border border-sky-500 bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60">
                {baixando ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                Baixar PDF Assinado
              </button>
            </>
          ) : (
            <BotaoAssinarPdf defaultSignatoryName={inspecao.responsavel ?? undefined} tabelaNome="inspecoes_relatorio" docId={id} onAssinado={recarregar} />
          )}
          <BotaoGerarPdf
            tabelaNome="inspecoes_relatorio"
            docId={id}
            className="inline-flex items-center gap-2 rounded-md bg-marca-primary px-4 py-2 text-sm font-semibold text-white hover:bg-marca-accent"
            registrarPdf={{
              modulo: "inspecoes",
              tipoDocumento: "Relatório de Inspeção SST",
              idRelatorio: id,
              empresaId: inspecao.id_empresa ?? undefined,
              empresaNome: empresa?.nome_empresa ?? undefined,
              empresaCnpj: empresa?.cnpj ?? undefined,
              responsavelTecnico: inspecao.responsavel ?? undefined,
            }}
          />
        </div>
      </div>

      <ConfirmHost />
      {/* Documento (SGG) — elaboração pelo ADM (não imprime) */}
      <div className="no-print rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSignature className="size-4 shrink-0 text-marca-primary" />
            <div>
              <p className="text-sm font-semibold text-gray-800">Documento (SGG)</p>
              <p className="text-xs text-gray-500">
                {/* Mesma frase da coluna "Associados" da lista (lib/inspecoes/documento). */}
                {situacaoDocumento(inspecao, associados.map((a) => a.nome), "longo")?.texto}
              </p>
              {/* 0.3.387 (banco v404): supervisor corrige a data de conclusão; o ADM pede a correção. */}
              {podeElaborar && inspecao.elaboracao_status === "CONCLUIDO" && (
                <CorrecaoConclusao
                  idInspecao={id}
                  concluidaEm={inspecao.elaboracao_concluida_em ?? null}
                  dataInspecao={inspecao.data_inspecao ?? null}
                  supervisor={ehSupervisor(user)}
                  podeSolicitar={!!user && user.perfil !== "Cliente"}
                  emailUsuario={user?.email}
                />
              )}
            </div>
          </div>
          {podeElaborar && (
            <div className="flex flex-wrap gap-2">
              {!soConsulta && !souAssociado && (inspecao.elaboracao_status ?? "PENDENTE") === "PENDENTE" && (
                <button
                  type="button"
                  disabled={salvarElab.isPending || !user?.nome}
                  onClick={() => salvarElab.mutate(
                    { elaboracao_status: "EM_ELABORACAO", elaboracao_responsavel: user?.nome ?? null },
                    { onSuccess: () => {
                      toast.success("Você assumiu a elaboração do documento");
                      if (user?.id_usuario && user?.nome) {
                        // Assumiu = associou-se: o tempo dele começa a contar junto (v311).
                        associarSelf.mutate(
                          { id_inspecao: id, id_usuario: user.id_usuario, nome: user.nome, created_by: user.nome },
                          { onSuccess: () => iniciarSessao.mutate(id) },
                        );
                      }
                    } },
                  )}
                  className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50"
                >
                  Assumir elaboração (eu)
                </button>
              )}
              {podeIniciarNoCard && (
                <button
                  type="button"
                  disabled={iniciarSessao.isPending}
                  onClick={() => iniciarSessao.mutate(id)}
                  title="Põe o documento em elaboração e começa a contar o seu tempo. Depois disso, a opção Concluir aparece."
                  className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-marca-accent disabled:opacity-50"
                >
                  {iniciarSessao.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Iniciar elaboração
                </button>
              )}
              {podeConcluir && (
                <button
                  type="button"
                  disabled={salvarElab.isPending}
                  onClick={async () => {
                    // 30/10 (v314): confirmação antes — concluir conta como emitido e para o tempo de todos.
                    // 0.3.255: qualquer associado conclui; o crédito segue responsavelAoConcluir (lib/inspecoes/inicio).
                    const responsavel = responsavelAoConcluir({
                      nome: user?.nome,
                      associado: souAssociado,
                      primeiraConclusaoEm: inspecao.primeira_elaboracao_em,
                      primeiraConclusaoPor: inspecao.primeira_elaboracao_por,
                    });
                    const ok = await confirmar({
                      title: "Concluir o documento?",
                      description: `Ele passa a contar${ehResponsavelDocumento(user?.nome, responsavel) ? " em seu nome" : ""} como emitido e enviado, e o tempo de quem está trabalhando nele para. Se for engano, você tem ${MINUTOS_DESFAZER_CONCLUSAO} minutos para desfazer; depois, só um supervisor reabre.`,
                      confirmLabel: "Concluir",
                      variant: "primary",
                    });
                    if (!ok) return;
                    salvarElab.mutate(
                      { elaboracao_status: "CONCLUIDO", elaboracao_concluida_em: new Date().toISOString(), elaboracao_responsavel: responsavel },
                      {
                        onSuccess: () => {
                          toast.success("Documento concluído — enviado ao cliente");
                          comemorar();
                        },
                      },
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  <BadgeCheck className="size-4" /> Concluir (emitido e enviado)
                </button>
              )}
              {podeLiberar && (
                <button
                  type="button"
                  disabled={salvarElab.isPending}
                  onClick={() => salvarElab.mutate({ elaboracao_status: "PENDENTE", elaboracao_responsavel: null })}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Liberar
                </button>
              )}
              {/* v314: quem concluiu desfaz sozinho por 10 min (volta a Em elaboração e reabre o tempo). */}
              {podeDesfazer && (
                <button
                  type="button"
                  disabled={desfazer.isPending}
                  onClick={() => desfazer.mutate(id)}
                  title="Concluiu por engano? Volta para Em elaboração e o seu tempo continua"
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  {desfazer.isPending ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />} Desfazer conclusão
                  <span className="text-xs font-normal text-amber-700">(até {desfazerAte})</span>
                </button>
              )}
              {inspecao.elaboracao_status === "CONCLUIDO" && ehSupervisor(user) && (
                <button
                  type="button"
                  disabled={salvarElab.isPending}
                  // Reenvia o responsável atual: a RPC grava o que recebe no ramo
                  // EM_ELABORACAO, então reabrir sem ele apagava o nome e travava o
                  // documento — sem responsável ninguém (fora Admin) consegue assumir
                  // nem se associar, e o card fica "Em elaboração por —".
                  // Documento entregue SEM responsável (o nome foi tirado pelo chip)
                  // reabre como Pendente, para qualquer um poder assumir.
                  onClick={() => {
                    const resp = inspecao.elaboracao_responsavel?.trim();
                    salvarElab.mutate(
                      resp
                        ? { elaboracao_status: "EM_ELABORACAO", elaboracao_responsavel: resp, elaboracao_concluida_em: null }
                        : { elaboracao_status: "PENDENTE", elaboracao_responsavel: null },
                    );
                  }}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Reabrir
                </button>
              )}
            </div>
          )}
        </div>
        {/* v0.3.186: o tempo do documento em destaque — situação, cronômetro, Iniciar/Pausar,
            indicadores, linha do tempo, por pessoa e as sessões (v311–v314). */}
        {podeElaborar && (
          <PainelTempoDocumento
            idInspecao={id}
            sessoes={sessoesDoc.data ?? []}
            idUsuario={user?.id_usuario}
            podeApontar={souAssociado && inspecao.elaboracao_status !== "CONCLUIDO"}
            podeCorrigir={ehSupervisor(user)}
            concluidaEm={inspecao.elaboracao_concluida_em}
            entregue={inspecao.elaboracao_status === "CONCLUIDO"}
          />
        )}
        {podeElaborar && (
          <AssociadosElaboracao
            idInspecao={id}
            user={user}
            isAdmin={ehSupervisor(user)}
            podeSeAssociar={!soConsulta}
            responsavelNome={inspecao.elaboracao_responsavel}
            elaboracaoStatus={inspecao.elaboracao_status}
            concluidaEm={inspecao.elaboracao_concluida_em}
          />
        )}
        {/* 0.3.315 (banco v365): o tempo de campo do técnico, só para consulta (supervisão vê todos e corrige). */}
        <TempoCampoRelatorio
          idInspecao={id}
          inspecao={inspecao}
          responsaveis={responsaveis ?? []}
          usuario={user}
          supervisor={ehSupervisor(user)}
        />
        <EnviarRiscosSgg idInspecao={id} setores={ctx.setores} />
      </div>

      {/* Dados da empresa (não imprime) */}
      <div className="no-print">
        <EmpresaInfoPanel
          empresa={empresa ?? null}
          className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
        />
      </div>

      {/* CSS de impressão */}
      <style>{`
        @media print {
          /* Capa (primeira página): full-bleed sem margem */
          @page :first { size: A4 portrait; margin: 0; }
          /* Demais páginas: margens ABNT NBR 14724 */
          @page { size: A4 portrait; margin: 3cm 2cm 2cm 3cm; }
          body { font-size: 10pt; line-height: 1.4; }
          .capa-page { page-break-after: always; min-height: 100vh; }
          .secao-setor { page-break-inside: avoid; }
          .risco-card { page-break-inside: avoid; }
          .maquina-card { page-break-inside: avoid; }
        }
      `}</style>

      <article className="rounded-xl border border-gray-200 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
        {/* ============================================================
            CAPA (página 1)
        ============================================================ */}
        <section className="capa-page relative overflow-hidden">
          {/* Faixa verde lateral */}
          <div className="absolute left-0 top-0 h-full w-3 bg-marca-dark print:w-4" />
          <div className="absolute left-3 top-0 h-full w-1 bg-marca-primary print:left-4" />

          <div className="grid min-h-[800px] grid-cols-2 gap-8 p-12 pl-16 md:p-16 md:pl-20">
            {/* Esquerda */}
            <div className="flex flex-col justify-center">
              <h1 className="text-4xl font-bold leading-tight text-gray-900 md:text-5xl">
                RELATÓRIO DE INSPEÇÃO
                <span className="block text-marca-primary">SST</span>
              </h1>
              <p className="mt-4 text-base text-gray-600">
                Saúde e Segurança do Trabalho
              </p>

              <div className="mt-8 rounded-lg border-2 border-marca-border bg-marca-light/50 p-5">
                <p className="text-sm font-bold uppercase tracking-wide text-marca-dark">
                  {empresa?.nome_empresa ?? "—"}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-gray-700">
                  {empresa?.cnpj && (
                    <span>CNPJ: {formatCNPJ(empresa.cnpj)}</span>
                  )}
                  {empresa?.cpf && <span>CPF: {formatCPF(empresa.cpf)}</span>}
                  {empresa?.cei && <span>CEI: {formatCEI(empresa.cei)}</span>}
                  {empresa?.caepf && (
                    <span>CAEPF: {formatCAEPF(empresa.caepf)}</span>
                  )}
                  {empresa?.cno && <span>CNO: {formatCNO(empresa.cno)}</span>}
                </div>
              </div>

              <p className="mt-6 text-sm text-gray-700">
                Data da inspeção:{" "}
                <strong className="text-gray-900">{dataInspFmt}</strong>
              </p>
            </div>

            {/* Direita: logo */}
            <div className="flex flex-col items-end justify-center">
              {configs?.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={configs.logo_url}
                  alt="Logo JCN Consultoria"
                  className="max-h-44 w-auto object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex flex-col items-center">
                  <div className="flex size-32 items-center justify-center rounded-3xl bg-red-alert text-white shadow-lg">
                    <ShieldCheck className="size-16" strokeWidth={1.5} />
                  </div>
                  <p className="mt-3 text-2xl font-extrabold tracking-tight text-red-alert">
                    JCN Consultoria
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-gray-600">
                    Segurança e Saúde do Trabalho
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Rodapé da capa */}
          <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-center text-[10px] text-gray-500">
            Documento gerado em {fmtDataHora(new Date())} · JCN Consultoria
            Segurança e Saúde do Trabalho
          </p>
        </section>

        {/* Textos Padrão — editáveis antes do corpo do relatório (ordem unificada).
            0.3.316: com a mesma margem das outras páginas (Sumário e Identificação ficavam colados na borda);
            na impressão quem dá a margem é o @page. A margem vai em cada bloco (não no recipiente): o capítulo
            sem texto, que só traz o <style>, continua sem ocupar espaço. */}
        <div className="[&>*]:px-8 md:[&>*]:px-12 [&>div:first-child]:pt-8 print:[&>*]:!px-0 print:[&>div:first-child]:!pt-0">
          {antesSst}
        </div>

        {/* ============================================================
            PÁGINA 2: Identificação + Resumo Geral
        ============================================================ */}
        <section className="border-t border-gray-200 px-8 py-8 md:px-12">
          {/* Header verde compacto repetido */}
          <header className="mb-6 border-b-2 border-marca-primary pb-3">
            <h2 className="text-base font-bold tracking-tight text-marca-primary">
              RELATÓRIO DE INSPEÇÃO SST
            </h2>
            <p className="text-[11px] text-gray-600">
              <strong>{empresa?.nome_empresa}</strong>
              {empresa?.cnpj && <> · CNPJ {formatCNPJ(empresa.cnpj)}</>}
              {!empresa?.cnpj && empresa?.cpf && (
                <> · CPF {formatCPF(empresa.cpf)}</>
              )}
              {!empresa?.cnpj && !empresa?.cpf && empresa?.cei && (
                <> · CEI {formatCEI(empresa.cei)}</>
              )}
              {!empresa?.cnpj &&
                !empresa?.cpf &&
                !empresa?.cei &&
                empresa?.caepf && <> · CAEPF {formatCAEPF(empresa.caepf)}</>}
              {!empresa?.cnpj &&
                !empresa?.cpf &&
                !empresa?.cei &&
                !empresa?.caepf &&
                empresa?.cno && <> · CNO {formatCNO(empresa.cno)}</>}
              {" · "}Inspeção de {dataInspFmt}
            </p>
          </header>

          {/* Identificação da Empresa */}
          <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900">
              <span className="text-base">🏢</span>
              Identificação da Empresa
            </h3>
            <dl className="grid gap-y-2 text-sm md:grid-cols-2">
              {empresa?.razao_social && (
                <Item label="Razão Social" value={empresa.razao_social} />
              )}
              {empresa?.cnpj && (
                <Item label="CNPJ" value={formatCNPJ(empresa.cnpj)} />
              )}
              {empresa?.cpf && (
                <Item label="CPF" value={formatCPF(empresa.cpf)} />
              )}
              {empresa?.cei && (
                <Item label="CEI" value={formatCEI(empresa.cei)} />
              )}
              {empresa?.caepf && (
                <Item label="CAEPF" value={formatCAEPF(empresa.caepf)} />
              )}
              {empresa?.cno && (
                <Item label="CNO" value={formatCNO(empresa.cno)} />
              )}
              <Item
                label="Data da Inspeção"
                value={`${dataInspFmt}${
                  inspecao.created_at
                    ? ` às ${new Date(inspecao.created_at).toLocaleTimeString(
                        "pt-BR",
                        { hour: "2-digit", minute: "2-digit" }
                      )}`
                    : ""
                }`}
              />
              {inspecao.usuario && (
                <Item label="Cadastrado por" value={inspecao.usuario} />
              )}
              <Item label="Revisão" value={`Rev. ${inspecao.revisao}`} />
            </dl>
          </div>

          {/* Resumo Geral */}
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900">
              <span className="text-base">📊</span>
              Resumo Geral
            </h3>

            {/* 4 cards numéricos */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <CardNumero
                label="Setores"
                valor={data.setores.length}
                cor="var(--card-slate-cor)"
                bg="var(--card-slate-bg)"
              />
              <CardNumero
                label="Cargos"
                valor={data.cargos.length}
                cor="var(--card-slate-cor)"
                bg="var(--card-slate-bg)"
              />
              <CardNumero
                label="Riscos"
                valor={data.riscos.length}
                cor="var(--card-slate-cor)"
                bg="var(--card-slate-bg)"
              />
              <CardNumero
                label="Não Conformes"
                valor={ctx.naoConformes}
                cor={ctx.naoConformes > 0 ? "#ffffff" : "#ffffff"}
                bg={ctx.naoConformes > 0 ? "#D32F2F" : "#006B54"}
                destacado
              />
            </div>

            {/* Por nível */}
            {data.riscos.length > 0 && (
              <>
                <p className="mt-4 mb-1.5 text-xs font-bold text-gray-700">
                  Por nível
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(ctx.porNivel)
                    .filter(([, v]) => v > 0)
                    .map(([nivel, count]) => {
                      const cfg =
                        NIVEL_CONFIG[nivel as NivelRisco] ?? NIVEL_CONFIG.Baixo;
                      return (
                        <span
                          key={nivel}
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium"
                          style={{
                            color: cfg.cor,
                            backgroundColor: cfg.bg,
                            borderColor: cfg.borda,
                          }}
                        >
                          {nivel}: <strong>{count}</strong>
                        </span>
                      );
                    })}
                </div>
              </>
            )}

            {/* Por categoria */}
            {Object.keys(ctx.porTipo).length > 0 && (
              <>
                <p className="mt-3 mb-1.5 text-xs font-bold text-gray-700">
                  Por categoria
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(ctx.porTipo).map(([tipo, count]) => (
                    <span
                      key={tipo}
                      className="inline-flex items-center gap-1 rounded-full border border-marca-border bg-marca-light px-2 py-0.5 text-xs font-medium text-marca-dark"
                    >
                      <span>{iconeDe(tipo)}</span>
                      {tipo}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              </>
            )}

            {/* Situação do DRPS, QPS, AEP e AET da empresa — o mesmo quadro da
                página da inspeção. */}
            <DocumentosEmpresaPainel
              idEmpresa={inspecao.id_empresa}
              className="mt-4 border-t border-gray-100 pt-4"
            />
          </div>
        </section>

        {/* ============================================================
            POR SETOR
        ============================================================ */}
        {ctx.setores.map((setor) => (
          <SetorBlock
            key={setor.id_setor}
            setor={setor}
            cargos={ctx.cargosPorSetor.get(setor.id_setor) ?? []}
            riscosPorTipo={ctx.riscosPorSetor.get(setor.id_setor) ?? new Map()}
            fotos={ctx.fotosPorSetor.get(setor.id_setor) ?? []}
            extintores={ctx.extintoresPorSetor.get(setor.id_setor) ?? []}
            episPorRisco={ctx.episPorRisco}
            perguntasMap={perguntasMap}
            treinamentos={ctx.treinamentosPorSetor.get(setor.id_setor) ?? []}
            maquinas={ctx.maquinasPorSetor.get(setor.id_setor) ?? []}
          />
        ))}

        {/* Riscos sem setor (caso existam) */}
        {(ctx.riscosPorSetor.get("_sem_setor")?.size ?? 0) > 0 && (
          <SetorBlock
            setor={
              {
                id_setor: "_sem_setor",
                id_inspecao: id,
                id_empresa: inspecao.id_empresa,
                setor_ghe: "Riscos sem setor associado",
                descricao: null,
                conformidade: null,
                nao_conformidade: null,
              } as Setor
            }
            cargos={[]}
            riscosPorTipo={ctx.riscosPorSetor.get("_sem_setor") ?? new Map()}
            fotos={[]}
            extintores={[]}
            episPorRisco={ctx.episPorRisco}
            perguntasMap={perguntasMap}
            treinamentos={[]}
            maquinas={[]}
          />
        )}

        {/* Extintores sem setor específico */}
        {ctx.extintoresGerais.length > 0 && (
          <section className="secao-setor border-t border-gray-200 px-8 py-6 md:px-12">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900">
              <Flame className="size-4 text-red-600" />
              Extintores — Geral / sem setor específico
            </h3>
            <ExtintoresGrid extintores={ctx.extintoresGerais} />
          </section>
        )}

        {/* ============================================================
            TREINAMENTOS GERAIS (sem setor específico vinculado)
        ============================================================ */}
        {ctx.treinamentosGerais.length > 0 && (
          <section className="secao-setor border-t border-gray-200 px-8 py-6 md:px-12">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900">
              <GraduationCap className="size-4 text-purple-600" />
              Treinamentos Obrigatórios — Aplicação Geral (
              {ctx.treinamentosGerais.length})
            </h3>
            <TreinamentosGrid treinamentos={ctx.treinamentosGerais} />
          </section>
        )}

        {/* ============================================================
            MÁQUINAS / NR-12 GERAIS (sem setor específico vinculado)
        ============================================================ */}
        {ctx.maquinasGerais.length > 0 && (
          <section className="secao-setor border-t border-gray-200 px-8 py-6 md:px-12">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900">
              <Wrench className="size-4 text-gray-600" />
              Máquinas / NR-12 — Geral / sem setor específico (
              {ctx.maquinasGerais.length})
            </h3>
            <MaquinasGrid maquinas={ctx.maquinasGerais} />
          </section>
        )}

        {/* ============================================================
            FOTOS GERAIS (não associadas a setor)
        ============================================================ */}
        {ctx.fotosGerais.length > 0 && (
          <section className="secao-setor border-t border-gray-200 px-8 py-6 md:px-12">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-900">
              <Camera className="size-4 text-marca-primary" />
              Fotos Gerais
            </h3>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {ctx.fotosGerais.map((f) => (
                <FotoCard key={f.id_foto} foto={f} />
              ))}
            </div>
          </section>
        )}

        {/* ============================================================
            OBSERVAÇÕES + RESPONSÁVEIS + ASSINATURAS
        ============================================================ */}
        <section className="border-t border-gray-200 px-8 py-6 md:px-12">
          {inspecao.observacoes && (
            <div className="mb-6 overflow-hidden rounded-md border-l-4 border-slate-400 bg-slate-50/40">
              <div className="flex items-center gap-2 border-b border-slate-200 bg-white/60 px-3 py-2">
                <span className="text-base">📝</span>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  Observações Gerais
                </h3>
              </div>
              <p className="whitespace-pre-wrap p-3 text-sm text-gray-700">
                {inspecao.observacoes}
              </p>
            </div>
          )}

          {/* PAE — Plano de Ação e Emergência (hierárquico) */}
          {paeContatos.length > 0 && (
            <div className="mb-8 overflow-hidden rounded-md border-l-4 border-red-500 bg-red-50/30">
              <div className="flex items-center gap-2 border-b border-red-200 bg-white/60 px-3 py-2">
                <span className="text-base">🚨</span>
                <h3 className="text-sm font-bold uppercase tracking-wider text-red-700">
                  Plano de Ação e Emergência (PAE)
                </h3>
                <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                  {paeContatos.length} contato(s)
                </span>
              </div>
              <div className="p-3">
                <PaeArvore contatos={paeContatos} />
              </div>
            </div>
          )}

          {responsaveis.length > 0 && (
            <div className="mb-8">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-gray-900">
                <span className="text-base">👥</span>
                Responsáveis
              </h3>
              <table className="w-full text-xs">
                <thead className="bg-gray-100 text-gray-700">
                  <tr>
                    <th className="px-2 py-1.5 text-left font-medium">
                      Técnico SST
                    </th>
                    <th className="px-2 py-1.5 text-left font-medium">
                      Recepcionado por
                    </th>
                    <th className="px-2 py-1.5 text-left font-medium">Cargo</th>
                    <th className="px-2 py-1.5 text-left font-medium">
                      Data/Hora
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {responsaveis.map((r) => (
                    <tr key={r.id_responsavel}>
                      <td className="px-2 py-1.5">
                        {r.tecnico_responsavel ?? "—"}
                      </td>
                      <td className="px-2 py-1.5">
                        {r.recepcionado_por ?? "—"}
                      </td>
                      <td className="px-2 py-1.5">{r.cargo ?? "—"}</td>
                      <td className="px-2 py-1.5">
                        {fmtDataHora(r.data_hora)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Aviso de preenchimento — TELA APENAS (`print:hidden`).
              Pedido do Sanmyo em 25/08: quando o técnico responsável não está
              registrado, o relatório sai sem assinatura de técnico e a inspeção
              conta para quem apenas a lançou no sistema. Em vez de tapar o
              buraco com um nome qualquer, ele fica à mostra para quem está
              fazendo a inspeção. Nunca é impresso: o cliente não vê recado
              interno. */}
          {(responsaveis.length === 0 ||
            !responsaveis[0]?.tecnico_responsavel?.trim()) && (
            <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 print:hidden">
              <strong>Falta o técnico responsável.</strong>{" "}
              {responsaveis.length === 0
                ? "Esta inspeção não tem nenhum responsável cadastrado, então o relatório sai sem a folha de assinaturas."
                : "O campo “Técnico SST” está em branco, então a linha de assinatura sai vazia."}{" "}
              Preencha na aba <strong>Responsáveis</strong> da inspeção — é o que
              faz o seu trabalho ser contado no dashboard.
            </div>
          )}

          {/* Assinaturas */}
          {responsaveis.length > 0 && (
            <div className="grid grid-cols-2 gap-8 pt-12 print:pt-16">
              {responsaveis.slice(0, 1).map((r) => (
                <div key={r.id_responsavel} className="text-center">
                  <div className="border-t-2 border-gray-700 pt-2">
                    {/* Campo vazio fica VAZIO. Até 25/08 havia aqui o nome de
                        uma pessoa cravado no código como reserva, e o relatório
                        imprimia esse nome como se ela tivesse feito a inspeção.
                        Assinatura em branco é erro visível; nome errado, não. */}
                    <p className="min-h-[1.25rem] text-sm font-bold text-gray-900">
                      {r.tecnico_responsavel?.trim() || ""}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-gray-500">
                      Técnico Responsável
                    </p>
                  </div>
                </div>
              ))}
              {responsaveis.slice(0, 1).map((r) => (
                <div key={`emp-${r.id_responsavel}`} className="text-center">
                  <div className="border-t-2 border-gray-700 pt-2">
                    <p className="text-sm font-bold text-gray-900">
                      {r.recepcionado_por ?? "—"}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-gray-500">
                      Responsável da Empresa
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Textos Padrão — editáveis depois do corpo (ordem unificada) */}
          {depoisSst}

          <AssinaturaRelatorio
            nomeResponsavel={inspecao.responsavel ?? undefined}
            dataRelatorio={formatarDataBR(inspecao.data_inspecao) || undefined}
            tabelaNome="inspecoes_relatorio"
            docId={id}
            hideAcoes
          />

          <p className="mt-8 text-center text-[10px] text-gray-400">
            Documento gerado em {fmtDataHora(new Date())} · SST JCN Consultoria
          </p>
        </section>
      </article>
    </div>
  );
}

// =========================================================================
// TREINAMENTOS GRID (compartilhado entre SetorBlock e seção geral)
// =========================================================================

function TreinamentosGrid({ treinamentos }: { treinamentos: TreinamentoNR[] }) {
  return (
    <div className="space-y-1.5">
      {treinamentos.map((t) => (
        <div
          key={t.id_treinamento}
          className="rounded border border-purple-200 bg-purple-50/30 px-3 py-2"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
              {t.nr}
            </span>
            <span className="text-xs font-semibold text-gray-900">{t.titulo}</span>
            {t.carga_horaria && (
              <span className="text-[11px] text-gray-600">· {t.carga_horaria}</span>
            )}
            {t.periodicidade && (
              <span className="text-[11px] text-gray-600">· {t.periodicidade}</span>
            )}
          </div>
          {t.descricao && (
            <p className="mt-0.5 text-[11px] text-gray-700">{t.descricao}</p>
          )}
          {t.observacoes && (
            <p className="mt-0.5 text-[11px] italic text-gray-500">{t.observacoes}</p>
          )}
        </div>
      ))}
    </div>
  );
}

// =========================================================================
// SETOR BLOCK
// =========================================================================

function SetorBlock({
  setor,
  cargos,
  riscosPorTipo,
  fotos,
  extintores,
  episPorRisco,
  perguntasMap,
  treinamentos,
  maquinas,
}: {
  setor: Setor;
  cargos: Cargo[];
  riscosPorTipo: Map<string, Risco[]>;
  fotos: Foto[];
  extintores: Extintor[];
  episPorRisco: Map<string, EpiEpc[]>;
  perguntasMap: Map<string, string>;
  treinamentos: TreinamentoNR[];
  maquinas: InspecaoMaquina[];
}) {
  const isConforme = !setor.nao_conformidade?.trim();
  const iconeDe = useTipoIcone();

  return (
    <section className="secao-setor border-t border-gray-200 px-8 py-6 md:px-12">
      {/* Header do setor */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          className="inline-block size-2.5 rounded-full"
          style={{ backgroundColor: isConforme ? "#16a34a" : "#dc2626" }}
        />
        <h2 className="text-base font-bold uppercase tracking-wide text-gray-900">
          {setor.setor_ghe}
        </h2>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
            isConforme
              ? "border-green-300 bg-green-50 text-green-700"
              : "border-red-300 bg-red-50 text-red-700"
          }`}
        >
          {isConforme ? (
            <>
              <CheckCircle2 className="size-3" />
              Conforme
            </>
          ) : (
            <>
              <AlertCircle className="size-3" />
              Não Conforme
            </>
          )}
        </span>
      </div>

      {/* Descrição + conformidades */}
      {(setor.descricao || setor.conformidade || setor.nao_conformidade) && (
        <div className="mb-3 space-y-1 text-sm">
          {setor.descricao && (
            <p>
              <strong className="text-gray-700">Descrição do ambiente:</strong>{" "}
              <span className="text-gray-700">{setor.descricao}</span>
            </p>
          )}
          {setor.conformidade && (
            <p className="rounded border-l-2 border-green-400 bg-green-50/50 px-2 py-1 text-xs text-green-800">
              <strong>Conformidades:</strong> {setor.conformidade}
            </p>
          )}
          {setor.nao_conformidade && (
            <p className="rounded border-l-2 border-red-400 bg-red-50/50 px-2 py-1 text-xs text-red-800">
              <strong>Não conformidades:</strong> {setor.nao_conformidade}
            </p>
          )}
        </div>
      )}

      {/* Registro fotográfico */}
      {fotos.length > 0 && (
        <div className="mb-3">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-900">
            <Camera className="size-3.5 text-marca-primary" />
            Registro Fotográfico ({fotos.length})
          </h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {fotos.map((f) => (
              <FotoCard key={f.id_foto} foto={f} />
            ))}
          </div>
        </div>
      )}

      {/* Extintores do setor — NR-23 */}
      {extintores.length > 0 && (
        <div className="mb-3">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-900">
            <Flame className="size-3.5 text-red-600" />
            Extintores de Incêndio — NR-23 ({extintores.length})
          </h3>
          <ExtintoresGrid extintores={extintores} />
        </div>
      )}

      {/* Cargos do setor */}
      {cargos.length > 0 && (
        <div className="mb-4">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-900">
            <Briefcase className="size-3.5 text-marca-primary" />
            Cargos do setor ({cargos.length})
          </h3>
          <div className="space-y-1.5">
            {cargos.map((c) => (
              <div
                key={c.id_cargo}
                className="rounded border border-gray-200 bg-white px-3 py-1.5 text-xs"
              >
                <p className="font-bold uppercase text-gray-900">{c.cargo}</p>
                {c.descricao && (
                  <p className="mt-0.5 text-gray-700">{c.descricao}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Riscos identificados */}
      {riscosPorTipo.size > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-gray-900">
            <AlertTriangle className="size-3.5 text-amber-warning" />
            Riscos Identificados (
            {Array.from(riscosPorTipo.values()).reduce(
              (acc, arr) => acc + arr.length,
              0
            )}
            )
          </h3>
          <div className="space-y-3">
            {Array.from(riscosPorTipo.entries()).map(([tipo, lista]) => (
              <div key={tipo}>
                {/* Header do tipo */}
                <div className="mb-1.5 flex items-center justify-between border-b border-gray-200 pb-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-700">
                    {iconeDe(tipo)} {tipo}
                  </p>
                  <p className="text-[10px] text-gray-500">
                    {lista.length}{" "}
                    {lista.length === 1 ? "item" : "itens"}
                  </p>
                </div>
                {/* Cards de risco */}
                <div className="space-y-2">
                  {lista.map((r) => (
                    <RiscoCard
                      key={r.id_risco}
                      risco={r}
                      epis={episPorRisco.get(r.id_risco) ?? []}
                      perguntasMap={perguntasMap}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Treinamentos obrigatórios do setor */}
      {treinamentos.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-900">
            <GraduationCap className="size-3.5 text-purple-600" />
            Treinamentos Obrigatórios ({treinamentos.length})
          </h3>
          <TreinamentosGrid treinamentos={treinamentos} />
        </div>
      )}

      {/* Máquinas / NR-12 do setor */}
      {maquinas.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-900">
            <Wrench className="size-3.5 text-gray-600" />
            Máquinas / NR-12 ({maquinas.length})
          </h3>
          <MaquinasGrid maquinas={maquinas} />
        </div>
      )}
    </section>
  );
}

// Textos padrão NHO-08 — usados quando a chave não está em perguntas_tipo_risco
const QUIM_LABELS_DEFAULT: Record<string, string> = {
  quim_q1: "Durante o uso normal, gera vapores, gases, névoas ou aerodispersóides perceptíveis?",
  quim_q2: "O ambiente possui ventilação adequada (natural e/ou mecânica)?",
  quim_q3: "Processo é manual, sem pulverização/atomização/pressurização?",
  quim_q4: "Produto é utilizado diluído?",
  quim_q5: "Há queixas de cheiro forte, mal-estar, ardência ocular ou desconforto respiratório?",
  quim_q6: "Produto é aquecido ou submetido a processo que aumente sua volatilização?",
  uso_processo: "Como o produto é utilizado no processo?",
};

// =========================================================================
// RISCO CARD (estilo PDF Chabra)
// =========================================================================

function RiscoCard({ risco, epis, perguntasMap }: { risco: Risco; epis: EpiEpc[]; perguntasMap: Map<string, string> }) {
  const nivel = (risco.nivel_risco ?? "Baixo") as NivelRisco;
  const cfg = NIVEL_CONFIG[nivel] ?? NIVEL_CONFIG.Baixo;
  const isIapat = risco.tipo_risco.startsWith("IAPAT");

  // Perguntas quim_q1-q6: usa texto real do banco via perguntasMap
  const perguntasQuim: Array<[string, string]> = [];
  if (risco.tipo_risco === "Químico") {
    for (let i = 1; i <= 6; i++) {
      const chave = `quim_q${i}`;
      const v = risco[chave as keyof Risco] as string | null;
      if (v) {
        const label = perguntasMap.get(chave) ?? QUIM_LABELS_DEFAULT[chave] ?? chave;
        perguntasQuim.push([label, v]);
      }
    }
    if (risco.uso_processo) {
      const label = perguntasMap.get("uso_processo") ?? QUIM_LABELS_DEFAULT["uso_processo"];
      perguntasQuim.push([label, risco.uso_processo]);
    }
  }

  // Respostas customizadas (V3): usa texto real do banco via perguntasMap
  const respostasCustom = risco.respostas_custom ?? {};

  /**
   * Detalhes específicos de Físico e Químico — o bloco "Detalhes — Físico" /
   * "Detalhes — Químico" do modal de risco. Só existiam na versão PGR: aqui o
   * relatório imprimia "Precisa medição" e engolia todo o resto, então quem
   * mediu a temperatura de uma câmara fria não via a medição no documento
   * entregue. Mesmos rótulos e mesma ordem do PGR, para os dois documentos não
   * divergirem. `uso_processo` fica de fora de propósito: já sai na
   * pré-classificação NHO-08 acima.
   */
  const detalhesTipo: Array<[string, string]> = [];
  if (risco.tipo_risco === "Físico" || risco.tipo_risco === "Químico") {
    if (risco.fisico_necessita_medicao)
      detalhesTipo.push([
        "Precisa medição",
        risco.fisico_necessita_medicao === "Sim"
          ? "Adicionar ao plano de ação"
          : risco.fisico_necessita_medicao,
      ]);
  }
  if (risco.tipo_risco === "Físico") {
    if (risco.fisico_qual_medicao)
      detalhesTipo.push(["Qual medição", risco.fisico_qual_medicao]);
    if (risco.fisico_motivo_medicao)
      detalhesTipo.push(["Motivo", risco.fisico_motivo_medicao]);
    if (risco.concentracao_exposicao)
      detalhesTipo.push(["Concentração / Nível medido", risco.concentracao_exposicao]);
    if (risco.limite_tolerancia)
      detalhesTipo.push(["Limite de Tolerância (LT)", risco.limite_tolerancia]);
    if (risco.insalubridade)
      detalhesTipo.push(["Insalubridade (NR-15)", risco.insalubridade]);
  }
  if (risco.tipo_risco === "Químico") {
    if (risco.numero_cas) detalhesTipo.push(["Número CAS", risco.numero_cas]);
    if (risco.via_absorcao)
      detalhesTipo.push(["Via de absorção", risco.via_absorcao]);
    if (risco.concentracao_exposicao)
      detalhesTipo.push(["Concentração / Exposição", risco.concentracao_exposicao]);
    if (risco.periculosidade)
      detalhesTipo.push(["Periculosidade (NR-16)", risco.periculosidade]);
  }

  return (
    <div
      className="risco-card relative overflow-hidden rounded-lg border bg-white"
      style={{
        borderColor: cfg.borda,
        borderLeftWidth: 4,
        borderLeftColor: cfg.cor,
      }}
    >
      {/* Header com agente + nível */}
      <div className="flex items-start justify-between gap-2 border-b border-gray-100 bg-gray-50/50 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-alert">
            Risco
          </p>
          <p className="text-sm font-semibold text-gray-900">
            {risco.agente ?? "—"}
          </p>
        </div>
        <NivelBadge nivel={nivel} />
      </div>

      <div className="space-y-1.5 px-3 py-2">
        {/* Fonte geradora — V6: pode ser lista (JSON) ou texto legado */}
        {(() => {
          const fontes = parseMedidas(risco.fonte_geradora);
          if (fontes.length === 0) return null;
          return (
            <p className="rounded border-l-4 border-amber-warning bg-amber-50/40 px-2 py-1 text-xs">
              <strong className="text-amber-warning">
                ⚡ FONTE GERADORA{fontes.length > 1 ? "S" : ""}:
              </strong>{" "}
              <span className="text-gray-800">{fontes.join("; ")}</span>
            </p>
          );
        })()}

        {/* Grid principal de avaliação */}
        {!isIapat && (
          <div className="flex items-start gap-3">
          <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1 text-[11px] md:grid-cols-4">
            <Campo label="Probabilidade" valor={risco.probabilidade} />
            <Campo label="Severidade" valor={risco.severidade} />
            <Campo label="Meio de Propagação" valor={risco.meio_propagacao?.join(", ")} />
            <Campo label="Situação" valor={risco.situacao} />
            <Campo label="Tempo de Exposição" valor={risco.tempo_exposicao} />
            <Campo
              label="Técnica Utilizada"
              valor={risco.tecnica_utilizada}
            />
            {/* Em branco: o risco não tem campo de forma do agente. Era "Poeira"
                fixo, herdado do PDF de referência, e saía em todo Químico. */}
            {risco.tipo_risco === "Químico" && (
              <Campo label="Forma do agente" valor={null} />
            )}
          </div>
          {/* 0.3.332 (pedido do usuário): risco trazido da AEP/AET com nível Trivial ou Baixo não deve entrar no PGR. */}
          {laudoForaDoPgr(risco) && (
            <div className="w-44 shrink-0 rounded-md border border-gray-400 bg-gray-100 px-2 py-1.5 text-[11px] leading-tight text-gray-800">
              <p className="font-bold uppercase tracking-wide text-gray-900">Não entra no PGR</p>
              <p className="mt-0.5">Risco da {risco.origem} classificado como {nivel}.</p>
            </div>
          )}
          </div>
        )}

        {/* IAPAT: pontuação + características */}
        {isIapat && (
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] md:grid-cols-3">
            <Campo label="Probabilidade" valor={risco.probabilidade} />
            <Campo label="Severidade" valor={risco.severidade} />
            <Campo label="Pontuação IAPAT" valor={risco.pontuacao_iapat} />
          </div>
        )}

        {/* Detalhes específicos por tipo */}
        {risco.tipo_risco === "Biológico" && risco.tipo_agente_biologico && (
          <Campo
            label="Tipo de agente biológico"
            valor={risco.tipo_agente_biologico}
          />
        )}
        {risco.tipo_risco === "Ergonômico" && risco.fator_ergonomico && (
          <Campo label="Fator ergonômico" valor={risco.fator_ergonomico} />
        )}
        {risco.tipo_risco === "Psicossocial" && risco.fator_psicossocial && (
          <Campo label="Fator psicossocial" valor={risco.fator_psicossocial} />
        )}

        {/* v379 (0.3.348): descrição, danos, evidências, sugestões e ações (vêm da AEP; editáveis no risco). */}
        {(risco.descricao_risco || risco.danos_saude) && (
          <div className="space-y-0.5 text-[11px]">
            {risco.descricao_risco && (
              <p>
                <strong className="text-gray-700">Descrição do risco:</strong> <span className="text-gray-800">{risco.descricao_risco}</span>
              </p>
            )}
            {risco.danos_saude && (
              <p>
                <strong className="text-gray-700">Danos à saúde:</strong> <span className="text-gray-800">{risco.danos_saude}</span>
              </p>
            )}
          </div>
        )}
        {(
          [
            ["Evidências", risco.evidencias],
            ["Sugestões iniciais", risco.sugestoes_iniciais],
            ["Ações", risco.acoes_risco],
          ] as const
        ).map(([rotulo, raw]) => {
          const itens = parseMedidas(raw);
          if (itens.length === 0) return null;
          return (
            <p key={rotulo} className="text-[11px]">
              <strong className="text-gray-700">{rotulo}:</strong> <span className="text-gray-800">{itens.join("; ")}</span>
            </p>
          );
        })}

        {/* Detalhes — Físico / Químico */}
        {detalhesTipo.length > 0 && (
          <div className="rounded border border-gray-200 bg-gray-50 p-2">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-700">
              Detalhes — {risco.tipo_risco}
            </p>
            <ul className="space-y-0.5 text-[11px]">
              {detalhesTipo.map(([rotulo, valor]) => (
                <li key={rotulo} className="flex gap-2">
                  <span className="text-gray-400">▸</span>
                  <span className="shrink-0 text-gray-700">{rotulo}</span>
                  <strong className="ml-auto text-right text-gray-900">{valor}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Pré-classificação NHO-08 (químico) */}
        {perguntasQuim.length > 0 && (
          <div className="rounded border border-gray-200 bg-gray-50 p-2">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-700">
              Pré-classificação NHO-08 ({perguntasQuim.length} perguntas)
            </p>
            <ul className="space-y-0.5 text-[11px]">
              {perguntasQuim.map(([q, a]) => (
                <li key={q} className="flex gap-2">
                  <span className="text-gray-400">▸</span>
                  <span className="flex-1 text-gray-700">{q}</span>
                  <strong className="shrink-0 text-gray-900">{a}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Respostas customizadas (V3) */}
        {Object.keys(respostasCustom).length > 0 && (
          <div className="rounded border border-gray-200 bg-gray-50 p-2">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-700">
              Perguntas ({Object.keys(respostasCustom).length})
            </p>
            <ul className="space-y-0.5 text-[11px]">
              {Object.entries(respostasCustom).map(([k, v]) => (
                <li key={k} className="flex gap-2">
                  <span className="text-gray-400">▸</span>
                  <span className="flex-1 text-gray-700">
                    {perguntasMap.get(k) ?? QUIM_LABELS_DEFAULT[k] ?? k}
                  </span>
                  <strong className="shrink-0 text-gray-900">{String(v)}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Foto FDS química */}
        {risco.foto_quim_url && (
          <button
            type="button"
            onClick={() => abrirMidiaAssinada(risco.foto_quim_url)}
            title="Clique para ampliar"
            className="block cursor-pointer print:cursor-default"
          >
            <StorageImg
              stored={risco.foto_quim_url}
              alt="FDS"
              className="max-h-24 rounded border border-gray-200 hover:opacity-80"
            />
          </button>
        )}

        {/* Medidas adotadas */}
        <div className="rounded border-l-4 border-green-400 bg-green-50/40 px-2 py-1 text-[11px]">
          <p className="font-bold text-green-700">✓ MEDIDAS JÁ ADOTADAS</p>
          <ListaMedidasRelatorio
            raw={risco.medidas_adotadas}
            fallback="Nenhuma"
          />
        </div>

        {/* Medidas a adotar */}
        <div className="rounded border-l-4 border-amber-warning bg-amber-50/40 px-2 py-1 text-[11px]">
          <p className="font-bold text-amber-warning">
            ⚠ MEDIDAS A SEREM ADOTADAS
          </p>
          <ListaMedidasRelatorio
            raw={risco.medidas_recomendadas}
            fallback="Monitoramento do risco e implementação de controle"
          />
        </div>

        {/* EPIs */}
        {epis.length > 0 && (
          <div className="rounded border border-gray-200 bg-white px-2 py-1.5 text-[11px]">
            <p className="mb-1 flex items-center gap-1 font-bold text-gray-700">
              <ShieldCheck className="size-3 text-marca-primary" />
              EPIs vinculados a este risco ({epis.length})
            </p>
            <ul className="space-y-2">
              {epis.map((e) => (
                <li key={e.id_protecao}>
                  <div className="flex items-start gap-2">
                    <span className="w-[90px] shrink-0 leading-tight text-gray-500">
                      {e.recomendado === "Sim" || !e.recomendado
                        ? "RECOMENDADO"
                        : "—"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900">
                        {e.tipo} — {e.descricao || "não especificado"}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        CA: {e.ca || "não informado"}
                      </p>
                    </div>
                  </div>
                  {e.fotos_urls && e.fotos_urls.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {e.fotos_urls.map((url, i) => (
                        <span
                          key={i}
                          onClick={() => abrirMidiaAssinada(url)}
                          className="cursor-pointer print:cursor-default"
                        >
                          <StorageImg
                            stored={e.fotos_storage_paths?.[i] || url}
                            alt={`${e.tipo} foto ${i + 1}`}
                            className="h-16 w-16 rounded border border-gray-200 object-cover hover:opacity-80"
                          />
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Observações */}
        {risco.observacoes_risco && (
          <p className="text-[11px] italic text-gray-600">
            Obs.: {risco.observacoes_risco}
          </p>
        )}
      </div>
    </div>
  );
}

// =========================================================================
// MÁQUINAS / NR-12 — grid de cards (read-only, print-friendly)
// =========================================================================

const MAQ_SAFETY: { key: keyof InspecaoMaquina; label: string }[] = [
  { key: "protecao_fixa", label: "Proteção fixa" },
  { key: "protecao_movel", label: "Proteção móvel" },
  { key: "intertravamento", label: "Intertravamento" },
  { key: "botao_emergencia", label: "Botão emergência" },
  { key: "sistema_bloqueio", label: "Sistema de bloqueio/LOTO" },
  { key: "possui_manual", label: "Manual do fabricante" },
  { key: "aterramento", label: "Aterramento elétrico" },
  { key: "sinalizacao", label: "Sinalização de segurança" },
];

const GRAU_MAQ: Record<string, { label: string; cls: string }> = {
  BAIXO: { label: "Baixo", cls: "border-green-200 bg-green-100 text-green-800" },
  MEDIO: { label: "Médio", cls: "border-amber-200 bg-amber-100 text-amber-800" },
  ALTO: { label: "Alto", cls: "border-orange-200 bg-orange-100 text-orange-800" },
  CRITICO: { label: "Crítico", cls: "border-red-200 bg-red-100 text-red-800" },
};

function MaqSafetyIcon({ val }: { val: boolean | null }) {
  if (val === true) return <CheckCircle2 className="size-3.5 text-green-600" />;
  if (val === false) return <XCircle className="size-3.5 text-red-500" />;
  return <span className="inline-block size-3.5 text-center text-gray-300">—</span>;
}

function MaquinasGrid({ maquinas }: { maquinas: InspecaoMaquina[] }) {
  return (
    <div className="space-y-2">
      {maquinas.map((m) => {
        const grau = m.grau_risco ? GRAU_MAQ[m.grau_risco] : null;
        const temIdent =
          m.marca || m.modelo || m.numero_serie || m.tag || m.potencia || m.tensao || m.ano_fabricacao;
        return (
          <div
            key={m.id_maquina_inspecao}
            className="maquina-card rounded-lg border border-gray-200 bg-white p-3 text-[11px]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Wrench className="size-4 shrink-0 text-gray-500" />
              <span className="text-sm font-semibold text-gray-900">{m.nome}</span>
              {m.tipo && <span className="text-xs text-gray-500">{m.tipo}</span>}
              {grau && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${grau.cls}`}
                >
                  Grau {grau.label}
                </span>
              )}
              {m.necessita_adequacao_nr12 && (
                <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                  Necessita adequação NR-12
                </span>
              )}
            </div>

            {temIdent && (
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-gray-500">
                {m.marca && <span>Marca: {m.marca}</span>}
                {m.modelo && <span>Modelo: {m.modelo}</span>}
                {m.numero_serie && <span>N/S: {m.numero_serie}</span>}
                {m.tag && <span>TAG: {m.tag}</span>}
                {m.ano_fabricacao && <span>Ano: {m.ano_fabricacao}</span>}
                {m.potencia && <span>Potência: {m.potencia}</span>}
                {m.tensao && <span>Tensão: {m.tensao}</span>}
              </div>
            )}

            {/* Itens de segurança NR-12 */}
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
              {MAQ_SAFETY.map(({ key, label }) => (
                <span key={key} className="flex items-center gap-1 text-[10px] text-gray-500">
                  <MaqSafetyIcon val={m[key] as boolean | null} />
                  {label}
                </span>
              ))}
            </div>

            {m.foto_urls.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {/* 0.3.408 (pedido do usuário): clicar na foto da máquina abre a imagem inteira, como nas outras fotos. */}
                {m.foto_urls.map((url, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => abrirMidiaAssinada(m.foto_storage_paths?.[i] || url)}
                    title="Clique para ampliar"
                    className="cursor-pointer print:cursor-default"
                  >
                    <StorageImg
                      stored={m.foto_storage_paths?.[i] || url}
                      alt={`${m.nome} foto ${i + 1}`}
                      className="h-16 w-16 rounded border border-gray-200 object-cover hover:opacity-80"
                    />
                  </button>
                ))}
              </div>
            )}

            {m.observacoes && (
              <p className="mt-1.5 italic text-gray-600">Obs.: {m.observacoes}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// =========================================================================
// AUXILIARES
// =========================================================================

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-xs text-gray-500">{label}</span>
      <p className="text-sm text-gray-900">{value}</p>
    </div>
  );
}

function CardNumero({
  label,
  valor,
  cor,
  bg,
  destacado,
}: {
  label: string;
  valor: number;
  cor: string;
  bg: string;
  destacado?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-3 text-center ${
        destacado ? "shadow-md" : ""
      }`}
      style={{
        backgroundColor: bg,
        borderColor: destacado ? bg : "var(--border-app)",
      }}
    >
      <p
        className="text-2xl font-bold leading-none"
        style={{ color: cor }}
      >
        {valor}
      </p>
      <p
        className="mt-1 text-[10px] font-bold uppercase tracking-wider"
        style={{ color: cor, opacity: 0.85 }}
      >
        {label}
      </p>
    </div>
  );
}

function Campo({
  label,
  valor,
}: {
  label: string;
  valor: string | null | undefined;
}) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
        {label}
      </p>
      <p className="text-gray-800">{valor ?? "—"}</p>
    </div>
  );
}

function FotoCard({ foto }: { foto: Foto }) {
  return (
    <div
      className="cursor-pointer overflow-hidden rounded border border-gray-200 hover:ring-2 hover:ring-marca-primary print:cursor-default print:ring-0"
      onClick={() => abrirMidiaAssinada(foto.arquivo_foto)}
      title="Clique para ampliar"
    >
      <StorageImg
        stored={foto.storage_path || foto.arquivo_foto}
        alt={foto.legenda ?? foto.categoria}
        className="aspect-square w-full object-cover"
      />
      {foto.legenda && (
        <p className="truncate p-1 text-[10px] text-gray-700">{foto.legenda}</p>
      )}
    </div>
  );
}

/** Renderiza medidas (JSON array ou texto livre legado) com bullets se >1. */
function ListaMedidasRelatorio({
  raw,
  fallback,
}: {
  raw: string | null | undefined;
  fallback: string;
}) {
  const items = parseMedidas(raw);
  if (items.length === 0) {
    return <p className="text-gray-700">{fallback}</p>;
  }
  if (items.length === 1) {
    return <p className="text-gray-700">{items[0]}</p>;
  }
  return (
    <ul className="ml-3 list-disc space-y-0.5 text-gray-700">
      {items.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
}

// =============================================================
// EXTINTORES — grid de cards com foto 2×2 centralizada
// =============================================================

function ExtintoresGrid({ extintores }: { extintores: Extintor[] }) {
  return (
    <div className="space-y-2">
      {extintores.map((e) => {
        // v158: situacao + causas no lugar do antigo `status` de texto livre.
        const situacaoCor = corSituacaoExtintor(e.situacao, e.nao_conformidades);
        const critico = extintorCritico(e.situacao, e.nao_conformidades);
        const temFotos = e.fotos_urls && e.fotos_urls.length > 0;

        return (
          <div
            key={e.id_extintor}
            className={`rounded-lg border bg-white px-3 py-2.5 text-[11px] ${critico ? "border-red-300" : "border-gray-200"}`}
          >
            <div className={`flex gap-3 ${temFotos ? "items-start" : "items-center"}`}>
              {/* Ícone */}
              <div className={`shrink-0 rounded p-1.5 ${critico ? "bg-red-100 text-red-700" : "bg-red-50 text-red-600"}`}>
                <Flame className="size-4" />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="font-semibold text-gray-900">{e.tipo_agente}</p>
                  {e.capacidade && (
                    <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700">
                      {e.capacidade}
                    </span>
                  )}
                  {e.numero_identificacao && (
                    <span className="text-gray-500">Nº {e.numero_identificacao}</span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-gray-600">
                  {e.localizacao && <span>📍 {e.localizacao}</span>}
                  {e.data_validade && (
                    <span>
                      Validade:{" "}
                      {new Date(e.data_validade + "T00:00:00").toLocaleDateString("pt-BR")}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${situacaoCor}`}>
                    {rotuloSituacao(e.situacao)}
                  </span>
                  {(e.nao_conformidades ?? []).map((c) => (
                    <span
                      key={c}
                      className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] ${
                        causaCritica(c)
                          ? "border-red-300 bg-red-50 text-red-700"
                          : "border-amber-300 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {c}
                    </span>
                  ))}
                </div>
                {e.observacoes && (
                  <p className="mt-1 text-gray-600 italic">{e.observacoes}</p>
                )}
              </div>

              {/* Fotos 2×2 centralizadas */}
              {temFotos && (
                <div className="shrink-0">
                  <div className="grid grid-cols-2 gap-1">
                    {e.fotos_urls!.slice(0, 4).map((url, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => abrirMidiaAssinada(e.fotos_storage_paths?.[i] || url)}
                        title="Clique para ampliar"
                        className="cursor-pointer print:cursor-default"
                      >
                        <StorageImg
                          stored={e.fotos_storage_paths?.[i] || url}
                          alt={`Extintor foto ${i + 1}`}
                          className="h-[60px] w-[60px] rounded border border-gray-200 object-cover hover:opacity-80"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =============================================================
// PAE — árvore hierárquica de contatos (print-friendly)
// =============================================================

function PaeArvore({ contatos }: { contatos: PaeContato[] }) {
  const childrenOf = new Map<string | null, PaeContato[]>();
  for (const c of contatos) {
    const key = c.id_parent ?? null;
    const arr = childrenOf.get(key) ?? [];
    arr.push(c);
    childrenOf.set(key, arr);
  }

  // Flatten da árvore em ordem (DFS) preservando o nível pra mostrar
  // a hierarquia através de indent na coluna Nome.
  const linhas: Array<{ contato: PaeContato; nivel: number }> = [];
  function visitar(parent: string | null, nivel: number) {
    const filhos = childrenOf.get(parent) ?? [];
    for (const c of filhos) {
      linhas.push({ contato: c, nivel });
      visitar(c.id_contato, nivel + 1);
    }
  }
  visitar(null, 0);

  return (
    <table className="w-full border-collapse overflow-hidden rounded-md border border-gray-200 bg-white text-sm">
      <thead className="bg-red-50 text-red-800">
        <tr>
          <th className="border-b border-red-200 px-3 py-2 text-center text-xs font-bold uppercase tracking-wider">
            Nome
          </th>
          <th className="border-b border-red-200 px-3 py-2 text-center text-xs font-bold uppercase tracking-wider">
            Cargo
          </th>
          <th className="border-b border-red-200 px-3 py-2 text-center text-xs font-bold uppercase tracking-wider">
            Telefone
          </th>
        </tr>
      </thead>
      <tbody>
        {linhas.map(({ contato, nivel }) => {
          const indent = Math.min(nivel, 6) * 12;
          return (
            <tr
              key={contato.id_contato}
              className="border-b border-gray-100 last:border-b-0"
            >
              <td className="px-3 py-2 text-center align-middle">
                <span
                  className="inline-flex items-center gap-1.5 font-semibold text-gray-900"
                  style={{ paddingLeft: indent }}
                >
                  {nivel > 0 && (
                    <span className="text-red-400">└─</span>
                  )}
                  {contato.nome}
                </span>
              </td>
              <td className="px-3 py-2 text-center align-middle text-gray-700">
                {contato.cargo ?? "—"}
              </td>
              <td className="px-3 py-2 text-center align-middle">
                {contato.telefone ? (
                  <span className="inline-flex items-center gap-1 font-mono text-gray-800">
                    <span className="text-[10px]">📞</span>
                    {contato.telefone}
                  </span>
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
