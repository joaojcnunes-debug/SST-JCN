import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONFIG_VAZIA,
  alternar,
  aplicarFerramentas,
  cartaoVisivel,
  normalizarConfig,
  OPCOES_CARTOES,
  resumoVisivel,
  secaoVisivel,
  totalOcultos,
} from "./config";
import { linhasSituacao, rodapeCard, taxaGeral } from "./tela";
import type { IndicadoresSeguranca } from "./tipos";

const n = (total: number, concluidos: number) => ({ total, concluidos, taxa_conclusao: total ? Math.round((1000 * concluidos) / total) / 10 : null });

function exemplo(): IndicadoresSeguranca {
  const bloco = {
    modulos: { inspecoes: n(4, 2), conformidade: n(0, 0), nao_conformidade: n(6, 0), aep: n(0, 0), aet: n(0, 0), apreciacao_maquinas: n(0, 0), investigacao_acidente: n(0, 0), acoes_5w2h: n(0, 0), drps: n(0, 0), qps: n(0, 0) },
    analise_quimicos: { analisados: 3, pedem_medicao_aprox: 1 },
    empresas_atendidas: 1,
    acoes_5w2h: null,
    top_riscos: [],
    conformidade: null,
    nao_conformidade: { ncs: 6, tratadas: 0, por_criticidade: {}, dias_medio_tratativa: null, top_nrs: [] },
    ergonomia: { aep: 0, setores_avaliados: 0, aeps_com_indicacao_aet: 0, aiha: {}, aet_concluidas: 0, aet_pendentes: 0 },
    apreciacao: null,
    acidentes: null,
    epi: null,
    psicossocial: { empresas_drps_qps_aep_concluido: 0 },
  };
  return {
    periodo: { inicio: "2026-12-01", fim: "2026-12-07", dias: 7 },
    periodo_anterior: { inicio: "2026-11-24", fim: "2026-11-30", dias: 7 },
    filtros: { empresa: null, unidade: null },
    acesso: {} as IndicadoresSeguranca["acesso"],
    atual: bloco,
    anterior: bloco,
    hoje: {
      data: "2026-12-07",
      modulos: { inspecoes: { pendentes: 2, atrasados: 1 }, nao_conformidade: { pendentes: 5, atrasados: 2 }, acoes_5w2h: { pendentes: 1, atrasados: 0 } },
      pendencias_total: 8,
      atrasados_total: 3,
      nc_abertas: 5,
      nc_vencidas: 2,
      acoes_abertas: 1,
      acoes_vencidas: 0,
      investigacoes_abertas: 0,
      ultimo_acidente_com_afastamento: null,
      dias_sem_acidente_com_afastamento: null,
      epi: null,
      psicossocial: null,
      atencao: { empresas_mais_pendencias: [], empresas_mais_nc_abertas: [], nc_vencidas_mais_antigas: [], ca_vencidos: null },
    },
    series: [{ mes: "2026-12", inspecoes: 4, ncs: 6, ncs_tratadas: 0, acidentes: 0, acidentes_com_afastamento: 0 }],
    gerado_em: "2026-12-07T12:00:00Z",
  } as unknown as IndicadoresSeguranca;
}

test("sem configuração: tudo aparece e os dados não mudam", () => {
  const d = exemplo();
  assert.equal(aplicarFerramentas(d, CONFIG_VAZIA), d);
  assert.ok(OPCOES_CARTOES.every((c) => cartaoVisivel(CONFIG_VAZIA, c.chave)));
  assert.equal(totalOcultos(CONFIG_VAZIA), 0);
});

test("normalizar: só listas de chaves conhecidas, sem repetir", () => {
  assert.deepEqual(normalizarConfig(null), CONFIG_VAZIA);
  assert.deepEqual(normalizarConfig([1]), CONFIG_VAZIA);
  const c = normalizarConfig({ cartoes: ["acidentes", "acidentes", "inventado", 3], ferramentas: "epi", secoes: ["tempo"], outro: ["x"] });
  assert.deepEqual(c, { cartoes: ["acidentes"], ferramentas: [], resumo: [], secoes: ["tempo"] });
});

test("alternar esconde e volta a mostrar", () => {
  const a = alternar(CONFIG_VAZIA, "secoes", "tempo");
  assert.equal(secaoVisivel(a, "tempo"), false);
  assert.equal(secaoVisivel(alternar(a, "secoes", "tempo"), "tempo"), true);
  assert.equal(secaoVisivel({ ...CONFIG_VAZIA, secoes: ["capa"] }, "capa"), true);
});

test("ferramenta escondida leva junto os cartões que só existem por ela", () => {
  const c = { ...CONFIG_VAZIA, ferramentas: ["nao_conformidade", "investigacao_acidente", "inspecoes"] };
  assert.equal(cartaoVisivel(c, "nc_abertas"), false);
  assert.equal(cartaoVisivel(c, "acidentes"), false);
  assert.equal(cartaoVisivel(c, "dias_sem_acidente"), false);
  assert.equal(cartaoVisivel(c, "pendencias"), true);
  assert.equal(resumoVisivel(c, "inspecoes"), false);
  assert.equal(resumoVisivel(c, "visitas_novas"), false);
  assert.equal(resumoVisivel(c, "documentos"), true);
  assert.equal(resumoVisivel({ ...CONFIG_VAZIA, resumo: ["pulso"] }, "pulso"), false);
});

test("ferramenta escondida sai das tabelas e dos totais", () => {
  const d = aplicarFerramentas(exemplo(), { ...CONFIG_VAZIA, ferramentas: ["nao_conformidade", "analise_quimicos"] });
  assert.deepEqual(d.ocultas, ["nao_conformidade", "analise_quimicos"]);
  assert.equal(d.hoje.pendencias_total, 3);
  assert.equal(d.hoje.atrasados_total, 1);
  assert.equal(d.hoje.nc_abertas, null);
  assert.equal(d.atual.nao_conformidade, null);
  assert.equal(d.atual.analise_quimicos, null);
  assert.equal(d.series[0].ncs, null);
  assert.equal(d.series[0].inspecoes, 4);
  // taxa: só inspeções (2 de 4), antes 2 de 10
  assert.equal(taxaGeral(exemplo().atual), 20);
  assert.equal(taxaGeral(d.atual), 50);
  assert.deepEqual(rodapeCard(d.hoje), { pendencias: 3, modulos: 2, texto: "3 pendências em 2 módulos" });
  assert.ok(!linhasSituacao(d).some((l) => l.chave === "nao_conformidade"));
  assert.ok(linhasSituacao(d).some((l) => l.chave === "inspecoes"));
});

test("Apresentação: a Produção por ferramenta e a soma dos documentos ficam sem as escondidas", async () => {
  const { linhasProducao, documentosTodasFerramentas } = await import("@/lib/apresentacao/producao");
  const d = aplicarFerramentas(exemplo(), { ...CONFIG_VAZIA, ferramentas: ["inspecoes", "analise_quimicos"] });
  const l = linhasProducao(d, null, "nenhum", false);
  assert.ok(!l.some((x) => x.chave === "inspecoes" || x.chave === "analise_quimicos"));
  assert.ok(l.some((x) => x.chave === "nao_conformidade"));
  assert.equal(documentosTodasFerramentas(l, "concluidos"), 0);
  assert.equal(documentosTodasFerramentas(linhasProducao(exemplo(), null, "nenhum", false), "concluidos"), 5);
});
