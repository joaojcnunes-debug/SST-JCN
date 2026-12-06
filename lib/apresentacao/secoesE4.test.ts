import { test } from "node:test";
import assert from "node:assert/strict";
import {
  conquistasDoPeriodo,
  mesDoPeriodoRef,
  montarConquistas,
  montarRecordes,
  montarTecnicos,
  periodoRefDoMes,
  type Conquista,
  type EntradaE4,
} from "./secoesE4";
import type { IndicadoresSeguranca } from "@/lib/indicadores/tipos";
import type { LaudoValidadeItem } from "@/lib/hooks/useLaudosValidade";
import type { SessaoDocumento } from "@/lib/inspecoes/sessoes";

const mes = (a: number, m: number) => a * 12 + (m - 1);
const NOV = { ini: mes(2026, 11), fim: mes(2026, 11) };

const insp = (id: string, conclusao: string, extra: Record<string, unknown> = {}) => ({
  id_inspecao: id,
  status: "CONCLUIDA",
  data_inspecao: conclusao.slice(0, 10),
  concluida_em: conclusao,
  primeira_conclusao_em: conclusao,
  created_at: "2026-01-01T12:00:00Z",
  tipo_criacao: "BRANCO",
  responsavel: "Ana Souza",
  id_empresa: "E1",
  ...extra,
});
const doc = (dia: string, adm = "Carla") => ({ status: "CONCLUIDA", elaboracao_concluida_em: `${dia}T15:00:00Z`, elaboracao_responsavel: adm });
const ciclo = (id: string, dia: string, prazo: string | null) => ({
  id_inspecao: id,
  id_empresa: "E1",
  status: "CONCLUIDA",
  primeira_conclusao_em: null,
  elaboracao_iniciada_em: null,
  elaboracao_concluida_em: `${dia}T15:00:00Z`,
  elaboracao_responsavel: "Carla",
  prazo,
});
const sessao = (id: string, inspecao: string, inicio: string, horas: number): SessaoDocumento => {
  const fim = new Date(Date.parse(inicio) + horas * 3_600_000).toISOString();
  return { id_sessao: id, id_inspecao: inspecao, id_usuario: "Carla", nome: "Carla", inicio, ultima_atividade: fim, fim, motivo_fim: "CONCLUIDO", fechada_auto: false };
};
const laudo = (data_validade: string | null) => ({ tipo: "PGR", tabela: "x", idCol: "id", id: "1", empresaNome: "E", dataDoc: null, data_validade, href: "/" }) as unknown as LaudoValidadeItem;

function entrada(over: Partial<EntradaE4> = {}): EntradaE4 {
  return {
    faixa: NOV,
    comparar: "anterior",
    colaborador: "",
    hoje: "2026-12-05",
    mesAtual: mes(2026, 12),
    agora: Date.parse("2026-12-05T15:00:00Z"),
    inspecoes: [
      insp("s1", "2026-09-10T15:00:00Z"),
      insp("o1", "2026-10-10T15:00:00Z"),
      insp("n1", "2026-11-03T15:00:00Z", { id_empresa: "E2" }),
      insp("n2", "2026-11-04T15:00:00Z", { tipo_criacao: "REVISAO", responsavel: "Bruno Lima" }),
      insp("n3", "2026-11-05T15:00:00Z", { id_empresa: "E3", responsavel: "Bruno Lima" }),
      insp("n4", "2026-11-06T15:00:00Z", { responsavel: "Bruno Lima" }),
    ],
    opcoes: {},
    documentos: [doc("2026-10-15"), doc("2026-11-10"), doc("2026-11-11"), doc("2026-11-12", "Dani")],
    eventosAssociacao: [],
    sessoesDocumento: [
      sessao("a", "n1", "2026-11-09T12:00:00Z", 2),
      sessao("b", "n2", "2026-11-10T12:00:00Z", 1),
      sessao("c", "n3", "2026-11-11T12:00:00Z", 3),
    ],
    sessoesCampo: [],
    painel: [],
    associados: new Map(),
    ferramentas: null,
    acoes: [],
    ciclo: [ciclo("n1", "2026-11-10", "2026-11-10"), ciclo("n2", "2026-11-11", "2026-11-20"), ciclo("n3", "2026-11-12", "2026-11-15"), ciclo("o1", "2026-10-15", "2026-10-01")],
    laudos: [laudo("2027-02-01"), laudo(null)],
    docsTempo: ["n1", "n2", "n3"].map((id, k) => ({ id_inspecao: id, id_empresa: "E1", empresa: "E", complexidade: "MEDIA", elaboracao_status: "CONCLUIDO", elaboracao_concluida_em: `2026-11-1${k}T15:00:00Z` })),
    ultimoAcidente: "2026-08-01",
    conquistas: [],
    unidade: "",
    ...over,
  };
}

test("periodo_ref ↔ mês absoluto", () => {
  assert.equal(mesDoPeriodoRef("2026-11-01"), NOV.fim);
  assert.equal(periodoRefDoMes(NOV.fim), "2026-11-01");
  assert.equal(periodoRefDoMes(mes(2027, 1)), "2027-01-01");
});

test("Recordes: melhor mês (inspeções + documentos), recordes do histórico e destaques do período", () => {
  const r = montarRecordes(entrada());
  assert.equal(r.meses.length, 12);
  assert.deepEqual([r.melhorMes!.mes, r.melhorMes!.inspecoes, r.melhorMes!.documentos, r.melhorMes!.total], ["Nov/26", 4, 3, 7]);
  assert.equal(r.meses.filter((m) => m.melhor).length, 1);
  const por = Object.fromEntries(r.recordes.map((x) => [x.chave, x]));
  assert.deepEqual([por.inspecoes.valor, por.inspecoes.mes, por.inspecoes.noPeriodo, por.inspecoes.bateuAnterior], [4, "Nov/26", true, true]);
  assert.equal(por.documentos.valor, 3);
  // 3 documentos em novembro com 2h, 1h, 3h → média 2h
  assert.deepEqual([por.tempo_documento.valor, por.tempo_documento.casos], [2, 3]);
  // prazos de novembro: no dia, antes, antes → 100%; outubro (1 só, atrasado) não conta
  assert.deepEqual([por.no_prazo.valor, por.no_prazo.casos], [100, 3]);
  assert.deepEqual(r.destaques.tecnico, { nome: "Bruno Lima", novas: 2 });
  assert.deepEqual(r.destaques.adm, { nome: "Carla", total: 2 });
  assert.equal(r.reducaoPendencias, null);

  const vazio = montarRecordes(entrada({ inspecoes: [], documentos: [], ciclo: [], docsTempo: [] }));
  assert.equal(vazio.melhorMes, null);
  assert.ok(vazio.recordes.every((x) => x.valor == null));
  assert.deepEqual(vazio.destaques, { tecnico: null, adm: null });
});

test("Recordes: menos de 3 documentos no mês não viram recorde de tempo/prazo", () => {
  const r = montarRecordes(entrada({ ciclo: [ciclo("n1", "2026-11-10", "2026-11-10")], docsTempo: [] }));
  const por = Object.fromEntries(r.recordes.map((x) => [x.chave, x]));
  assert.equal(por.tempo_documento.valor, null);
  assert.equal(por.no_prazo.valor, null);
});

test("Conquistas automáticas: recorde, 100% no prazo, sem vencidos, dias sem acidente, empresas novas", () => {
  const e = entrada();
  const c = montarConquistas(e, montarRecordes(e));
  const chaves = c.automaticas.map((a) => a.chave);
  assert.ok(chaves.includes("recorde_inspecoes"));
  assert.ok(chaves.includes("recorde_documentos"));
  assert.ok(chaves.includes("prazo_100"));
  assert.ok(chaves.includes("sem_vencidos"));
  assert.equal(c.automaticas.find((a) => a.chave === "dias_sem_acidente")!.titulo, "Mais de 90 dias sem acidente com afastamento");
  // E2 e E3 tiveram a 1ª inspeção em novembro; E1 já vinha de setembro
  assert.equal(c.automaticas.find((a) => a.chave === "empresas_novas")!.titulo, "2 empresas novas atendidas");
  assert.ok(!chaves.some((k) => k.startsWith("marco_")));

  // Sem acidente registrado: não inventa dias; com documento vencido: não é conquista
  const sem = montarConquistas(entrada({ ultimoAcidente: null, laudos: [laudo("2026-11-01")] }), montarRecordes(e));
  assert.ok(!sem.automaticas.some((a) => a.chave === "dias_sem_acidente" || a.chave === "sem_vencidos"));

  // Marco do ano
  const muitas = Array.from({ length: 510 }, (_, i) => insp(`m${i}`, "2026-06-10T15:00:00Z"));
  const m = entrada({ inspecoes: muitas });
  assert.equal(montarConquistas(m, montarRecordes(m)).automaticas.find((a) => a.chave === "marco_inspecoes")!.titulo, "Mais de 500 inspeções concluídas em 2026");
});

test("Conquistas manuais: do período, do tipo e da unidade (sem unidade vale para todas)", () => {
  const c = (id: string, periodo_ref: string, unidade_id: string | null, tipo: Conquista["tipo"] = "CONQUISTA"): Conquista => ({ id, periodo_ref, unidade_id, tipo, titulo: id, descricao: null, criado_por: null, criado_em: "2026-12-01T00:00:00Z" });
  const lista = [c("a", "2026-11-01", null), c("b", "2026-11-01", "U1"), c("c", "2026-11-01", "U2"), c("d", "2026-10-01", null), c("e", "2026-11-01", null, "PROXIMOS_PASSOS")];
  assert.deepEqual(conquistasDoPeriodo(lista, "CONQUISTA", NOV, "")!.map((x) => x.id), ["a", "b", "c"]);
  assert.deepEqual(conquistasDoPeriodo(lista, "CONQUISTA", NOV, "U1")!.map((x) => x.id), ["a", "b"]);
  assert.deepEqual(conquistasDoPeriodo(lista, "PROXIMOS_PASSOS", NOV, "")!.map((x) => x.id), ["e"]);
  assert.equal(conquistasDoPeriodo(null, "CONQUISTA", NOV, ""), null);
});

test("Indicadores técnicos: só os blocos com dado; status por ferramenta", () => {
  assert.equal(montarTecnicos({ ferramentas: null, colaborador: "" }), null);
  const f = {
    hoje: { nc_vencidas: 1 },
    atual: {
      modulos: {
        nao_conformidade: { total: 5, concluidos: 2, taxa_conclusao: 40 },
        aep: { total: 0, concluidos: 0, taxa_conclusao: null },
        drps: { total: 2, concluidos: 1, taxa_conclusao: 50 },
        qps: null,
        investigacao_acidente: null,
      },
      top_riscos: [{ agente: "Ruído", qtd: 4 }],
      nao_conformidade: { ncs: 5, tratadas: 2, por_criticidade: { Alta: 3, Baixa: 2 }, dias_medio_tratativa: null, top_nrs: [] },
      ergonomia: { aep: 0, setores_avaliados: 0, aeps_com_indicacao_aet: 0, aiha: null, aet_concluidas: 0, aet_pendentes: 0 },
      apreciacao: { laudos: 0, maquinas: 0, nao_conformes_por_categoria: {} },
      analise_quimicos: null,
      epi: { entregas: 3, assinadas: 2, sem_assinatura: 1, trocas_previstas_vencidas: null },
      acidentes: null,
    },
  } as unknown as IndicadoresSeguranca;
  const t = montarTecnicos({ ferramentas: f, colaborador: "" })!;
  assert.deepEqual(t.blocos.map((b) => b.chave), ["riscos", "nc", "psicossocial", "epi"]);
  assert.deepEqual(t.blocos.find((b) => b.chave === "nc")!.numeros, [{ rotulo: "Abertas", valor: 3 }, { rotulo: "Tratadas", valor: 2 }]);
  assert.deepEqual(t.status, [
    { ferramenta: "Não Conformidades", concluidos: 2, andamento: 3 },
    { ferramenta: "DRPS", concluidos: 1, andamento: 1 },
  ]);
});
