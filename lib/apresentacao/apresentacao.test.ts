import { test } from "node:test";
import assert from "node:assert/strict";
import {
  escreverFiltrosApresentacao,
  faixaComparacao,
  faixaDoPreset,
  faixaValida,
  lerFiltrosApresentacao,
  rotuloFaixa,
  textoParaMes,
  tituloPadrao,
} from "./periodo";
import { montarResumo, pendenciasHoje, type EntradaResumo } from "./resumo";
import { serieMensal } from "@/lib/dashboard/inspecoes";
import { concluidosPorMes } from "@/lib/dashboard/documentos";
import { mesAbsSP } from "@/lib/dashboard/mes";
import { contarSaude } from "@/lib/visao-geral/saude";

const mes = (a: number, m: number) => a * 12 + (m - 1);
const DEZ26 = mes(2026, 12);

test("presets: sempre fechados (o mês corrente não entra), Ano = ano corrente", () => {
  assert.deepEqual(faixaDoPreset("mes", DEZ26), { ini: mes(2026, 11), fim: mes(2026, 11) });
  assert.deepEqual(faixaDoPreset("trimestre", DEZ26), { ini: mes(2026, 7), fim: mes(2026, 9) });
  assert.deepEqual(faixaDoPreset("trimestre", mes(2026, 1)), { ini: mes(2025, 10), fim: mes(2025, 12) });
  assert.deepEqual(faixaDoPreset("semestre", DEZ26), { ini: mes(2026, 1), fim: mes(2026, 6) });
  assert.deepEqual(faixaDoPreset("semestre", mes(2026, 7)), { ini: mes(2026, 1), fim: mes(2026, 6) });
  assert.deepEqual(faixaDoPreset("ano", DEZ26), { ini: mes(2026, 1), fim: DEZ26 });
});

test("comparação: período anterior de mesmo tamanho, mesmo período do ano anterior, nenhuma", () => {
  const f = { ini: mes(2026, 9), fim: mes(2026, 11) };
  assert.deepEqual(faixaComparacao(f, "anterior"), { ini: mes(2026, 6), fim: mes(2026, 8) });
  assert.deepEqual(faixaComparacao(f, "ano_anterior"), { ini: mes(2025, 9), fim: mes(2025, 11) });
  assert.equal(faixaComparacao(f, "nenhum"), null);
});

test("filtros na URL: padrão = mês anterior; personalizado inválido volta ao padrão; ida e volta", () => {
  const padrao = lerFiltrosApresentacao(new URLSearchParams(""), DEZ26, "U1");
  assert.equal(padrao.periodo, "mes");
  assert.equal(padrao.ini, mes(2026, 11));
  assert.equal(padrao.comparar, "anterior");
  assert.equal(padrao.unidade, "U1");
  // Fim depois do mês corrente, ou mais de 24 meses: inválido.
  assert.equal(lerFiltrosApresentacao(new URLSearchParams("periodo=personalizado&de=2026-01&ate=2027-01"), DEZ26, "").periodo, "mes");
  assert.equal(lerFiltrosApresentacao(new URLSearchParams("periodo=personalizado&de=2023-01&ate=2026-01"), DEZ26, "").periodo, "mes");
  assert.equal(faixaValida({ ini: mes(2025, 1), fim: mes(2026, 12) }, DEZ26), true);
  const f = lerFiltrosApresentacao(new URLSearchParams("periodo=personalizado&de=2026-03&ate=2026-05&comparar=ano_anterior&unidade=&colaborador=Ana&titulo=Reuni%C3%A3o"), DEZ26, "U1");
  assert.deepEqual({ ini: f.ini, fim: f.fim, comparar: f.comparar, unidade: f.unidade, colaborador: f.colaborador, titulo: f.titulo }, {
    ini: mes(2026, 3),
    fim: mes(2026, 5),
    comparar: "ano_anterior",
    unidade: "",
    colaborador: "Ana",
    titulo: "Reunião",
  });
  assert.deepEqual(lerFiltrosApresentacao(escreverFiltrosApresentacao(f), DEZ26, "U1"), f);
  assert.equal(textoParaMes("2026-13"), null);
});

test("rótulos e título padrão", () => {
  assert.equal(rotuloFaixa({ ini: mes(2026, 11), fim: mes(2026, 11) }), "novembro/2026");
  assert.equal(tituloPadrao({ ini: mes(2026, 11), fim: mes(2026, 11) }), "Resultados SST – Novembro/2026");
  assert.equal(rotuloFaixa({ ini: mes(2026, 9), fim: mes(2026, 11) }), "setembro a novembro/2026");
  assert.equal(rotuloFaixa({ ini: mes(2026, 1), fim: mes(2026, 12) }), "2026");
  assert.equal(tituloPadrao({ ini: mes(2026, 1), fim: mes(2026, 12) }), "Resultados SST – 2026");
  assert.equal(rotuloFaixa({ ini: mes(2025, 11), fim: mes(2026, 2) }), "nov/25 a fev/26");
});

// ─── Resumo: os números saem das MESMAS funções do dashboard ───────────────────────────────────────────────────────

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

function entrada(over: Partial<EntradaResumo> = {}): EntradaResumo {
  return {
    faixa: { ini: mes(2026, 11), fim: mes(2026, 11) },
    comparar: "anterior",
    colaborador: "",
    inspecoes: [
      insp("a", "2026-11-10T15:00:00Z"),
      insp("b", "2026-11-12T15:00:00Z", { tipo_criacao: "REVISAO", responsavel: "Bruno Lima" }),
      insp("c", "2026-10-05T15:00:00Z"),
      insp("d", "2026-11-20T15:00:00Z", { tipo_criacao: "RENOVACAO" }), // renovação não é inspeção concluída
      insp("e", null),
    ],
    opcoes: {},
    documentos: [
      { status: "CONCLUIDA", elaboracao_concluida_em: "2026-11-15T15:00:00Z", elaboracao_responsavel: "Carla" },
      { status: "CONCLUIDA", elaboracao_concluida_em: "2026-10-15T15:00:00Z", elaboracao_responsavel: "Carla", primeira_elaboracao_em: "2026-11-01T15:00:00Z", primeira_elaboracao_por: "Dani" },
      { status: "DELETADA", elaboracao_concluida_em: "2026-11-15T15:00:00Z", elaboracao_responsavel: "Carla" },
    ],
    eventosAssociacao: [],
    sessoesDocumento: [
      { id_sessao: "s1", id_inspecao: "a", id_usuario: "u1", nome: "Carla", inicio: "2026-11-03T12:00:00Z", ultima_atividade: "2026-11-03T14:00:00Z", fim: "2026-11-03T14:00:00Z", motivo_fim: "PAUSA", fechada_auto: false },
    ],
    sessoesCampo: [],
    painel: [
      { ...insp("e", null), id_inspecao: "e", situacao_documento: null, dias_espera: 40, prioridade_efetiva: null, prazo: "2026-11-30", elaboracao_responsavel: null },
      { ...insp("a", "2026-11-10T15:00:00Z"), id_inspecao: "a", situacao_documento: "EM_ELABORACAO", dias_espera: 3, prioridade_efetiva: null, prazo: null, elaboracao_responsavel: "Carla" },
    ],
    associados: new Map([["a", ["Carla"]]]),
    saude: contarSaude([{ data_validade: "2030-01-01" }, { data_validade: "2020-01-01" }, { data_validade: null }], new Date("2026-12-05T12:00:00")),
    acoesPulso: [{ status: "Pendente", when_prazo: "2030-01-01" }],
    ultimoAcidente: "2026-11-25",
    mesAtual: DEZ26,
    hoje: "2026-12-05",
    agora: Date.parse("2026-12-05T15:00:00Z"),
    ...over,
  };
}

const porChave = (e: EntradaResumo) => new Map(montarResumo(e).map((k) => [k.chave, k]));

test("resumo: inspeções e documentos batem com serieMensal / concluidosPorMes do dashboard", () => {
  const e = entrada();
  const k = porChave(e);
  const dash = serieMensal([...e.inspecoes], mes(2026, 11), 1, String)[0].concluidas;
  assert.equal(k.get("inspecoes")!.valor, dash);
  assert.equal(k.get("inspecoes")!.valor, 2); // a e b; d é renovação
  assert.equal(k.get("inspecoes")!.anterior, 1);
  assert.equal(k.get("inspecoes")!.variacao!.pct, 100);
  assert.equal(k.get("visitas_novas")!.valor, 1);
  assert.equal(k.get("inspecoes")!.sub, "1 visitas novas · 1 cópias/revisões");
  assert.equal(k.get("documentos")!.valor, concluidosPorMes(e.documentos, mes(2026, 11), 1, mesAbsSP)[0].total);
  assert.equal(k.get("documentos")!.valor, 2); // a 1ª conclusão manda (outubro → novembro); excluído fica fora
  assert.equal(k.get("horas_documentos")!.valor, 2);
  assert.equal(k.get("horas_campo")!.valor, 0);
  assert.equal(k.get("inspecoes")!.serie!.length, 6);
  assert.equal(k.get("inspecoes")!.serie!.at(-1)!.valor, 2);
});

test("resumo: colaborador filtra pela mesma pessoa do dashboard (técnico creditado, ADM do documento, sessão)", () => {
  const k = porChave(entrada({ colaborador: "bruno lima" }));
  assert.equal(k.get("inspecoes")!.valor, 1);
  assert.equal(k.get("visitas_novas")!.valor, 0);
  assert.equal(k.get("documentos")!.valor, 0);
  const kd = porChave(entrada({ colaborador: "Dani" }));
  assert.equal(kd.get("documentos")!.valor, 1);
});

test("resumo: sem comparação não tem variação; o que é de hoje não tem variação nem mini-gráfico", () => {
  const k = porChave(entrada({ comparar: "nenhum" }));
  assert.equal(k.get("inspecoes")!.variacao, null);
  for (const c of ["pendencias", "prazo_vencido", "pulso", "dias_sem_acidente"]) {
    assert.equal(k.get(c)!.escopo, "hoje");
    assert.equal(k.get(c)!.serie, null);
    assert.equal(k.get(c)!.variacao, null);
  }
});

test("resumo: Pulso e dias sem acidente com as funções do Início; sem dado = null, nunca 0", () => {
  const k = porChave(entrada());
  // docs: 1 em dia de 2 com validade = 50%; ações: 100% → round(0,7*50 + 0,3*100) = 65
  assert.equal(k.get("pulso")!.valor, 65);
  assert.equal(k.get("dias_sem_acidente")!.valor, 10);
  const sem = porChave(entrada({ ultimoAcidente: null, saude: contarSaude([{ data_validade: null }], new Date()) }));
  assert.equal(sem.get("dias_sem_acidente")!.valor, null);
  assert.ok(sem.get("dias_sem_acidente")!.semDados);
  assert.equal(sem.get("pulso")!.valor, null);
});

test("pendências de hoje: categorias da Situação por colaborador, inspeções distintas", () => {
  const p = pendenciasHoje(entrada());
  assert.equal(p.total, 2); // e: campo aberto; a: em elaboração
  assert.equal(p.prazoVencido, 1); // e: prazo 30/11 < 05/12
  assert.equal(p.semPrazo, "1 de 2 inspeções têm prazo cadastrado");
  const carla = pendenciasHoje(entrada({ colaborador: "Carla" }));
  assert.equal(carla.total, 1);
});
