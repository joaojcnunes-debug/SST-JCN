import { test } from "node:test";
import assert from "node:assert/strict";
import { documentosTodasFerramentas, faixaParaDatas, FERRAMENTAS, linhasProducao, pendenciasOutrosCards } from "./producao";
import type { IndicadoresSeguranca, ModuloAcesso, ModuloIndicador, NumerosModulo } from "@/lib/indicadores/tipos";

const mes = (a: number, m: number) => a * 12 + (m - 1);
const n = (total: number, concluidos: number): NumerosModulo => ({ total, concluidos, taxa_conclusao: total ? Math.round((1000 * concluidos) / total) / 10 : null });

function ind(
  mods: Partial<Record<ModuloIndicador, NumerosModulo>>,
  hoje: Partial<Record<ModuloIndicador, { pendentes: number; atrasados: number | null }>>,
  semAcesso: ModuloAcesso[] = [],
  extra: { quim?: number; epi?: number; caVencidos?: number; grupos?: number } = {},
): IndicadoresSeguranca {
  const todos: ModuloAcesso[] = ["painel", "conformidade", "nao_conformidade", "aep", "aet", "apreciacao_maquinas", "analise_quimicos", "investigacao_acidente", "epi", "psicossocial", "questionarios_psicossociais", "consolidacao_psicossocial"];
  const acesso = Object.fromEntries(todos.map((m) => [m, !semAcesso.includes(m)])) as Record<ModuloAcesso, boolean>;
  const vazio = Object.fromEntries((["inspecoes", "conformidade", "nao_conformidade", "aep", "aet", "apreciacao_maquinas", "investigacao_acidente", "acoes_5w2h", "drps", "qps"] as ModuloIndicador[]).map((m) => [m, n(0, 0)]));
  return {
    acesso,
    atual: {
      modulos: { ...vazio, ...mods },
      analise_quimicos: extra.quim == null ? null : { analisados: extra.quim, pedem_medicao_aprox: 1 },
      epi: extra.epi == null ? null : { entregas: extra.epi, assinadas: extra.epi, sem_assinatura: 0, trocas_previstas_vencidas: null },
    },
    hoje: {
      modulos: hoje,
      epi: extra.caVencidos == null ? null : { ca_vencidos: extra.caVencidos, ca_vence_30: 0, ca_vence_60: 0, ca_vence_90: 0, abaixo_minimo: 0 },
      psicossocial: extra.grupos == null ? null : { grupos: extra.grupos, itens_enviados_pgr: 4, fatores_mais_confirmados: [] },
    },
  } as unknown as IndicadoresSeguranca;
}

test("faixa de meses vira datas; o fim nunca passa de hoje", () => {
  assert.deepEqual(faixaParaDatas({ ini: mes(2026, 1), fim: mes(2026, 2) }, "2026-12-05"), { inicio: "2026-01-01", fim: "2026-02-28" });
  assert.deepEqual(faixaParaDatas({ ini: mes(2024, 2), fim: mes(2024, 2) }, "2026-12-05"), { inicio: "2024-02-01", fim: "2024-02-29" });
  assert.deepEqual(faixaParaDatas({ ini: mes(2026, 11), fim: mes(2026, 12) }, "2026-12-05"), { inicio: "2026-11-01", fim: "2026-12-05" });
});

test("12 cards: Segurança (9) e Psicossocial (3)", () => {
  assert.equal(FERRAMENTAS.length, 12);
  assert.equal(FERRAMENTAS.filter((f) => f.grupo === "Segurança").length, 9);
  assert.equal(FERRAMENTAS.filter((f) => f.grupo === "Psicossocial").length, 3);
});

test("linhas: concluídos, variação, pendentes de hoje, sem acesso e sem dados por colaborador", () => {
  const atual = ind({ inspecoes: n(4, 3), drps: n(2, 1) }, { inspecoes: { pendentes: 2, atrasados: 1 }, drps: { pendentes: 1, atrasados: null } }, ["aet"], { quim: 5, epi: 7, caVencidos: 2, grupos: 3 });
  const comp = ind({ inspecoes: n(2, 2), drps: n(1, 0) }, {}, ["aet"], { quim: 1, epi: 0 });
  const l = new Map(linhasProducao(atual, comp, "anterior", false).map((x) => [x.chave, x]));
  assert.equal(l.get("inspecoes")!.concluidos, 3);
  assert.equal(l.get("inspecoes")!.variacao!.pct, 50);
  assert.equal(l.get("inspecoes")!.pendentes, 2);
  assert.equal(l.get("inspecoes")!.atrasados, 1);
  assert.equal(l.get("drps")!.taxa, 50);
  assert.equal(l.get("drps")!.atrasados, null);
  assert.equal(l.get("aet")!.acesso, false);
  assert.equal(l.get("aet")!.concluidos, null);
  assert.equal(l.get("analise_quimicos")!.concluidos, 5);
  assert.equal(l.get("analise_quimicos")!.pendentes, null);
  assert.equal(l.get("epi")!.atrasados, 2);
  assert.equal(l.get("sinalizacao")!.concluidos, null);
  assert.match(l.get("sinalizacao")!.detalhe!, /3 grupos/);
  // documentos: inspeções 3 + químicos 5 + DRPS 1 (AET sem acesso, EPI e NC fora)
  assert.equal(documentosTodasFerramentas([...l.values()], "concluidos"), 9);
  assert.equal(documentosTodasFerramentas([...l.values()], "anterior"), 3);

  const comColab = new Map(linhasProducao(atual, comp, "anterior", true).map((x) => [x.chave, x]));
  assert.equal(comColab.get("analise_quimicos")!.semColaborador, true);
  assert.equal(comColab.get("analise_quimicos")!.concluidos, null);
  assert.equal(comColab.get("epi")!.semColaborador, true);
  assert.equal(comColab.get("inspecoes")!.semColaborador, false);

  // Inspeções pela régua do /dashboard (bate com o Resumo)
  const dash = linhasProducao(atual, comp, "anterior", false, { concluidos: 6, anterior: 3, pendentes: 7, atrasados: 2 }).find((x) => x.chave === "inspecoes")!;
  assert.deepEqual([dash.concluidos, dash.anterior, dash.variacao!.pct, dash.pendentes, dash.atrasados], [6, 3, 100, 7, 2]);

  const semComp = linhasProducao(atual, null, "nenhum", false).find((x) => x.chave === "inspecoes")!;
  assert.equal(semComp.variacao, null);
});

test("pendências dos outros cards: sem Inspeções, com Ações 5W2H; atrasados só onde há prazo", () => {
  const d = ind({}, { inspecoes: { pendentes: 9, atrasados: 9 }, nao_conformidade: { pendentes: 2, atrasados: 1 }, acoes_5w2h: { pendentes: 1, atrasados: 1 }, drps: { pendentes: 1, atrasados: null } });
  const p = pendenciasOutrosCards(d)!;
  assert.equal(p.pendentes, 4);
  assert.equal(p.atrasados, 2);
  assert.deepEqual(p.partes, ["2 NCs", "1 ação 5W2H", "1 DRPS"]);
  assert.equal(pendenciasOutrosCards(null), null);
});
