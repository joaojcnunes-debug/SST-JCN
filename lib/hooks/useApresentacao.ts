"use client";

import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAssociacoesEmpresas, useContasDoPainel, useInspecoesConcluidas, useReaberturas, useTecnicosDeCampo } from "@/lib/hooks/useDashboardFontes";
import { useCicloDocumentos } from "@/lib/hooks/useCicloDocumentos";
import { useAcoes } from "@/lib/hooks/useAcoes";
import { useDocumentosConcluidos } from "@/lib/hooks/useDocumentosConcluidos";
import { useTempoDocumentos } from "@/lib/hooks/useDocumentoSessoes";
import { useTempoCampo } from "@/lib/hooks/useCampoSessoes";
import { useInspecoesPainel } from "@/lib/hooks/useInspecoesPainel";
import { useUnidadeDaEmpresa } from "@/lib/hooks/useFiltroUnidadeDashboard";
import { useLaudosValidade } from "@/lib/hooks/useLaudosValidade";
import { useAcoesPulso } from "@/lib/hooks/useAcoesPulso";
import { useUltimoAcidenteAfastamento } from "@/lib/hooks/useUltimoAcidenteAfastamento";
import { eventosDeAssociacao } from "@/lib/dashboard/associacoes-empresas";
import { mesAbsSP } from "@/lib/dashboard/mes";
import { contarSaude } from "@/lib/visao-geral/saude";
import type { EntradaResumo } from "@/lib/apresentacao/resumo";
import type { EntradaSecoes } from "@/lib/apresentacao/secoes";
import type { EntradaE3 } from "@/lib/apresentacao/secoesE3";
import { MAX_MESES } from "@/lib/apresentacao/periodo";

/** Histórico de sessões carregado: o maior período (24 meses) + o mesmo período do ano anterior. */
const MESES_SESSOES = MAX_MESES + 12;

/**
 * Os dados da Apresentação: as MESMAS consultas (e chaves de cache) do /dashboard e do /inicio, recortadas pela unidade
 * como o /dashboard recorta (empresa → unidade). Pulso e dias sem acidente ficam na carteira toda, como no Início.
 */
export function useApresentacao(unidade: string) {
  const qc = useQueryClient();
  const insp = useInspecoesConcluidas();
  const tec = useTecnicosDeCampo();
  const contas = useContasDoPainel();
  const docs = useDocumentosConcluidos();
  const assoc = useAssociacoesEmpresas();
  const tempoDoc = useTempoDocumentos(MESES_SESSOES);
  const tempoCampo = useTempoCampo(MESES_SESSOES);
  const painel = useInspecoesPainel();
  const mapaUnidade = useUnidadeDaEmpresa();
  const laudos = useLaudosValidade();
  const acoes = useAcoesPulso();
  const acidente = useUltimoAcidenteAfastamento();
  // E2: reabertas (Campo) e ciclo do documento (Tempo). Não seguram a página: as seções mostram "carregando".
  const reab = useReaberturas("inspecao");
  const ciclo = useCicloDocumentos();
  // E3: ações 5W2H (status e prioridade), a mesma consulta da lista de Ações.
  const listaAcoes = useAcoes();

  const consultas = [insp, tec, contas, docs, assoc, tempoDoc, tempoCampo, painel, mapaUnidade, laudos, acoes, acidente];
  const carregando = consultas.some((q) => q.isLoading) || (!!unidade && !mapaUnidade.data);
  const erro = consultas.find((q) => q.error)?.error ?? null;
  const atualizando = consultas.some((q) => q.isFetching) || reab.isFetching || ciclo.isFetching || listaAcoes.isFetching;
  const atualizadoEm = Math.max(...consultas.map((q) => q.dataUpdatedAt || 0));

  const dados = useMemo(() => {
    if (carregando) return null;
    const naUnidade = (id: string | null | undefined) => !unidade || (!!id && mapaUnidade.data?.get(id) === unidade);
    const docsTempo = (tempoDoc.data?.docs ?? []).filter((d) => naUnidade(d.id_empresa));
    const idsDocTempo = new Set(docsTempo.map((d) => d.id_inspecao));
    const painelU = (painel.data ?? []).filter((i) => naUnidade(i.id_empresa));
    const associados = new Map<string, string[]>();
    for (const i of painelU) {
      const nomes = (i.inspecao_associados ?? []).map((a) => (a.nome ?? "").trim()).filter(Boolean);
      if (nomes.length) associados.set(i.id_inspecao, nomes);
    }
    const listaContas = contas.data ?? [];
    const docsAssocU = assoc.data ? assoc.data.docs.filter((d) => naUnidade(d.id_empresa)) : [];
    const entrada: Omit<EntradaResumo, "faixa" | "comparar" | "colaborador" | "mesAtual" | "hoje" | "agora"> &
      Omit<EntradaSecoes, "faixa" | "colaborador" | "agora" | "inspecoes" | "opcoes" | "documentos" | "eventosAssociacao" | "sessoesDocumento" | "sessoesCampo" | "painel"> &
      Pick<EntradaE3, "acoes" | "laudos"> = {
      inspecoes: (insp.data ?? []).filter((r) => naUnidade(r.id_empresa)),
      opcoes: { tecnicosDeCampo: tec.data ?? new Map(), cadastro: listaContas.map((c) => c.nome), contas: listaContas },
      documentos: (docs.data ?? []).filter((r) => naUnidade(r.id_empresa)),
      eventosAssociacao: assoc.data ? eventosDeAssociacao(assoc.data.assoc, assoc.data.assuncoes, docsAssocU, mesAbsSP) : [],
      sessoesDocumento: (tempoDoc.data?.sessoes ?? []).filter((s) => idsDocTempo.has(s.id_inspecao)),
      sessoesCampo: (tempoCampo.data ?? []).filter((s) => !s.inspecoes || naUnidade(s.inspecoes.id_empresa)),
      painel: painelU,
      associados,
      saude: laudos.data ? contarSaude(laudos.data, new Date()) : null,
      acoesPulso: acoes.data ?? null,
      ultimoAcidente: acidente.data,
      docsTempo,
      associacoesDoc: assoc.data?.assoc ?? [],
      reaberturas: reab.data ?? null,
      ciclo: ciclo.data ? ciclo.data.filter((c) => naUnidade(c.id_empresa)) : null,
      acoes: listaAcoes.data ? listaAcoes.data.filter((a) => naUnidade(a.id_empresa)) : null,
      // Saúde e radar: toda a carteira, como a tela Início.
      laudos: laudos.data ?? null,
    };
    return entrada;
  }, [carregando, unidade, mapaUnidade.data, tempoDoc.data, painel.data, contas.data, assoc.data, insp.data, tec.data, docs.data, tempoCampo.data, laudos.data, acoes.data, acidente.data, reab.data, ciclo.data, listaAcoes.data]);

  /** Nomes para o filtro de colaborador: contas ativas do painel (as mesmas que o dashboard usa para os nomes). */
  const colaboradores = useMemo(
    () => [...new Set((contas.data ?? []).filter((c) => c.ativo).map((c) => c.nome))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [contas.data],
  );

  function atualizar() {
    for (const q of [...consultas, reab, listaAcoes]) void q.refetch();
    void qc.invalidateQueries({ queryKey: ["home-stats"] });
  }

  return { dados, carregando, erro, atualizando, atualizadoEm: atualizadoEm > 0 ? atualizadoEm : null, colaboradores, atualizar };
}
