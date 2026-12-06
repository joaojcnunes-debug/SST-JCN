import { test } from "node:test";
import assert from "node:assert/strict";
import {
  itensPendencias,
  itensPulsoSaude,
  maiorReducaoPendencias,
  mesFechadoRef,
  montarConclusao,
  montarPrograma,
  serieSnapshot,
  type EntradaPrograma,
  type LinhaSnapshot,
  type ProgramaBanco,
} from "./secoesE4b";
import type { KpiApresentacao } from "./resumo";
import type { SecaoCampo, SecaoTempo } from "./secoes";
import type { SecaoAtrasos, SecaoPendencias } from "./secoesE3";
import type { SecaoRecordes } from "./secoesE4";
import type { Novidade } from "@/lib/novidades/tipos";
import type { SessaoDocumento } from "@/lib/inspecoes/sessoes";

const mes = (a: number, m: number) => a * 12 + (m - 1);
const DEZ = mes(2026, 12);

const insp = (id: string, conclusao: string, extra: Record<string, unknown> = {}) => ({
  id_inspecao: id,
  status: "CONCLUIDA",
  data_inspecao: conclusao.slice(0, 10),
  concluida_em: conclusao,
  primeira_conclusao_em: conclusao,
  created_at: "2026-09-01T12:00:00Z",
  tipo_criacao: "BRANCO",
  responsavel: "Ana Souza",
  id_empresa: "E1",
  ...extra,
});
const sessao = (inicio: string, horas: number): SessaoDocumento => {
  const fim = new Date(Date.parse(inicio) + horas * 3_600_000).toISOString();
  return { id_sessao: inicio, id_inspecao: "x", id_usuario: "Carla", nome: "Carla", inicio, ultima_atividade: fim, fim, motivo_fim: "PAUSA", fechada_auto: false };
};
const banco: ProgramaBanco = {
  meses: [
    { mes: "2026-08", horas_ativas: 0, pessoas_ativas: 0, eventos_pessoas: 0, eventos_auto: 0, empresas_novas: 1, empresas_total: 1 },
    { mes: "2026-09", horas_ativas: 3.4, pessoas_ativas: 3, eventos_pessoas: 93, eventos_auto: 30, empresas_novas: 0, empresas_total: 1 },
    { mes: "2026-10", horas_ativas: 27.6, pessoas_ativas: 6, eventos_pessoas: 310, eventos_auto: 515, empresas_novas: 1, empresas_total: 2 },
    { mes: "2026-11", horas_ativas: 42.4, pessoas_ativas: 5, eventos_pessoas: 718, eventos_auto: 396, empresas_novas: 0, empresas_total: 2 },
    { mes: "2026-12", horas_ativas: 13.8, pessoas_ativas: 1, eventos_pessoas: 96, eventos_auto: 717, empresas_novas: 0, empresas_total: 2 },
  ],
  inicio: { presenca: "2026-09-24", auditoria: "2026-09-24" },
  totais: { pdfs: 0, acoes: 11, empresas: 2 },
};
const nov = (id: string, data: string, tipo: Novidade["tipo"] = "novidade") => ({ id, data, tipo, titulo: `T-${id}`, texto: "", onde: "", impacto: "", versoes: [] }) as unknown as Novidade;

function entrada(over: Partial<EntradaPrograma> = {}): EntradaPrograma {
  return {
    mesAtual: DEZ,
    agora: Date.parse("2026-12-06T12:00:00Z"),
    inspecoes: [insp("a", "2026-09-10T15:00:00Z"), insp("b", "2026-10-10T15:00:00Z"), insp("c", "2026-10-11T15:00:00Z", { id_empresa: "E2" }), insp("d", "2026-11-10T15:00:00Z")],
    opcoes: {},
    documentos: [{ status: "CONCLUIDA", elaboracao_concluida_em: "2026-10-15T15:00:00Z", elaboracao_responsavel: "Carla" }],
    eventosAssociacao: [],
    sessoesDocumento: [sessao("2026-11-05T12:00:00Z", 2)],
    sessoesCampo: [],
    programa: banco,
    snapshot: [],
    unidade: "",
    versao: "0.3.383",
    novidades: [nov("n1", "2026-10-02"), nov("n2", "2026-10-05", "correcao"), nov("n3", "2026-11-20")],
    ...over,
  };
}

test("Foto: itens de Pulso/saúde e de pendências; mês fechado; série e maior redução", () => {
  assert.deepEqual(itensPulsoSaude({ emDia: 5, vencendo: 1, vencido: 2, semValidade: 3 }, 81).map((i) => [i.indicador, i.valor]), [
    ["pulso", 81],
    ["saude_em_dia", 5],
    ["saude_vencendo", 1],
    ["saude_vencido", 2],
    ["saude_sem_validade", 3],
  ]);
  const k = (chave: string, valor: number | null) => ({ chave, valor }) as KpiApresentacao;
  assert.deepEqual(itensPendencias([k("pendencias", 12), k("prazo_vencido", 3)], 2)!.map((i) => i.valor), [12, 2, 3]);
  assert.equal(itensPendencias([k("pendencias", null), k("prazo_vencido", 3)], 2), null);
  assert.equal(mesFechadoRef(DEZ), "2026-11-01");
  assert.equal(mesFechadoRef(mes(2027, 1)), "2026-12-01");

  const l = (m: string, valor: number, unidade_id = ""): LinhaSnapshot => ({ mes: m, unidade_id, indicador: "pendencias_total", valor, gravado_em: "x" });
  const linhas = [l("2026-09-01", 30), l("2026-10-01", 22), l("2026-11-01", 25), l("2027-01-01", 5), l("2026-10-01", 1, "U1")];
  assert.deepEqual(serieSnapshot(linhas, "pendencias_total", "").map((p) => p.valor), [30, 22, 25, 5]);
  // 30→22 = 8 (out); 25→5 não conta (dezembro faltou)
  assert.deepEqual(maiorReducaoPendencias(linhas, ""), { valor: 8, mes: "Out/26" });
  assert.equal(maiorReducaoPendencias(linhas, "U1"), null);
});

test("Programa: do 1º registro até hoje, séries das mesmas funções, marcos e antes × agora", () => {
  const p = montarPrograma(entrada());
  assert.equal(p.inicio, "Ago/26"); // 1ª empresa cadastrada
  assert.deepEqual(p.meses.map((m) => m.mes), ["Ago/26", "Set/26", "Out/26", "Nov/26", "Dez/26"]);
  assert.deepEqual(p.meses.map((m) => m.inspecoes), [0, 1, 2, 1, 0]);
  assert.deepEqual(p.meses.map((m) => m.documentos), [0, 0, 1, 0, 0]);
  assert.equal(p.meses.find((m) => m.mes === "Nov/26")!.horasApontadas, 2);
  assert.equal(p.meses.find((m) => m.mes === "Out/26")!.eventosAuto, 515);

  const titulos = p.marcos.map((m) => m.titulo);
  assert.equal(titulos[0], "Primeira empresa cadastrada");
  assert.ok(titulos.includes("Auditoria completa do painel"));
  assert.ok(titulos.includes("2 entregas publicadas nas Novidades"));
  assert.equal(titulos[titulos.length - 1], "Versão 0.3.383 no ar");
  assert.ok(!titulos.some((t) => t.startsWith("Data exata"))); // nenhuma conclusão estimada
  // ordem: as entregas de outubro depois dos marcos de outubro, antes de novembro
  assert.ok(titulos.indexOf("2 entregas publicadas nas Novidades") < titulos.indexOf("Apontamento de horas (Iniciar/Pausar) em documentos e campo"));

  // inspeções: 1º mês com dado = Set → 1º completo = Out (2) × último completo = Nov (1)
  const i = p.antesAgora.find((a) => a.chave === "inspecoes")!;
  assert.deepEqual([i.antes, i.agora, i.variacao!.pct], [{ mes: "Out/26", valor: 2 }, { mes: "Nov/26", valor: 1 }, -50]);
  // horas de uso: Set → Out 27,6 × Nov 42,4
  assert.deepEqual(p.antesAgora.find((a) => a.chave === "horas_ativas")!.antes, { mes: "Out/26", valor: 27.6 });
  // documentos: 1º com dado = Out → 1º completo = Nov = último → sem comparação
  assert.equal(p.antesAgora.find((a) => a.chave === "documentos")!.antes, null);

  assert.deepEqual(p.totais.map((t) => [t.chave, t.valor]), [["inspecoes", 4], ["documentos", 1], ["pdfs", 0], ["acoes", 11], ["empresas", 2]]);

  const carregando = montarPrograma(entrada({ programa: null }));
  assert.equal(carregando.bancoCarregado, false);
  assert.equal(carregando.meses[0].horasAtivas, null);
  assert.equal(carregando.totais.find((t) => t.chave === "pdfs")!.valor, null);
  assert.equal(montarPrograma(entrada({ programa: null, inspecoes: [], documentos: [], sessoesDocumento: [] })).inicio, null);
});

test("Conclusão: frases com os números do período e até 3 pontos de atenção", () => {
  const k = (chave: string, valor: number | null, extra: Partial<KpiApresentacao> = {}) => ({ chave, valor, ...extra }) as KpiApresentacao;
  const resumo = [
    k("inspecoes", 152, { variacao: { pct: 4.8, sentido: "subiu", melhorou: true } }),
    k("visitas_novas", 120),
    k("documentos", 182),
    k("horas_campo", 40.5),
    k("horas_documentos", 0.5),
    k("pendencias", 12),
  ];
  const c = montarConclusao({
    faixa: { ini: mes(2026, 11), fim: mes(2026, 11) },
    rotuloComparacao: "outubro/2026",
    resumo,
    campo: {} as SecaoCampo,
    tempo: { ciclo: { filaDias: 4.2, elaboracaoDias: 2, totalDias: 6, comInicio: 3, total: 3, meses: [] } } as unknown as SecaoTempo,
    pendencias: {
      kpis: { campo: 3, parados: 1, naoIniciados: 0, emElaboracao: 2, criticas: 2 },
      faixas: [{ faixa: "0–7 dias", total: 2 }, { faixa: "8–15 dias", total: 0 }, { faixa: "16–30 dias", total: 0 }, { faixa: "31–60 dias", total: 1 }, { faixa: "mais de 60 dias", total: 1 }],
      pessoas: [],
      modulos: [{ rotulo: "Inspeções", pendentes: 3 }, { rotulo: "Não Conformidades", pendentes: 5 }],
      acoes: null,
    } as SecaoPendencias,
    atrasos: { noPrazo: { pct: 75, comPrazo: 4, total: 5, atrasoMedioDias: 3 }, porModulo: [{ modulo: "Inspeções", vencidos: 1 }, { modulo: "Ações 5W2H", vencidos: 4 }] } as unknown as SecaoAtrasos,
    recordes: { melhorMes: { chave: mes(2026, 10), mes: "Out/26" } } as unknown as SecaoRecordes,
  });
  assert.equal(c.frases[0], "Em novembro/2026 a equipe concluiu 152 inspeções (▲ 4,8% vs. outubro/2026), sendo 120 visitas novas, e o escritório concluiu e enviou 182 documentos.");
  assert.equal(c.frases[1], "Foram 40,5 h de campo e 30 min em documentos.");
  assert.equal(c.frases[2], "Restam 12 pendências, das quais 2 críticas/urgentes.");
  assert.equal(c.frases[3], "O principal gargalo está na espera até começar o documento, com média de 4,2 dias.");
  assert.equal(c.frases[4], "75% dos documentos com prazo foram entregues no prazo.");
  assert.equal(c.frases[5], "O melhor mês dos últimos 12 continua sendo Out/26.");
  assert.deepEqual(c.atencao.map((a) => a.chave), ["parado", "atraso", "modulo"]);
  assert.match(c.atencao[1].texto, /^Ações 5W2H: 4 itens com prazo vencido/);
  assert.equal(c.atencao[2].texto, "Não Conformidades: 5 pendentes hoje.");
});
