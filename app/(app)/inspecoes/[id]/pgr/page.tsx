"use client";

import React, { use, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Shield, BadgeCheck, Download, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { baixarPdfAssinado } from "@/lib/pdf/baixar-assinado";
import { usePdfAssinado } from "@/lib/hooks/usePdfsGerados";
import BotaoAssinarPdf from "@/components/ui/BotaoAssinarPdf";
import AssinaturaRelatorio from "@/components/ui/AssinaturaRelatorio";
import BotaoGerarPdf from "@/components/ui/BotaoGerarPdf";
import TextosPadraoPrint from "@/components/textos-padrao/TextosPadraoPrint";
import { useTextosPadrao } from "@/lib/hooks/useTextosPadrao";
import { montarValoresEmpresa, formatarDataBR, substituirVariaveisTexto } from "@/lib/textos-padrao/variaveis";
import { useInspecao } from "@/lib/hooks/useInspecao";
import { useEmpresa } from "@/lib/hooks/useEmpresas";
import EmpresaInfoPanel from "@/components/empresas/EmpresaInfoPanel";
import { useConfiguracoes } from "@/lib/hooks/useConfiguracoes";
import { usePerguntasTexto } from "@/lib/hooks/usePerguntasTexto";
import LoadingSkeleton from "@/components/ui/LoadingSkeleton";
import AguardandoInicio, { useAguardandoInicio } from "@/components/inspecoes/AguardandoInicio";
import StorageImg from "@/components/ui/StorageImg";
import NivelBadge from "@/components/riscos/NivelBadge";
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
import { NIVEIS_RISCO, NIVEL_CONFIG } from "@/lib/constants";
import type { EpiEpc, NivelRisco, PaeContato } from "@/lib/supabase/types";

interface Props {
  params: Promise<{ id: string }>;
}

export default function PgrPage({ params }: Props) {
  const { id } = use(params);
  const { data, isLoading } = useInspecao(id);
  const { data: empresa } = useEmpresa(data?.inspecao?.id_empresa);
  const { data: configs } = useConfiguracoes();
  const { data: perguntasTexto } = usePerguntasTexto();

  const setorMap = useMemo(
    () => new Map((data?.setores ?? []).map((s) => [s.id_setor, s])),
    [data]
  );
  const cargoMap = useMemo(
    () => new Map((data?.cargos ?? []).map((c) => [c.id_cargo, c])),
    [data]
  );

  const episPorRisco = useMemo(() => {
    const m = new Map<string, EpiEpc[]>();
    for (const e of data?.epis ?? []) {
      const arr = m.get(e.id_risco) ?? [];
      arr.push(e);
      m.set(e.id_risco, arr);
    }
    return m;
  }, [data]);

  // Inventário ordenado por Setor → Cargo → Tipo de Risco.
  const inventario = useMemo(() => {
    return [...(data?.riscos ?? [])].sort((a, b) => {
      const sA = a.id_setor ? setorMap.get(a.id_setor)?.setor_ghe ?? "" : "";
      const sB = b.id_setor ? setorMap.get(b.id_setor)?.setor_ghe ?? "" : "";
      if (sA !== sB) return sA.localeCompare(sB);
      const cA = a.id_cargo ? cargoMap.get(a.id_cargo)?.cargo ?? "" : "";
      const cB = b.id_cargo ? cargoMap.get(b.id_cargo)?.cargo ?? "" : "";
      if (cA !== cB) return cA.localeCompare(cB);
      return a.tipo_risco.localeCompare(b.tipo_risco);
    });
  }, [data, setorMap, cargoMap]);

  const contagem = useMemo(() => {
    const acc: Record<string, number> = {
      Trivial: 0,
      Baixo: 0,
      Moderado: 0,
      Alto: 0,
      "Muito Alto": 0,
    };
    for (const r of data?.riscos ?? []) {
      const n = r.nivel_risco ?? "Baixo";
      acc[n] = (acc[n] ?? 0) + 1;
    }
    return acc;
  }, [data]);

  // Plano de Ação: apenas riscos com medidas recomendadas.
  const planoAcao = useMemo(
    () =>
      inventario.filter((r) => parseMedidas(r.medidas_recomendadas).length > 0),
    [inventario]
  );

  const { pdfAssinado, recarregar } = usePdfAssinado("inspecoes_pgr", id);
  const { data: capitulosSst = [] } = useTextosPadrao("sst");
  const [baixando, setBaixando] = useState(false);

  async function handleBaixarPdf() {
    if (!pdfAssinado) return;
    setBaixando(true);
    try {
      await baixarPdfAssinado(pdfAssinado.pdf_path, "relatorio-assinado.pdf");
    } catch { toast.error("Erro ao baixar o PDF."); }
    finally { setBaixando(false); }
  }

  // 30/10: associado só abre o documento com a própria sessão de tempo aberta (supervisor/admin abrem direto).
  const inicio = useAguardandoInicio(id, data?.inspecao.elaboracao_status, data?.inspecao.elaboracao_responsavel);

  if (isLoading || inicio.carregando) return <LoadingSkeleton rows={10} />;
  if (!data) return null;
  if (inicio.aguardando) return <AguardandoInicio idInspecao={id} empresa={empresa?.nome_empresa} jaTrabalhou={inicio.jaTrabalhou} />;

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
  // relatório (sst_corpo), conforme a ordem. Sem seções do sistema, mantém o legado.
  const temFixosSst = capitulosSst.some((c) => c.tipo === "fixo");
  const ordemCorpoSst = capitulosSst.find((c) => c.slug_fixo === "sst_corpo")?.ordem ?? 2000;
  // Blocos ativos exceto o próprio corpo (sst_corpo é o conteúdo desta página).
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

  return (
    <div className="space-y-4">
      {/* Toolbar (não imprime) */}
      <div className="no-print flex items-center justify-between">
        <Link
          href={`/inspecoes/${id}`}
          className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="size-4" /> Voltar ao editor
        </Link>
        <div className="flex gap-2">
          <Link
            href={`/inspecoes/${id}/relatorio`}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Relatório resumido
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
            <BotaoAssinarPdf defaultSignatoryName={inspecao.responsavel ?? undefined} tabelaNome="inspecoes_pgr" docId={id} onAssinado={recarregar} />
          )}
          <BotaoGerarPdf
            tabelaNome="inspecoes_pgr"
            docId={id}
            className="inline-flex items-center gap-2 rounded-md bg-marca-primary px-4 py-2 text-sm font-semibold text-white hover:bg-marca-accent"
          />
        </div>
      </div>

      {/* Dados da empresa (não imprime) */}
      <div className="no-print">
        <EmpresaInfoPanel
          empresa={empresa ?? null}
          className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
        />
      </div>

      {/* CSS de impressão paisagem A4 */}
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 1cm; }
          body { font-size: 9pt; }
          .pgr-table { font-size: 8pt; }
          .pgr-table th, .pgr-table td { padding: 4px 6px !important; }
        }
      `}</style>

      {antesSst}

      <article className="space-y-5 rounded-xl border border-gray-200 bg-white p-6 print:border-0 print:p-0 print:shadow-none">
        {/* HEADER PGR */}
        <header className="flex items-start justify-between gap-3 border-b-2 border-marca-primary pb-3">
          <div className="flex items-start gap-3">
            {configs?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={configs.logo_url}
                alt="Logo"
                className="max-h-16 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex size-14 items-center justify-center rounded-xl bg-marca-primary text-white">
                <Shield className="size-7" />
              </div>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-marca-primary">
                PGR — Programa de Gerenciamento de Riscos
              </p>
              <p className="text-xs text-gray-500">
                Inventário de Riscos Ocupacionais (NR-01 / GRO)
              </p>
              <h1 className="mt-1 text-xl font-bold text-gray-900">
                {empresa?.nome_empresa ?? "—"}
              </h1>
              <p className="text-xs text-gray-600">
                {empresa?.razao_social && <>{empresa.razao_social} · </>}
                {[
                  empresa?.cnpj && `CNPJ: ${formatCNPJ(empresa.cnpj)}`,
                  empresa?.cpf && `CPF: ${formatCPF(empresa.cpf)}`,
                  empresa?.cei && `CEI: ${formatCEI(empresa.cei)}`,
                  empresa?.caepf && `CAEPF: ${formatCAEPF(empresa.caepf)}`,
                  empresa?.cno && `CNO: ${formatCNO(empresa.cno)}`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Sem identificador cadastrado"}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-gray-700">
            <p>
              <span className="text-gray-500">Documento:</span>{" "}
              <span className="font-mono">{inspecao.id_inspecao}</span>
            </p>
            <p>
              <span className="text-gray-500">Revisão:</span>{" "}
              <strong>{inspecao.revisao}</strong>
            </p>
            <p>
              <span className="text-gray-500">Data:</span>{" "}
              {fmtData(inspecao.data_inspecao)}
            </p>
            <p>
              <span className="text-gray-500">Status:</span> {inspecao.status}
            </p>
          </div>
        </header>

        {/* RESUMO POR NÍVEL */}
        <section className="print-avoid-break">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-700">
            1. Resumo Quantitativo
          </h2>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {NIVEIS_RISCO.map((n) => (
              <div
                key={n}
                className="rounded-md border p-2 text-center"
                style={{
                  borderColor: NIVEL_CONFIG[n].borda,
                  backgroundColor: NIVEL_CONFIG[n].bg,
                }}
              >
                <p
                  className="text-[10px] font-medium uppercase"
                  style={{ color: NIVEL_CONFIG[n].cor }}
                >
                  {n}
                </p>
                <p
                  className="text-2xl font-bold"
                  style={{ color: NIVEL_CONFIG[n].cor }}
                >
                  {contagem[n] ?? 0}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-600">
            Total: <strong>{inventario.length}</strong> riscos identificados em{" "}
            <strong>{data.setores.length}</strong> setor(es) e{" "}
            <strong>{data.cargos.length}</strong> cargo(s).
          </p>
        </section>

        {/* INVENTÁRIO DE RISCOS — tabelão NR-01 */}
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-700">
            2. Inventário de Riscos
          </h2>
          {inventario.length === 0 ? (
            <p className="rounded-md border border-dashed border-gray-300 bg-gray-50 p-4 text-center text-sm text-gray-500">
              Nenhum risco registrado neste inventário.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-300">
              <table className="pgr-table w-full text-xs">
                <thead className="bg-marca-primary text-white">
                  <tr>
                    <Th>Setor / GHE</Th>
                    <Th>Cargo / Função</Th>
                    <Th>Tipo</Th>
                    <Th>Perigo / Agente</Th>
                    <Th>Fonte Geradora</Th>
                    <Th>Tempo Exp.</Th>
                    <Th>Meio</Th>
                    <Th>Téc.</Th>
                    <Th>Probab.</Th>
                    <Th>Severid.</Th>
                    <Th>Nível</Th>
                    <Th>Medidas Existentes</Th>
                    <Th>EPIs / EPCs</Th>
                    <Th>Medidas Recomendadas</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {inventario.map((r, idx) => {
                    const setor = r.id_setor ? setorMap.get(r.id_setor) : null;
                    const cargo = r.id_cargo ? cargoMap.get(r.id_cargo) : null;
                    const eps = episPorRisco.get(r.id_risco) ?? [];
                    return (
                      <tr
                        key={r.id_risco}
                        className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                      >
                        <Td className="font-medium">
                          {setor?.setor_ghe ?? "—"}
                        </Td>
                        <Td>{cargo?.cargo ?? "—"}</Td>
                        <Td>{r.tipo_risco}</Td>
                        <Td className="font-medium">{r.agente ?? "—"}</Td>
                        <Td>{parseMedidas(r.fonte_geradora).join("; ") || "—"}</Td>
                        <Td>{r.tempo_exposicao ?? "—"}</Td>
                        <Td>{r.meio_propagacao?.join(", ") ?? "—"}</Td>
                        <Td>{r.tecnica_utilizada ?? "—"}</Td>
                        <Td>{r.probabilidade ?? "—"}</Td>
                        <Td>{r.severidade ?? "—"}</Td>
                        <Td>
                          <NivelBadge
                            nivel={(r.nivel_risco as NivelRisco) ?? "Baixo"}
                          />
                        </Td>
                        <Td>
                          <ListaMedidas raw={r.medidas_adotadas} />
                        </Td>
                        <Td>
                          {eps.length === 0 ? (
                            "—"
                          ) : (
                            <ul className="list-disc pl-3">
                              {eps.map((e) => (
                                <li key={e.id_protecao}>
                                  <strong>{e.tipo}</strong> · {e.descricao}
                                  {e.ca && <> · CA {e.ca}</>}
                                </li>
                              ))}
                            </ul>
                          )}
                        </Td>
                        <Td>
                          <ListaMedidas raw={r.medidas_recomendadas} />
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* DETALHAMENTO POR RISCO (campos específicos + perguntas custom) */}
        {inventario.length > 0 && (
          <section className="print-break">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-700">
              3. Detalhamento Adicional por Risco
            </h2>
            <div className="space-y-2">
              {inventario.map((r) => {
                const setor = r.id_setor ? setorMap.get(r.id_setor) : null;
                const cargo = r.id_cargo ? cargoMap.get(r.id_cargo) : null;
                // Filtra campos específicos não vazios.
                const detalhes: Array<[string, string]> = [];
                if (r.tipo_risco === "Físico") {
                  if (r.fisico_necessita_medicao)
                    detalhes.push([
                      "Necessita medição",
                      r.fisico_necessita_medicao,
                    ]);
                  if (r.fisico_qual_medicao)
                    detalhes.push(["Qual medição", r.fisico_qual_medicao]);
                  if (r.fisico_motivo_medicao)
                    detalhes.push(["Motivo", r.fisico_motivo_medicao]);
                  if (r.concentracao_exposicao)
                    detalhes.push([
                      "Concentração / Nível medido",
                      r.concentracao_exposicao,
                    ]);
                  if (r.limite_tolerancia)
                    detalhes.push(["LT", r.limite_tolerancia]);
                  if (r.insalubridade)
                    detalhes.push(["Insalubridade", r.insalubridade]);
                }
                if (r.tipo_risco === "Químico") {
                  if (r.numero_cas)
                    detalhes.push(["Número CAS", r.numero_cas]);
                  if (r.via_absorcao)
                    detalhes.push(["Via de absorção", r.via_absorcao]);
                  if (r.uso_processo)
                    detalhes.push(["Uso / Processo", r.uso_processo]);
                  if (r.periculosidade)
                    detalhes.push(["Periculosidade", r.periculosidade]);
                  for (let i = 1; i <= 6; i++) {
                    const k = `quim_q${i}` as keyof typeof r;
                    const v = r[k];
                    if (v) detalhes.push([`Q${i}`, String(v)]);
                  }
                }
                if (r.tipo_risco === "Biológico" && r.tipo_agente_biologico)
                  detalhes.push(["Agente biológico", r.tipo_agente_biologico]);
                if (r.tipo_risco === "Ergonômico" && r.fator_ergonomico)
                  detalhes.push(["Fator ergonômico", r.fator_ergonomico]);
                if (r.tipo_risco === "Psicossocial" && r.fator_psicossocial)
                  detalhes.push(["Fator psicossocial", r.fator_psicossocial]);
                if (r.tipo_risco.startsWith("IAPAT") && r.pontuacao_iapat)
                  detalhes.push(["Pontuação IAPAT", r.pontuacao_iapat]);
                // v379 (0.3.348): os campos do inventário da AEP.
                if (r.descricao_risco) detalhes.push(["Descrição do risco", r.descricao_risco]);
                if (r.danos_saude) detalhes.push(["Danos à saúde", r.danos_saude]);
                for (const [rotulo, raw] of [["Evidências", r.evidencias], ["Sugestões iniciais", r.sugestoes_iniciais], ["Ações", r.acoes_risco]] as const) {
                  const itens = parseMedidas(raw);
                  if (itens.length) detalhes.push([rotulo, itens.join("; ")]);
                }

                // V3: respostas customizadas (perguntas configuráveis pelo Admin).
                // Rótulo = texto da pergunta (0.3.229; antes saía a chave interna).
                const customs = r.respostas_custom ?? {};
                for (const [k, v] of Object.entries(customs)) {
                  if (v) detalhes.push([perguntasTexto?.get(k) ?? k, String(v)]);
                }

                if (
                  detalhes.length === 0 &&
                  !r.observacoes_risco &&
                  !r.foto_quim_url
                )
                  return null;

                return (
                  <div
                    key={r.id_risco}
                    className="rounded-md border border-gray-200 bg-white p-2.5 print-avoid-break"
                  >
                    <p className="mb-1.5 text-xs font-semibold text-gray-900">
                      {r.tipo_risco} · {r.agente ?? "—"}{" "}
                      <span className="font-normal text-gray-500">
                        ({setor?.setor_ghe ?? "—"}
                        {cargo && ` · ${cargo.cargo}`})
                      </span>
                    </p>
                    {detalhes.length > 0 && (
                      <dl className="grid gap-x-3 gap-y-0.5 text-xs sm:grid-cols-2">
                        {detalhes.map(([k, v]) => (
                          <div key={k}>
                            <span className="text-gray-500">{k}:</span>{" "}
                            <span className="text-gray-800">{v}</span>
                          </div>
                        ))}
                      </dl>
                    )}
                    {r.foto_quim_url && (
                      <StorageImg
                        stored={r.foto_quim_url}
                        alt="FDS"
                        className="mt-1.5 max-h-24 rounded border border-gray-200"
                      />
                    )}
                    {r.observacoes_risco && (
                      <p className="mt-1.5 text-xs italic text-gray-600">
                        Obs.: {r.observacoes_risco}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* PLANO DE AÇÃO */}
        <section className="print-avoid-break">
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-700">
            4. Plano de Ação (Medidas Recomendadas)
          </h2>
          {planoAcao.length === 0 ? (
            <p className="rounded-md border border-dashed border-gray-300 bg-gray-50 p-3 text-center text-xs text-gray-500">
              Nenhuma medida recomendada cadastrada.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-300">
              <table className="w-full text-xs">
                <thead className="bg-amber-50 text-amber-900">
                  <tr>
                    <Th className="text-amber-900">Setor</Th>
                    <Th className="text-amber-900">Cargo</Th>
                    <Th className="text-amber-900">Risco</Th>
                    <Th className="text-amber-900">Nível</Th>
                    <Th className="text-amber-900">Medida Recomendada</Th>
                    <Th className="text-amber-900">Status</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {planoAcao.map((r, idx) => (
                    <tr
                      key={r.id_risco}
                      className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                    >
                      <Td>
                        {r.id_setor
                          ? setorMap.get(r.id_setor)?.setor_ghe ?? "—"
                          : "—"}
                      </Td>
                      <Td>
                        {r.id_cargo
                          ? cargoMap.get(r.id_cargo)?.cargo ?? "—"
                          : "—"}
                      </Td>
                      <Td className="font-medium">
                        {r.tipo_risco} · {r.agente ?? "—"}
                      </Td>
                      <Td>
                        <NivelBadge
                          nivel={(r.nivel_risco as NivelRisco) ?? "Baixo"}
                        />
                      </Td>
                      <Td>
                        <ListaMedidas raw={r.medidas_recomendadas} />
                      </Td>
                      <Td>{r.situacao ?? "Pendente"}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* RESPONSÁVEIS */}
        {responsaveis.length > 0 && (
          <section className="print-avoid-break">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-700">
              5. Responsáveis
            </h2>
            <table className="w-full text-xs">
              <thead className="bg-gray-100 text-gray-700">
                <tr>
                  <Th>Técnico SST</Th>
                  <Th>Recepcionado por</Th>
                  <Th>Cargo</Th>
                  <Th>Data/Hora</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {responsaveis.map((r) => (
                  <tr key={r.id_responsavel}>
                    <Td>{r.tecnico_responsavel ?? "—"}</Td>
                    <Td>{r.recepcionado_por ?? "—"}</Td>
                    <Td>{r.cargo ?? "—"}</Td>
                    <Td>{fmtDataHora(r.data_hora)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* PAE — Plano de Ação e Emergência */}
        {paeContatos.length > 0 && (
          <section className="print-avoid-break">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-700">
              6. Plano de Ação e Emergência (PAE)
            </h2>
            <PaeArvorePgr contatos={paeContatos} />
          </section>
        )}

        {/* OBSERVAÇÕES */}
        {inspecao.observacoes && (
          <section className="print-avoid-break">
            <h2 className="mb-1.5 text-sm font-bold uppercase tracking-wider text-gray-700">
              7. Observações Gerais
            </h2>
            <p className="whitespace-pre-wrap text-xs text-gray-700">
              {inspecao.observacoes}
            </p>
          </section>
        )}

        {depoisSst}

        <AssinaturaRelatorio tabelaNome="inspecoes_pgr" docId={id} hideAcoes />

        {/* RODAPÉ */}
        <footer className="border-t border-gray-200 pt-2 text-center text-[10px] text-gray-500 print-avoid-break">
          Documento gerado em {fmtDataHora(new Date())} pelo SST JCN Consultoria
          · NR-01 / GRO · Inventário de Riscos
        </footer>
      </article>
    </div>
  );
}

function Th({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wider ${
        className ?? ""
      }`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`px-2 py-1.5 align-top text-gray-700 ${className ?? ""}`}>
      {children}
    </td>
  );
}

/** Renderiza medidas (JSON array ou texto livre legado) como lista bullets. */
function ListaMedidas({ raw }: { raw: string | null | undefined }) {
  const items = parseMedidas(raw);
  if (items.length === 0) return <>—</>;
  if (items.length === 1) return <>{items[0]}</>;
  return (
    <ul className="list-disc pl-3">
      {items.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
}

// =============================================================
// PAE — árvore hierárquica de contatos (compacta pro PGR)
// =============================================================

function PaeArvorePgr({ contatos }: { contatos: PaeContato[] }) {
  const childrenOf = new Map<string | null, PaeContato[]>();
  for (const c of contatos) {
    const key = c.id_parent ?? null;
    const arr = childrenOf.get(key) ?? [];
    arr.push(c);
    childrenOf.set(key, arr);
  }
  const raizes = childrenOf.get(null) ?? [];
  return (
    <ul className="space-y-1 text-xs">
      {raizes.map((r) => (
        <PaeNoPgr
          key={r.id_contato}
          contato={r}
          childrenOf={childrenOf}
          nivel={0}
        />
      ))}
    </ul>
  );
}

function PaeNoPgr({
  contato,
  childrenOf,
  nivel,
}: {
  contato: PaeContato;
  childrenOf: Map<string | null, PaeContato[]>;
  nivel: number;
}) {
  const filhos = childrenOf.get(contato.id_contato) ?? [];
  const indent = Math.min(nivel, 6) * 14;
  return (
    <li>
      <div
        className="flex flex-wrap items-baseline gap-x-2 border-b border-gray-100 py-0.5"
        style={{ marginLeft: indent }}
      >
        <span className="font-semibold">{contato.nome}</span>
        {contato.cargo && (
          <span className="text-gray-600">— {contato.cargo}</span>
        )}
        {contato.telefone && (
          <span className="ml-auto font-mono text-[10px]">
            {contato.telefone}
          </span>
        )}
      </div>
      {filhos.length > 0 && (
        <ul className="space-y-1">
          {filhos.map((f) => (
            <PaeNoPgr
              key={f.id_contato}
              contato={f}
              childrenOf={childrenOf}
              nivel={nivel + 1}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
