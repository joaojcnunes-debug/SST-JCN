import { test } from "node:test";
import assert from "node:assert/strict";
import { mediana, montarCampo, montarEscritorio, montarTempo, type EntradaSecoes } from "./secoes";
import { porTecnico, serieMensal } from "@/lib/dashboard/inspecoes";
import { concluidosPorAdm } from "@/lib/dashboard/documentos";
import { mesAbsSP } from "@/lib/dashboard/mes";
import type { SessaoDocumento } from "@/lib/inspecoes/sessoes";

const mes = (a: number, m: number) => a * 12 + (m - 1);
const NOV = { ini: mes(2026, 11), fim: mes(2026, 11) };
const AGORA = Date.parse("2026-12-05T15:00:00Z");

const insp = (id: string, conclusao: string | null, extra: Record<string, unknown> = {}) => ({
  id_inspecao: id,
  status: conclusao ? "CONCLUIDA" : "EM_ANDAMENTO",
  data_inspecao: conclusao ? conclusao.slice(0, 10) : "2026-11-01",
  concluida_em: conclusao,
  primeira_conclusao_em: conclusao,
  created_at: "2026-01-01T12:00:00Z",
  tipo_criacao: "BRANCO",
  responsavel: "Ana Souza",
  ...extra,
});

const sessao = (id: string, insp: string, nome: string, inicio: string, horas: number, motivo: SessaoDocumento["motivo_fim"] = "PAUSA"): SessaoDocumento => {
  const fim = new Date(Date.parse(inicio) + horas * 3_600_000).toISOString();
  return { id_sessao: id, id_inspecao: insp, id_usuario: nome, nome, inicio, ultima_atividade: fim, fim, motivo_fim: motivo, fechada_auto: false };
};

function entrada(over: Partial<EntradaSecoes> = {}): EntradaSecoes {
  return {
    faixa: NOV,
    colaborador: "",
    agora: AGORA,
    inspecoes: [
      insp("a", "2026-11-10T15:00:00Z"),
      insp("b", "2026-11-12T15:00:00Z", { tipo_criacao: "REVISAO", responsavel: "Bruno Lima" }),
      insp("c", "2026-10-05T15:00:00Z"),
      insp("d", "2026-11-20T15:00:00Z", { tipo_criacao: "RENOVACAO" }),
      insp("e", null),
    ],
    opcoes: {},
    documentos: [
      { status: "CONCLUIDA", elaboracao_concluida_em: "2026-11-15T15:00:00Z", elaboracao_responsavel: "Carla" },
      { status: "CONCLUIDA", elaboracao_concluida_em: "2026-11-16T15:00:00Z", elaboracao_responsavel: "carla" },
      { status: "CONCLUIDA", elaboracao_concluida_em: "2026-10-15T15:00:00Z", elaboracao_responsavel: "Dani" },
    ],
    eventosAssociacao: [],
    sessoesDocumento: [
      sessao("d1", "a", "Carla", "2026-11-13T12:00:00Z", 2, "AGUARDANDO_CLIENTE"),
      sessao("d2", "a", "Carla", "2026-11-14T12:00:00Z", 3, "CONCLUIDO"),
      sessao("d3", "b", "Carla", "2026-11-14T18:00:00Z", 1, "CONCLUIDO"),
    ],
    sessoesCampo: [
      sessao("c1", "a", "Ana Souza", "2026-11-10T11:00:00Z", 2, "DESLOCAMENTO"),
      sessao("c2", "a", "Ana Souza", "2026-11-10T14:00:00Z", 1, "CONCLUIDO"),
      sessao("c3", "c", "Ana Souza", "2026-10-05T11:00:00Z", 4, "CONCLUIDO"),
    ],
    docsTempo: [
      { id_inspecao: "a", id_empresa: "E", empresa: "E", complexidade: "MEDIA", elaboracao_status: "CONCLUIDO", elaboracao_concluida_em: "2026-11-15T15:00:00Z" },
      { id_inspecao: "b", id_empresa: "E", empresa: "E", complexidade: "MEDIA", elaboracao_status: "CONCLUIDO", elaboracao_concluida_em: "2026-11-15T12:00:00Z" },
    ],
    painel: [
      { id_inspecao: "a", status: "CONCLUIDA", elaboracao_responsavel: "Carla", elaboracao_status: "CONCLUIDO" },
      { id_inspecao: "e", status: "EM_ANDAMENTO", elaboracao_responsavel: null, elaboracao_status: null },
    ],
    associacoesDoc: [{ id_inspecao: "a", nome: "Carla", created_at: "2026-11-11T12:00:00Z" }],
    reaberturas: [
      { id_inspecao: "a", reaberta_em: "2026-11-11T12:00:00Z", reconcluida_em: "2026-11-11T13:00:00Z" },
      { id_inspecao: "b", reaberta_em: "2026-11-13T12:00:00Z", reconcluida_em: null },
      { id_inspecao: "c", reaberta_em: "2026-10-13T12:00:00Z", reconcluida_em: null },
    ],
    ciclo: [
      // campo 10/11 → início 12/11 (2 dias de fila) → concluído 15/11 (3 dias de elaboração)
      { id_inspecao: "a", id_empresa: "E", status: "CONCLUIDA", primeira_conclusao_em: "2026-11-10T15:00:00Z", elaboracao_iniciada_em: "2026-11-12T15:00:00Z", elaboracao_concluida_em: "2026-11-15T15:00:00Z", elaboracao_responsavel: "Carla" },
      // sem início registrado (antes da v309): entra só no total (5 dias)
      { id_inspecao: "b", id_empresa: "E", status: "CONCLUIDA", primeira_conclusao_em: "2026-11-11T15:00:00Z", elaboracao_iniciada_em: null, elaboracao_concluida_em: "2026-11-16T15:00:00Z", elaboracao_responsavel: "Carla" },
    ],
    ...over,
  };
}

test("mediana", () => {
  assert.equal(mediana([]), null);
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 2, 3]), 2.5);
});

test("Campo: técnicos pela régua do dashboard + horas do campoPorPessoa; 12 meses com o melhor mês; reabertas", () => {
  const e = entrada();
  const c = montarCampo(e);
  const noPeriodo = e.inspecoes.filter((i) => i.primeira_conclusao_em?.startsWith("2026-11"));
  assert.deepEqual(c.tecnicos.map((t) => [t.tecnico, t.inspecoes]), porTecnico([...noPeriodo], {}).map((t) => [t.tecnico, t.total]));
  const ana = c.tecnicos.find((t) => t.tecnico === "Ana Souza")!;
  assert.deepEqual([ana.novas, ana.revisoes, ana.horasCampo, ana.horasPorInspecao, ana.sessoes], [1, 0, 3, 3, 2]);
  assert.equal(ana.deslocamento, 1); // fim da pausa DESLOCAMENTO (13h) até o próximo início (14h)
  const serie = serieMensal([...e.inspecoes], NOV.fim, 12, String);
  assert.deepEqual(c.meses.map((m) => m.valor), serie.map((m) => m.concluidas));
  assert.equal(c.melhorMes!.valor, 2);
  assert.deepEqual(c.reabertas, { total: 2, reconcluidas: 1 });

  const bruno = montarCampo(entrada({ colaborador: "bruno lima" }));
  assert.deepEqual(bruno.tecnicos.map((t) => [t.tecnico, t.revisoes, t.horasCampo]), [["Bruno Lima", 1, null]]);
  assert.deepEqual(bruno.reabertas, { total: 1, reconcluidas: 0 });
});

test("Escritório: associados × concluídos, por ADM (grafias juntas) e situação de hoje", () => {
  const e = entrada();
  const s = montarEscritorio(e);
  assert.equal(s.meses.length, 12);
  assert.equal(s.saidas, 2);
  assert.deepEqual(s.porAdm, concluidosPorAdm(e.documentos.slice(0, 2), null, mesAbsSP));
  assert.deepEqual(s.porAdm, [{ adm: "Carla", total: 2 }]);
  assert.deepEqual(Object.fromEntries(s.situacao.map((x) => [x.nome, x.valor])), { "Aguardando campo": 0, Pendentes: 0, Atribuídos: 0, "Em elaboração": 0, Concluídos: 1 });
  assert.equal(montarEscritorio(entrada({ colaborador: "Dani" })).saidas, 0);
});

test("Tempo: horas por mês, por documento e por inspeção; ciclo em etapas; aguardando cliente à parte", () => {
  const t = montarTempo(entrada());
  const nov = t.meses.find((m) => m.chave === NOV.fim)!;
  assert.deepEqual([nov.documentos, nov.campo], [6, 3]);
  assert.equal(t.complexidade[0].documentos, 2);
  // doc a: 2h + 3h = 5h; doc b: 1h → média 3, mediana 3
  assert.deepEqual([t.porDocumento.media, t.porDocumento.mediana, t.porDocumento.casos], [3, 3, 2]);
  // inspeção a: 3h de campo (c concluiu em outubro)
  assert.deepEqual([t.porInspecao.media, t.porInspecao.casos], [3, 1]);
  assert.deepEqual([t.ciclo!.filaDias, t.ciclo!.elaboracaoDias, t.ciclo!.totalDias, t.ciclo!.comInicio, t.ciclo!.total], [2, 3, 5, 1, 2]);
  // doc a: aguardando cliente do fim da sessão d1 (13/11 14h) até o próximo início (14/11 12h) = 22h
  assert.equal(t.aguardando.comEspera, 1);
  assert.equal(t.aguardando.mediaDias, 0.9);
});
