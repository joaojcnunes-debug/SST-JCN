import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copiarFabricante,
  duplicarMaquina,
  emPaginas,
  formatarCnpj,
  NAO_IDENTIFICADO,
  notasRodape,
  novaMaquina,
  pendenciasParaFinalizar,
  pendenciasParaSalvar,
  proximaRevisao,
  proximaTag,
  RODAPE_NR12,
  valorComMarca,
  type Maquina,
} from "./registro";

const caf = (): Maquina => ({
  ...novaMaquina([], "a"),
  nome: "Moedor de carne",
  fabricante: "CAF Máquinas Indústria Ltda",
  cnpj_fabricante: "56.369.960/0001-88",
  endereco_fabricante: "Av. 70-A, nº 1185, Rio Claro/SP",
  registro_crea: "CREA-SP 1930840",
  peso: "60 kg",
});

test("TAG: começa em MQ-01 e segue o maior número usado", () => {
  assert.equal(proximaTag([]), "MQ-01");
  assert.equal(proximaTag([{ tag: "MQ-01" }, { tag: "MQ-04" }, { tag: "Esteira" }]), "MQ-05");
  assert.equal(proximaTag([{ tag: "mq-09" }]), "MQ-10");
});

test("duplicar: TAG nova e sem foto", () => {
  const m = { ...caf(), foto: "relacao-maquinas/x/a.jpg" };
  const d = duplicarMaquina(m, [m], "b");
  assert.equal(d.tag, "MQ-02");
  assert.equal(d.foto, null);
  assert.equal(d.fabricante, m.fabricante);
});

test("copiar fabricante marca ** só nos campos preenchidos", () => {
  const origem = { ...caf(), registro_crea: NAO_IDENTIFICADO };
  const destino = { ...novaMaquina([origem], "b"), nome: "Amaciador" };
  const r = copiarFabricante(destino, origem);
  assert.equal(r.cnpj_fabricante, "56.369.960/0001-88");
  assert.equal(r.origem.cnpj_fabricante, "outra_maquina");
  assert.equal(r.origem.registro_crea, undefined);
  assert.equal(valorComMarca(r, "cnpj_fabricante"), "56.369.960/0001-88**");
});

test("valor no PDF: marca de origem e traço quando vazio", () => {
  const m = { ...caf(), origem: { peso: "manual" as const } };
  assert.equal(valorComMarca(m, "peso"), "60 kg*");
  assert.equal(valorComMarca(m, "modelo"), "—");
  assert.equal(valorComMarca({ ...m, peso: NAO_IDENTIFICADO }, "peso"), NAO_IDENTIFICADO);
});

test("rodapé: NR-12 sempre; * e ** só quando usados", () => {
  assert.deepEqual(notasRodape([caf()]), [RODAPE_NR12]);
  const n = notasRodape([{ ...caf(), origem: { peso: "manual" } }, copiarFabricante(novaMaquina([], "c"), caf())]);
  assert.equal(n.length, 3);
  assert.ok(n[1].startsWith("* "));
  assert.ok(n[2].startsWith("** "));
});

test("CNPJ ganha máscara com 14 dígitos", () => {
  assert.equal(formatarCnpj("76160274000100"), "76.160.274/0001-00");
  assert.equal(formatarCnpj("123"), "123");
});

test("páginas de 4 colunas", () => {
  assert.deepEqual(emPaginas([1, 2, 3, 4, 5]), [[1, 2, 3, 4], [5]]);
});

test("revisão por empresa e unidade", () => {
  const ex = [
    { empresa_id: "E1", unidade: "Loja A", revisao: 0 },
    { empresa_id: "E1", unidade: " loja  a ", revisao: 1 },
    { empresa_id: "E2", unidade: "Loja A", revisao: 5 },
  ];
  assert.equal(proximaRevisao(ex, "E1", "LOJA A"), 2);
  assert.equal(proximaRevisao(ex, "E1", "Galpão"), 0);
});

test("pendências: TAG repetida trava o salvar; finalizar pede responsável e nome", () => {
  const a = caf();
  const b = { ...caf(), id: "b", nome: "" };
  assert.deepEqual(pendenciasParaSalvar({ empresaId: "E1", unidade: "Loja", maquinas: [a, b] }), ["TAG repetida: MQ-01."]);
  const p = pendenciasParaFinalizar({ empresaId: "E1", unidade: "Loja", responsavel: "", maquinas: [a, { ...b, tag: "MQ-02" }] });
  assert.ok(p.includes("Informe o responsável técnico."));
  assert.ok(p.some((x) => x.includes("MQ-02")));
  assert.ok(pendenciasParaFinalizar({ empresaId: "E1", unidade: "Loja", responsavel: "X", maquinas: [] }).includes("Inclua ao menos uma máquina."));
});
