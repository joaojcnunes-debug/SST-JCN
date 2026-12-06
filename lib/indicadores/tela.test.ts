import { test } from "node:test";
import assert from "node:assert/strict";
import {
  escreverFiltrosTela,
  kpis,
  lerFiltrosTela,
  linhasSituacao,
  linkInspecoes,
  linkLinha,
  periodoValido,
  periodoVazio,
  rodapeCard,
  lerRecorte,
  noRecorte,
  textoVariacao,
  taxaGeral,
  type FiltrosTela,
} from "./tela";
import { STATUS_ACAO_5W2H, STATUS_NC_TRATATIVA } from "./status";
import type { BlocoHoje, BlocoPeriodo, IndicadoresSeguranca, ModuloAcesso, ModuloIndicador } from "./tipos";

const AGORA = new Date("2026-12-05T15:00:00Z");

test("filtros: sem nada na URL = este mês, com a unidade ativa", () => {
  const f = lerFiltrosTela(new URLSearchParams(""), "UNI-1", AGORA);
  assert.deepEqual(f, { periodo: "mes", inicio: "2026-12-01", fim: "2026-12-05", empresa: "", unidade: "UNI-1" });
  // unidade vazia na URL = todas, mesmo com unidade ativa
  assert.equal(lerFiltrosTela(new URLSearchParams("unidade="), "UNI-1", AGORA).unidade, "");
});

test("filtros: trimestre, ano e personalizado", () => {
  assert.equal(lerFiltrosTela(new URLSearchParams("periodo=trimestre"), "", AGORA).inicio, "2026-10-01");
  assert.equal(lerFiltrosTela(new URLSearchParams("periodo=ano"), "", AGORA).inicio, "2026-01-01");
  const p = lerFiltrosTela(new URLSearchParams("periodo=personalizado&de=2026-03-01&ate=2026-05-31&empresa=E1"), "", AGORA);
  assert.deepEqual(p, { periodo: "personalizado", inicio: "2026-03-01", fim: "2026-05-31", empresa: "E1", unidade: "" });
});

test("filtros: personalizado inválido volta para este mês", () => {
  for (const q of ["de=2026-05-01&ate=2026-03-01", "de=2026-02-30&ate=2026-03-01", "de=2020-01-01&ate=2026-01-01", "de=x&ate=y"]) {
    assert.equal(lerFiltrosTela(new URLSearchParams(`periodo=personalizado&${q}`), "", AGORA).periodo, "mes", q);
  }
  assert.equal(periodoValido("2026-01-01", "2026-01-01"), true);
});

test("filtros: ida e volta pela URL", () => {
  const f: FiltrosTela = { periodo: "personalizado", inicio: "2026-03-01", fim: "2026-05-31", empresa: "E1", unidade: "" };
  const sp = escreverFiltrosTela(f, "UNI-1");
  assert.equal(sp.toString(), "periodo=personalizado&de=2026-03-01&ate=2026-05-31&empresa=E1&unidade=");
  assert.deepEqual(lerFiltrosTela(sp, "UNI-1", AGORA), f);
  assert.equal(escreverFiltrosTela({ periodo: "mes", inicio: "", fim: "", empresa: "", unidade: "UNI-1" }, "UNI-1").toString(), "");
});

// ─── Dados de exemplo ────────────────────────────────────────────────────────

const n = (total: number, concluidos: number) => ({ total, concluidos, taxa_conclusao: total ? Math.round((1000 * concluidos) / total) / 10 : null });

function bloco(mods: Partial<Record<ModuloIndicador, ReturnType<typeof n> | null>>, acidentes: number | null): BlocoPeriodo {
  return {
    modulos: {
      inspecoes: null, conformidade: null, nao_conformidade: null, aep: null, aet: null,
      apreciacao_maquinas: null, investigacao_acidente: null, acoes_5w2h: null, drps: null, qps: null, ...mods,
    },
    analise_quimicos: null,
    empresas_atendidas: 1,
    acoes_5w2h: null,
    top_riscos: null,
    conformidade: null,
    nao_conformidade: null,
    ergonomia: { aep: null, setores_avaliados: null, aeps_com_indicacao_aet: null, aiha: null, aet_concluidas: null, aet_pendentes: null },
    apreciacao: null,
    acidentes:
      acidentes == null
        ? null
        : { acidentes, com_afastamento: 1, sem_afastamento: acidentes - 1, cats: 1, dias_perdidos: 10, taxa_frequencia: null, taxa_gravidade: null, causas_ishikawa: {} },
    epi: null,
    psicossocial: { empresas_drps_qps_aep_concluido: null },
  };
}

function exemplo(acesso: Partial<Record<ModuloAcesso, boolean>>): IndicadoresSeguranca {
  const hoje: BlocoHoje = {
    data: "2026-12-05",
    modulos: {
      inspecoes: { pendentes: 2, atrasados: 1 },
      conformidade: null,
      nao_conformidade: null,
      aep: null,
      aet: null,
      apreciacao_maquinas: null,
      investigacao_acidente: { pendentes: 0, atrasados: null },
      acoes_5w2h: { pendentes: 1, atrasados: 1 },
    },
    pendencias_total: 3,
    atrasados_total: 2,
    nc_abertas: null,
    nc_vencidas: null,
    acoes_abertas: 1,
    acoes_vencidas: 1,
    investigacoes_abertas: 0,
    ultimo_acidente_com_afastamento: null,
    dias_sem_acidente_com_afastamento: null,
    epi: null,
    psicossocial: null,
    atencao: { empresas_mais_pendencias: [], empresas_mais_nc_abertas: null, nc_vencidas_mais_antigas: null, ca_vencidos: null },
  };
  return {
    periodo: { inicio: "2026-12-01", fim: "2026-12-05", dias: 5 },
    periodo_anterior: { inicio: "2026-11-26", fim: "2026-11-30", dias: 5 },
    filtros: { empresa: null, unidade: null },
    acesso: {
      painel: true, conformidade: false, nao_conformidade: false, aep: false, aet: false, apreciacao_maquinas: false,
      analise_quimicos: false, investigacao_acidente: true, epi: false, psicossocial: false,
      questionarios_psicossociais: false, consolidacao_psicossocial: false, ...acesso,
    },
    atual: bloco({ inspecoes: n(3, 1), acoes_5w2h: n(2, 1), investigacao_acidente: n(2, 1) }, 2),
    anterior: bloco({ inspecoes: n(1, 1), acoes_5w2h: n(0, 0), investigacao_acidente: n(0, 0) }, 3),
    hoje,
    series: [],
    gerado_em: "2026-12-05T15:00:00Z",
  };
}

const F: FiltrosTela = { periodo: "mes", inicio: "2026-12-01", fim: "2026-12-05", empresa: "", unidade: "" };

test("taxa geral soma só os módulos com acesso; sem registro = sem dado", () => {
  const d = exemplo({});
  assert.equal(taxaGeral(d.atual), 42.9); // 3 de 7
  assert.equal(taxaGeral(bloco({ inspecoes: n(0, 0) }, null)), null);
});

test("tabela: módulo sem acesso fica 'sem acesso' (null), nunca 0", () => {
  const linhas = linhasSituacao(exemplo({}));
  const nc = linhas.find((l) => l.chave === "nao_conformidade")!;
  assert.deepEqual([nc.acesso, nc.total, nc.pendentes, nc.taxa], [false, null, null, null]);
  const insp = linhas.find((l) => l.chave === "inspecoes")!;
  assert.deepEqual([insp.acesso, insp.total, insp.concluidos, insp.pendentes, insp.atrasados, insp.taxa], [true, 3, 1, 2, 1, 33.3]);
  // Investigação não tem prazo: atrasados = null ("—"), pendentes 0 de verdade.
  const inv = linhas.find((l) => l.chave === "investigacao_acidente")!;
  assert.deepEqual([inv.pendentes, inv.atrasados], [0, null]);
});

test("KPIs: acidentes subir é ruim; pendências são de hoje; índice sempre sem dado", () => {
  const k = Object.fromEntries(kpis(exemplo({}), F).map((x) => [x.id, x]));
  assert.equal(k.acidentes.valor, 2);
  assert.equal(k.acidentes.variacao?.melhorou, true); // 3 → 2
  assert.equal(k.taxa_conclusao.variacao?.melhorou, false); // 100 % → 42,9 %
  assert.equal(k.pendencias.valor, 3);
  assert.equal(k.pendencias.variacao, null);
  assert.equal(k.pendencias.hoje, true);
  assert.equal(k.indice_conformidade.hoje, false);
  assert.equal(k.pendencias.detalhe, "2 atrasadas");
  assert.equal(k.indice_conformidade.valor, null);
  assert.equal(k.nc_abertas.acesso, false);
  assert.equal(k.nc_abertas.valor, null);
  assert.equal(k.dias_sem_acidente.acesso, true);
  assert.equal(k.dias_sem_acidente.valor, null); // sem dado: nenhum acidente com afastamento
});

test("rodapé do card: X pendências em Y módulos", () => {
  assert.deepEqual(rodapeCard(exemplo({}).hoje), { pendencias: 3, modulos: 2, texto: "3 pendências em 2 módulos" });
  const vazio = { ...exemplo({}).hoje, pendencias_total: 0, modulos: {} };
  assert.equal(rodapeCard(vazio)?.texto, "Tudo em dia");
  assert.equal(rodapeCard(null), null);
});

test("período vazio: sem registro em nenhum módulo", () => {
  const d = exemplo({});
  assert.equal(periodoVazio(d), false);
  assert.equal(periodoVazio({ ...d, atual: bloco({ inspecoes: n(0, 0) }, 0) }), true);
});

test("links: Inspeções filtrada; NC e Ações pelas abertas", () => {
  const f = { ...F, empresa: "E1" };
  assert.equal(linkInspecoes(f, "periodo"), "/inspecoes?empresa=E1&periodo=personalizado&de=2026-12-01&ate=2026-12-05");
  assert.equal(linkInspecoes(F, "pendentes"), "/inspecoes?status=RASCUNHO%2CEM_ANDAMENTO");
  assert.equal(linkLinha({ chave: "nao_conformidade", href: "" }, f), "/relatorio-nao-conformidade?status=abertas&empresa=E1");
  assert.equal(linkLinha({ chave: "acoes_5w2h", href: "" }, F), "/acoes?status=abertas");
  assert.equal(linkLinha({ chave: "aep", href: "/aep" }, f), "/aep");
});

test("variação: taxa em pontos, contagem em %", () => {
  const k = Object.fromEntries(kpis(exemplo({}), F).map((x) => [x.id, x]));
  assert.equal(textoVariacao(k.taxa_conclusao), "-57,1 p.p. vs. período anterior"); // 100 % → 42,9 %
  assert.equal(textoVariacao(k.acidentes), "-33,3% vs. período anterior"); // 3 → 2
  assert.equal(textoVariacao(k.pendencias), null);
});

test("recorte das listas: abertas e vencidas pela regra de status", () => {
  assert.deepEqual(lerRecorte("?status=vencidas&empresa=E1"), { recorte: "vencidas", empresa: "E1" });
  assert.deepEqual(lerRecorte("?status=Pendente"), { recorte: null, empresa: "" });
  const h = "2026-12-05";
  assert.equal(noRecorte({ status: "Pendente", prazo: "2026-12-04" }, STATUS_ACAO_5W2H, "vencidas", h), true);
  assert.equal(noRecorte({ status: "Pendente", prazo: "2026-12-05" }, STATUS_ACAO_5W2H, "vencidas", h), false);
  assert.equal(noRecorte({ status: "Em Andamento", prazo: null }, STATUS_ACAO_5W2H, "abertas", h), true);
  assert.equal(noRecorte({ status: "Concluida", prazo: "2026-01-01" }, STATUS_ACAO_5W2H, "vencidas", h), false);
  assert.equal(noRecorte({ status: "EM_TRATAMENTO", prazo: "2026-11-30" }, STATUS_NC_TRATATIVA, "vencidas", h), true);
});
