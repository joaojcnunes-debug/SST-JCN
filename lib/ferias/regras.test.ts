import { test } from "node:test";
import assert from "node:assert/strict";
import {
  diaDaSemana, fimParcela, limitesDoPeriodo, periodoEmFoco, resumirPeriodo, retornoParcela, somarAnos, somarDias,
  validarParcelas, type Parcela, type Periodo,
} from "./regras";

const per = (id: string, inicio: string, fim: string, direito = 30): Periodo => ({
  id_periodo: id, id_colaborador: "c1", inicio, fim, dias_direito: direito, observacao: null,
});
const parc = (id_periodo: string, inicio: string, dias: number): Parcela => ({ id_parcela: `${id_periodo}-${inicio}`, id_periodo, inicio, dias, observacao: null });

test("datas: somar dias, anos, fim e retorno da parcela", () => {
  assert.equal(somarDias("2026-12-17", 59), "2027-02-14");
  assert.equal(somarAnos("2024-02-29", 1), "2025-02-28");
  assert.equal(fimParcela("2027-06-07", 16), "2027-06-22");
  assert.equal(retornoParcela("2027-06-07", 16), "2027-06-23");
  assert.equal(diaDaSemana("2027-06-07"), "segunda");
});

test("limites batem com a planilha (fim 17/12/2026 → 14/02, 16/08 e 31/10/2027)", () => {
  const l = limitesDoPeriodo("2026-12-17");
  assert.deepEqual(l, { ideal: "2027-02-14", gestor: "2027-08-16", maxima: "2027-10-31", clt: "2027-12-17" });
  assert.equal(limitesDoPeriodo("2027-09-15").maxima, "2028-07-29");
});

test("situação por prazo quando ainda há dias para programar", () => {
  const p = per("p", "2025-12-18", "2026-12-17");
  assert.equal(resumirPeriodo(p, [], "2026-12-10").situacao, "aquisicao");
  assert.equal(resumirPeriodo(p, [], "2027-01-10").situacao, "em_dia");
  assert.equal(resumirPeriodo(p, [], "2027-02-15").situacao, "ideal");
  assert.equal(resumirPeriodo(p, [], "2027-08-17").situacao, "gestor");
  assert.equal(resumirPeriodo(p, [], "2027-11-01").situacao, "maxima");
  assert.equal(resumirPeriodo(p, [], "2027-12-18").situacao, "dobra");
});

test("programado, gozado, saldo e parcela fora do prazo", () => {
  const p = per("p", "2025-12-18", "2026-12-17");
  const metade = resumirPeriodo(p, [parc("p", "2027-06-07", 16)], "2027-03-01");
  assert.equal(metade.saldo, 14);
  assert.equal(metade.situacao, "ideal");
  const tudo = [parc("p", "2027-06-07", 16), parc("p", "2027-09-06", 14)];
  assert.equal(resumirPeriodo(p, tudo, "2027-03-01").situacao, "programado");
  const r = resumirPeriodo(p, tudo, "2027-06-10");
  assert.equal(r.gozados, 4);
  assert.equal(resumirPeriodo(p, tudo, "2027-10-01").situacao, "gozado");
  assert.equal(resumirPeriodo(p, [parc("p", "2027-11-08", 30)], "2027-03-01").parcelaForaDoPrazo, true);
});

test("período em foco: o mais antigo completo com saldo; senão o em andamento", () => {
  const a = per("a", "2025-12-18", "2026-12-17");
  const b = per("b", "2026-12-18", "2027-12-17");
  const hoje = "2027-01-10";
  const rs = [resumirPeriodo(b, [], hoje), resumirPeriodo(a, [], hoje)];
  assert.equal(periodoEmFoco(rs, hoje)?.periodo.id_periodo, "a");
  const rs2 = [resumirPeriodo(a, [parc("a", "2027-02-01", 30)], hoje), resumirPeriodo(b, [], hoje)];
  assert.equal(periodoEmFoco(rs2, hoje)?.periodo.id_periodo, "b");
  assert.equal(periodoEmFoco([], hoje), null);
});

test("validação da CLT", () => {
  assert.deepEqual(validarParcelas([{ inicio: "2027-06-07", dias: 16 }, { inicio: "2027-09-06", dias: 14 }]).erros, []);
  assert.match(validarParcelas([{ inicio: "2027-06-07", dias: 4 }]).erros.join(), /pelo menos 5/);
  assert.match(validarParcelas([{ inicio: "2027-06-07", dias: 20 }, { inicio: "2027-09-06", dias: 20 }]).erros.join(), /somam 40/);
  assert.match(
    validarParcelas([{ inicio: "2027-06-07", dias: 10 }, { inicio: "2027-07-05", dias: 10 }, { inicio: "2027-08-02", dias: 10 }]).erros.join(),
    /14 dias/,
  );
  assert.match(validarParcelas([{ inicio: "2027-06-07", dias: 16 }, { inicio: "2027-06-15", dias: 5 }]).erros.join(), /sobrepõem/);
  assert.equal(validarParcelas([{ inicio: "2027-06-07", dias: 10 }]).erros.length, 0, "ainda dá para ter uma de 14 depois");
  assert.match(validarParcelas([{ inicio: "2027-06-11", dias: 16 }]).avisos.join(), /sexta/);
});
