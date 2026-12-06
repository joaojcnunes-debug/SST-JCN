import { test } from "node:test";
import assert from "node:assert/strict";
import { itensAbertos, montarAtrasos, montarEvolucao, montarPendencias, type EntradaE3 } from "./secoesE3";
import { situacaoPorColaborador } from "@/lib/dashboard/colaboradores";
import { contarSaude } from "@/lib/visao-geral/saude";
import { mesAbsSP } from "@/lib/dashboard/mes";
import type { IndicadoresSeguranca } from "@/lib/indicadores/tipos";
import type { LaudoValidadeItem } from "@/lib/hooks/useLaudosValidade";

const mes = (a: number, m: number) => a * 12 + (m - 1);
const NOV = { ini: mes(2026, 11), fim: mes(2026, 11) };

const insp = (id: string, extra: Record<string, unknown> = {}) => ({
  id_inspecao: id,
  status: "EM_ANDAMENTO",
  data_inspecao: "2026-11-01",
  concluida_em: null,
  primeira_conclusao_em: null,
  created_at: "2026-11-01T12:00:00Z",
  tipo_criacao: "BRANCO",
  responsavel: "Ana Souza",
  situacao_documento: null,
  dias_espera: 5,
  prioridade_efetiva: null,
  prazo: null,
  elaboracao_responsavel: null,
  ...extra,
});

const laudo = (data_validade: string | null): LaudoValidadeItem =>
  ({ tipo: "PGR", tabela: "x", idCol: "id", id: "1", empresaNome: "E", dataDoc: null, data_validade, href: "/" }) as unknown as LaudoValidadeItem;

function entrada(over: Partial<EntradaE3> = {}): EntradaE3 {
  return {
    faixa: NOV,
    comparar: "anterior",
    colaborador: "",
    hoje: "2026-12-05",
    mesAtual: mes(2026, 12),
    agora: Date.parse("2026-12-05T15:00:00Z"),
    inspecoes: [
      { id_inspecao: "c1", status: "CONCLUIDA", data_inspecao: "2026-11-10", concluida_em: "2026-11-10T15:00:00Z", primeira_conclusao_em: "2026-11-10T15:00:00Z", created_at: "2026-11-01T12:00:00Z", tipo_criacao: "BRANCO", responsavel: "Ana Souza" },
      { id_inspecao: "c2", status: "CONCLUIDA", data_inspecao: "2026-10-10", concluida_em: "2026-10-10T15:00:00Z", primeira_conclusao_em: "2026-10-10T15:00:00Z", created_at: "2026-10-01T12:00:00Z", tipo_criacao: "BRANCO", responsavel: "Ana Souza" },
      { id_inspecao: "c3", status: "CONCLUIDA", data_inspecao: "2026-09-10", concluida_em: "2026-09-10T15:00:00Z", primeira_conclusao_em: "2026-09-10T15:00:00Z", created_at: "2026-09-01T12:00:00Z", tipo_criacao: "BRANCO", responsavel: "Ana Souza" },
    ],
    opcoes: {},
    documentos: [],
    eventosAssociacao: [],
    sessoesDocumento: [],
    sessoesCampo: [],
    painel: [
      insp("a", { dias_espera: 3 }),
      insp("b", { dias_espera: 45, prioridade_efetiva: "CRITICA", prazo: "2026-12-01" }),
      insp("c", { status: "CONCLUIDA", situacao_documento: "ATRIBUIDO", dias_espera: 10 }),
      insp("d", { status: "CONCLUIDA", situacao_documento: "EM_ELABORACAO", elaboracao_responsavel: "Carla", dias_espera: 70 }),
      insp("e", { status: "DELETADA" }),
    ],
    associados: new Map([["c", ["Carla"]]]),
    ferramentas: {
      acesso: {},
      hoje: { modulos: { inspecoes: { pendentes: 2, atrasados: 1 }, nao_conformidade: { pendentes: 3, atrasados: 2 }, acoes_5w2h: { pendentes: 1, atrasados: 1 } } },
    } as unknown as IndicadoresSeguranca,
    acoes: [
      { status: "Pendente", prioridade: "Alta", when_prazo: "2026-12-01", who_responsavel: "Ana Souza" },
      { status: "Em Andamento", prioridade: "Critica", when_prazo: "2027-01-01", who_responsavel: "Carla" },
      { status: "Concluida", prioridade: "Alta", when_prazo: "2026-11-01", who_responsavel: "Carla" },
    ],
    ciclo: [
      // no prazo (concluído no dia do prazo), atrasado 3 dias, sem prazo
      { id_inspecao: "c1", id_empresa: "E", status: "CONCLUIDA", primeira_conclusao_em: null, elaboracao_iniciada_em: null, elaboracao_concluida_em: "2026-11-10T15:00:00Z", elaboracao_responsavel: "Carla", prazo: "2026-11-10" },
      { id_inspecao: "c2", id_empresa: "E", status: "CONCLUIDA", primeira_conclusao_em: null, elaboracao_iniciada_em: null, elaboracao_concluida_em: "2026-11-13T15:00:00Z", elaboracao_responsavel: "Carla", prazo: "2026-11-10" },
      { id_inspecao: "c3", id_empresa: "E", status: "CONCLUIDA", primeira_conclusao_em: null, elaboracao_iniciada_em: null, elaboracao_concluida_em: "2026-11-20T15:00:00Z", elaboracao_responsavel: "Dani", prazo: null },
    ],
    laudos: [laudo("2026-11-30"), laudo("2026-12-20"), laudo("2027-01-20"), laudo("2027-06-01"), laudo(null)],
    ...over,
  };
}

test("Pendências: categorias da Situação por colaborador, uma vez por inspeção; faixas de tempo em aberto", () => {
  const e = entrada();
  const p = montarPendencias(e);
  assert.deepEqual(p.kpis, { campo: 2, parados: 1, naoIniciados: 1, emElaboracao: 1, criticas: 1 });
  assert.deepEqual(p.faixas.map((f) => f.total), [1, 1, 0, 1, 1]);
  // a tabela é a da Situação por colaborador
  const sit = situacaoPorColaborador({ inspecoes: e.painel, associados: e.associados, documentos: [], opcoes: {}, mesAtual: e.mesAtual, mesDe: mesAbsSP, hoje: e.hoje });
  assert.deepEqual(
    p.pessoas.map((x) => [x.pessoa, x.total]),
    sit.map((l) => [l.pessoa, l.campoAbertas + l.docAtribuidos + l.docEmElaboracao]).sort((a, b) => (b[1] as number) - (a[1] as number)),
  );
  assert.deepEqual(p.modulos!.map((m) => [m.rotulo, m.pendentes]), [["Inspeções", 2], ["Não Conformidades", 3], ["Ações 5W2H", 1]]);
  assert.equal(p.acoes!.abertas, 2);
  assert.equal(p.acoes!.vencidas, 1);
  assert.deepEqual(p.acoes!.porPrioridade.find((x) => x.prioridade === "Alta"), { prioridade: "Alta", abertas: 1, vencidas: 1 });

  const carla = montarPendencias(entrada({ colaborador: "carla" }));
  assert.deepEqual(carla.kpis, { campo: 0, parados: 0, naoIniciados: 1, emElaboracao: 1, criticas: 0 });
  assert.equal(carla.acoes!.abertas, 1);
  assert.equal(itensAbertos(e).length, 4);
});

test("Pendências: mais de 10 pessoas → as 10 primeiras + Outros", () => {
  const painel = Array.from({ length: 12 }, (_, i) => insp(`p${i}`, { responsavel: `Pessoa ${String(i).padStart(2, "0")}` }));
  const p = montarPendencias(entrada({ painel }));
  assert.equal(p.pessoas.length, 11);
  assert.equal(p.pessoas[10].pessoa, "Outros (2)");
  assert.equal(p.pessoas[10].total, 2);
});

test("Atrasos: % no prazo só onde há prazo, atraso médio, vencidos por módulo, saúde e radar", () => {
  const e = entrada();
  const a = montarAtrasos(e);
  assert.deepEqual(a.noPrazo, { pct: 50, comPrazo: 2, total: 3, atrasoMedioDias: 3 });
  const nov = a.meses.find((m) => m.chave === NOV.fim)!;
  assert.deepEqual([nov.noPrazo, nov.atrasado], [50, 50]);
  assert.deepEqual(a.porModulo, [
    { modulo: "Inspeções", vencidos: 1 },
    { modulo: "Não Conformidades", vencidos: 2 },
    { modulo: "Ações 5W2H", vencidos: 1 },
  ]);
  assert.equal(a.vencidosHoje, 4);
  assert.equal(a.acoesVencidas, 1);
  assert.deepEqual(a.saude, contarSaude(e.laudos!, new Date("2026-12-05T12:00:00")));
  assert.deepEqual(a.radar, { vencidos: 1, ate30: 1, de31a60: 1 });
  assert.equal(montarAtrasos(entrada({ ciclo: [] })).noPrazo.pct, null);
});

test("Evolução: 12 meses, média móvel de 3 meses, variação contra a comparação; sem ano anterior antes do histórico", () => {
  const ev = montarEvolucao(entrada());
  const insp = ev.series.find((s) => s.chave === "inspecoes")!;
  assert.equal(insp.pontos.length, 12);
  const nov = insp.pontos[insp.pontos.length - 1];
  assert.equal(nov.valor, 1);
  assert.equal(nov.media3, 1);
  assert.equal(nov.anoAnterior, null); // nov/25 é antes da 1ª conclusão (set/26)
  assert.deepEqual([insp.periodo, insp.anterior, insp.variacao!.sentido], [1, 1, "igual"]);
  assert.equal(ev.temAnoAnterior, false);
});
