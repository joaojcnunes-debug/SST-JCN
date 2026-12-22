// 0.3.430 (v436): identificação da máquina da inspeção, com as marcas * / ** da Relação de Máquinas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { identificacao, valorMarcado } from "@/lib/inspecoes/maquina-identificacao";

const base = {
  marca: "CAF Ltda", modelo: "SFO", numero_serie: null, tag: "MQ-01", tipo: "Serra", ano_fabricacao: 2017,
  potencia: null, tensao: "220 V", cnpj_fabricante: null, endereco_fabricante: null, capacidade: "700 kg/h",
  registro_crea: null, peso: "60 kg", ano_nao_identificado: false, origem_dados: { fabricante: "outra_maquina", peso: "manual" },
};

test("valor com a marca de origem", () => {
  assert.equal(valorMarcado(base, "marca"), "CAF Ltda**");
  assert.equal(valorMarcado(base, "peso"), "60 kg*");
  assert.equal(valorMarcado(base, "capacidade"), "700 kg/h");
  assert.equal(valorMarcado(base, "ano_fabricacao"), "2017");
  assert.equal(valorMarcado(base, "cnpj_fabricante"), "");
});

test("ano não identificado e N/I não levam marca", () => {
  const m = { ...base, ano_fabricacao: null, ano_nao_identificado: true, marca: "Não identificado", origem_dados: { fabricante: "manual", ano_fabricacao: "manual" } };
  assert.equal(valorMarcado(m, "ano_fabricacao"), "Não identificado");
  assert.equal(valorMarcado(m, "marca"), "Não identificado");
});

test("só os campos preenchidos, na ordem da Relação", () => {
  assert.deepEqual(identificacao(base).map((i) => i.rotulo), ["Fabricante", "Modelo", "TAG", "Ano", "Capacidade", "Peso", "Tensão"]);
});

test("máquina antiga (sem as colunas novas) continua aparecendo", () => {
  const antiga = { marca: "Filizola", modelo: "101-S", numero_serie: null, tag: null, tipo: null, ano_fabricacao: null, potencia: null, tensao: "127" };
  assert.deepEqual(identificacao(antiga), [
    { rotulo: "Fabricante", valor: "Filizola" },
    { rotulo: "Modelo", valor: "101-S" },
    { rotulo: "Tensão", valor: "127" },
  ]);
});
