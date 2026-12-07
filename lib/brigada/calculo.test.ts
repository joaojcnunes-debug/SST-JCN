import { test } from "node:test";
import assert from "node:assert/strict";
import { brigadistasPara, calcularBc, calcularBrigada, treinamentoExigido, type EntradaBrigada } from "./calculo";
import { OCUPACOES_NT, ocupacaoPorDivisao } from "./nt211";

const regra10 = { tipo: "calcula", ate20: 2, percentual: 10 } as const;
const oc = (d: string) => {
  const o = ocupacaoPorDivisao(d);
  if (!o) throw new Error(d);
  return o;
};
const entrada = (p: Partial<EntradaBrigada> & { pessoas?: number[] }): EntradaBrigada => ({
  ocupacoes: p.ocupacoes ?? ["I-3"],
  historica: p.historica ?? false,
  areaConstruida: p.areaConstruida ?? null,
  modo: p.modo ?? "edificacao",
  turnos: p.turnos ?? 1,
  setores: p.setores ?? [{ nome: "Fábrica", pessoas: p.pessoas ?? [0] }],
});

test("os 3 exemplos da nota *** da NT 2-11 (arredonda para baixo)", () => {
  assert.equal(brigadistasPara(23, regra10).brigadistas, 2);
  assert.equal(brigadistasPara(37, regra10).brigadistas, 3);
  assert.equal(brigadistasPara(65, regra10).brigadistas, 6);
});

test("de 1 a 20 pessoas vale o número fixo; 0 pessoas não exige", () => {
  assert.equal(brigadistasPara(0, regra10).brigadistas, 0);
  assert.equal(brigadistasPara(1, regra10).brigadistas, 2);
  assert.equal(brigadistasPara(20, regra10).brigadistas, 2);
  assert.equal(brigadistasPara(21, regra10).brigadistas, 2);
  assert.equal(brigadistasPara(30, regra10).brigadistas, 3);
  assert.equal(brigadistasPara(70, regra10).brigadistas, 7); // 70 × 0,10 sem erro de vírgula
  assert.match(brigadistasPara(37, regra10).conta, /37 pessoas × 10% = 3,7 → 3/);
});

test("planilha antiga × NT: 147 pessoas por turno", () => {
  // Indústria risco grande (I-3): a planilha dava 14 e a NT também.
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["I-3"], pessoas: [147] })).bvi.totalFormar, 14);
  // Comércio 2 (C-2): a planilha dava 4 (1/30); a NT dá 14.
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["C-2"], pessoas: [147] })).bvi.totalFormar, 14);
  // Escritório (D-1): a planilha dava 2; a NT não exige.
  const d1 = calcularBrigada(entrada({ ocupacoes: ["D-1"], pessoas: [147] }));
  assert.equal(d1.bvi.situacao, "nao_exigivel");
  assert.equal(d1.bvi.totalFormar, 0);
});

test("exceções: A-5 tem 1 fixo; F-1 é 30% (10% se histórica com isenção de canalização)", () => {
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["A-5"], pessoas: [15] })).bvi.totalFormar, 1);
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["A-5"], pessoas: [45] })).bvi.totalFormar, 4);
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["F-1"], pessoas: [21] })).bvi.totalFormar, 6);
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["F-1"], pessoas: [21], historica: true })).bvi.totalFormar, 2);
});

test("não exigíveis do Anexo C e as que remetem à NT 5-04", () => {
  for (const d of ["A-1", "A-2", "A-3", "A-4", "C-1", "D-1", "D-2", "D-3", "E-2", "E-3", "F-2", "F-9", "F-10", "G-1", "G-2", "G-3", "M-1", "M-4", "M-7", "M-8", "M-9"]) {
    assert.equal(oc(d).bvi.tipo, "nao_exigivel", d);
  }
  assert.equal(oc("F-7").bvi.tipo, "nt_504");
  assert.equal(oc("M-6").bvi.tipo, "nt_504");
  // As demais são 2 + 10% (só A-5 e F-1 diferentes).
  for (const o of OCUPACOES_NT) {
    if (o.bvi.tipo !== "calcula" || o.divisao === "A-5" || o.divisao === "F-1") continue;
    assert.deepEqual([o.bvi.ate20, o.bvi.percentual], [2, 10], o.divisao);
  }
});

test("por setor × edificação inteira, e turnos somados", () => {
  const setores = [
    { nome: "Produção", pessoas: [60, 25] },
    { nome: "Escritório", pessoas: [8, 0] },
  ];
  const porSetor = calcularBrigada(entrada({ modo: "setor", turnos: 2, setores }));
  // turno 1: 60 → 6, 8 → 2 = 8; turno 2: 25 → 2 = 2
  assert.deepEqual(porSetor.bvi.turnos.map((t) => t.brigadistas), [8, 2]);
  assert.equal(porSetor.bvi.maiorTurno, 8);
  assert.equal(porSetor.bvi.totalFormar, 10);
  const inteira = calcularBrigada(entrada({ modo: "edificacao", turnos: 2, setores }));
  // turno 1: 68 → 6; turno 2: 25 → 2
  assert.deepEqual(inteira.bvi.turnos.map((t) => t.brigadistas), [6, 2]);
  assert.equal(inteira.bvi.totalFormar, 8);
});

test("mais de uma ocupação: vale a que exige mais (item 7.4)", () => {
  const r = calcularBrigada(entrada({ ocupacoes: ["D-1", "I-2"], pessoas: [50] }));
  assert.equal(r.ocupacao?.divisao, "I-2");
  assert.equal(r.bvi.totalFormar, 5);
  assert.equal(r.comparacao.length, 2);
  assert.match(r.memoria.join(" "), /Item 7\.4/);
  // Só não exigíveis: mostra a situação, sem brigada.
  assert.equal(calcularBrigada(entrada({ ocupacoes: ["D-1", "A-2"], pessoas: [50] })).bvi.situacao, "nao_exigivel");
});

test("bombeiro civil: faixas do Anexo D", () => {
  const i3 = oc("I-3"); // 1 · 2 · Obs3
  assert.equal(calcularBc(i3, null).situacao, "sem_area");
  assert.equal(calcularBc(i3, 4999).situacao, "abaixo_5000");
  assert.equal(calcularBc(i3, 5000).porTurno, 1);
  assert.equal(calcularBc(i3, 10000).porTurno, 1);
  assert.equal(calcularBc(i3, 10001).porTurno, 2);
  assert.equal(calcularBc(i3, 30000).porTurno, 2);
  // acima de 30.000: 2 + 1 a cada 30.000 (fração conta)
  assert.equal(calcularBc(i3, 30001).porTurno, 3);
  assert.equal(calcularBc(i3, 60000).porTurno, 3);
  assert.equal(calcularBc(i3, 60001).porTurno, 4);
  // D-1: não exigível de 5.000 a 10.000
  assert.equal(calcularBc(oc("D-1"), 8000).situacao, "nao_exigivel");
  assert.equal(calcularBc(oc("D-1"), 12000).porTurno, 1);
});

test("bombeiro civil: Obs2 (a cada 15.000), Obs1/7/8 (1 a cada N da área) e o máximo de 8", () => {
  // C-3 shopping: — · 1 · Obs2
  assert.equal(calcularBc(oc("C-3"), 45000).porTurno, 2); // 1 + ceil(15.000/15.000)
  assert.equal(calcularBc(oc("C-3"), 45001).porTurno, 3);
  // J-1: Obs8 = 1 a cada 45.000 m² da área total
  assert.equal(calcularBc(oc("J-1"), 20000).situacao, "nao_exigivel");
  assert.equal(calcularBc(oc("J-1"), 40000).porTurno, 1);
  assert.equal(calcularBc(oc("J-1"), 90001).porTurno, 3);
  // M-5 silos: Obs7 = 1 a cada 30.000
  assert.equal(calcularBc(oc("M-5"), 61000).porTurno, 3);
  // Teto de 8
  const grande = calcularBc(oc("C-3"), 500000);
  assert.equal(grande.porTurno, 8);
  assert.equal(grande.limitado, true);
  // D-5: Obs6 e as temporárias
  assert.equal(calcularBc(oc("D-5"), 50000).situacao, "obs6");
  assert.equal(calcularBc(oc("F-7"), 50000).situacao, "nt_504");
});

test("treinamento e avisos acompanham o resultado", () => {
  const r = calcularBrigada(entrada({ ocupacoes: ["G-4"], pessoas: [30], areaConstruida: 12000 }));
  const t = treinamentoExigido(r).join(" ");
  assert.match(t, /16 h/);
  assert.match(t, /80 h/);
  assert.ok(r.avisos.some((a) => /substitutos/.test(a)));
  // G-4 na NT = G-3 no COSCIP atual
  assert.ok(r.avisos.some((a) => /COSCIP/.test(a) && /G-3/.test(a)));
  const vazio = calcularBrigada(entrada({ ocupacoes: [] }));
  assert.equal(vazio.ocupacao, null);
});

test("tabela: divisões únicas e todas com grupo válido", () => {
  const ds = OCUPACOES_NT.map((o) => o.divisao);
  assert.equal(new Set(ds).size, ds.length);
  assert.equal(ds.length, 58); // A5 B2 C3 D5 E4 F11 G6 H3 I3 J4 L3 M9
  for (const o of OCUPACOES_NT) assert.ok(o.divisao.startsWith(o.grupo), o.divisao);
});
