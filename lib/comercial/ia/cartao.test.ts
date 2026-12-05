import { test } from "node:test";
import assert from "node:assert/strict";
import { validarCartao, type CartaoExportado } from "@/lib/comercial/exportar-cartao";
import { fatosDasPerguntas, fatosDoCartao, perguntasEscolhidas, perguntasQueFaltam, temPsicossocial, temasDoCartao } from "./cartao";

const metodo = {};
const cartao = (p: Partial<CartaoExportado> = {}): CartaoExportado =>
  validarCartao({
    tipo: "empresa", organizarPor: "setor", nome: "Metalúrgica Boa Vista", cnpj: "12.345.678/0001-90", unidade: "Teresópolis",
    regiao: "Teresópolis/RJ", telefone: "(21) 99999-0000", email: "rh@boavista.com",
    empresasGrupo: [],
    informacoes: ["Inspeção INS-1 concluída 01/12/2026 · feita por Fulano Técnico"],
    servicos: [
      { servico: "AET – Análise Ergonômica do Trabalho", setores: ["Produção", "Expedição"], origens: ["AEP"], justificativa: ["2 setores indicados · 30 trabalhadores expostos", "Há 1 rascunho parado"], situacao: "Oportunidade aberta", venda: "A vender" },
      { servico: "Treinamentos NR", setores: ["Empresa toda"], origens: ["Inspeção (INS-1)"], justificativa: ["NR-35 Trabalho em altura"], situacao: "Oportunidade aberta", venda: "A vender" },
      { servico: "Apreciação de Máquinas (NR-12)", setores: ["Setor não informado"], origens: ["Inspeção"], justificativa: ["Prensa"], situacao: "Vendida", venda: "Vendida por Ana em 02/12/2026" },
      { servico: "Intervenções psicossociais", setores: ["Produção"], origens: ["Conciliação"], justificativa: ["2 intervenções em 1 risco"], situacao: "Oportunidade aberta", venda: "1 de 2 vendidas" },
    ],
    intervencoes: [
      { setor: "Produção", risco: "Sobrecarga", intervencao: "Roda de conversa", modalidade: "Presencial", responsavel: "Psicóloga X", empresas: "", situacao: "Oportunidade aberta", venda: "A vender", metodo },
      { setor: "Expedição", risco: "Sobrecarga", intervencao: "Roda de conversa", modalidade: "Presencial", responsavel: "Psicóloga X", empresas: "", situacao: "Oportunidade aberta", venda: "A vender", metodo },
      { setor: "Produção", risco: "Assédio", intervencao: "Palestra assédio", modalidade: "Online", responsavel: "—", empresas: "", situacao: "Vendida", venda: "Vendida por Ana", metodo },
    ],
    plano: { resumo: "Um tema por mês · 6 meses", linhas: [], continuos: [], cronograma: [{ mes: "jan/27", intervencoes: "Roda de conversa" }, { mes: "fev/27", intervencoes: "—" }] },
    liberacao: null, parecer: "Clima tenso na produção.", geradoEm: "04/12/2026 10:00",
    ...p,
  })!;

test("fatos do cartão: serviços a vender com o motivo, temas e cronograma; sem o que é interno", () => {
  const f = fatosDoCartao(cartao());
  assert.match(f, /Cliente: Metalúrgica Boa Vista/);
  assert.match(f, /- AET – Análise Ergonômica do Trabalho \(setores: Produção, Expedição\): 2 setores indicados/);
  assert.match(f, /- Treinamentos NR: NR-35 Trabalho em altura/);
  assert.match(f, /- Roda de conversa · riscos: Sobrecarga · setores: Produção, Expedição · Presencial/);
  assert.match(f, /Cronograma: jan\/27: Roda de conversa$/m);
  assert.match(f, /Parecer técnico da equipe: Clima tenso/);
  for (const proibido of ["12.345.678", "99999", "rh@boavista", "Fulano", "Psicóloga X", "Prensa", "Palestra assédio", "rascunho parado", "Vendida", "A vender"]) {
    assert.ok(!f.includes(proibido), `vazou: ${proibido}`);
  }
  // A linha de contagem das intervenções não se repete na lista de serviços (os temas já estão embaixo).
  assert.ok(!f.includes("2 intervenções em 1 risco"));
});

test("temas: junta por intervenção, sem as vendidas", () => {
  assert.deepEqual(temasDoCartao(cartao()).map((t) => t.tema), ["Roda de conversa"]);
  assert.ok(temPsicossocial(cartao()));
  assert.ok(!temPsicossocial(cartao({ intervencoes: [], servicos: [] })));
});

test("perguntas que faltam: as de sempre e as dos serviços a vender (o vendido não pergunta)", () => {
  const ids = perguntasQueFaltam(cartao()).map((p) => p.id);
  assert.deepEqual(ids, ["trabalhadores", "unidades", "complexidade", "aet_setores", "treinamentos", "psicossocial"]);
  assert.ok(!ids.includes("maquinas"));
  assert.ok(!ids.includes("setor_nao_informado"));
});

test("perguntas: grupo pergunta por empresa; setor não informado em serviço a vender", () => {
  const c = cartao({ tipo: "grupo", intervencoes: [], servicos: [{ servico: "Medição", setores: ["Setor não informado"], origens: [], justificativa: [], situacao: "Revisão recomendada", venda: "" }] });
  const p = perguntasQueFaltam(c);
  assert.match(p[0].pergunta, /cada empresa do grupo/);
  assert.ok(p.some((x) => x.id === "setor_nao_informado" && x.pergunta.includes("Medição")));
});

test("perguntas escolhidas: só ids conhecidos, na ordem do código; o texto vai numerado", () => {
  const c = cartao();
  const e = perguntasEscolhidas(c, ["psicossocial", "inventada", "trabalhadores"]);
  assert.deepEqual(e.map((x) => x.id), ["trabalhadores", "psicossocial"]);
  assert.equal(perguntasEscolhidas(c, null).length, 6);
  const f = fatosDasPerguntas(c, e);
  assert.match(f, /1\. Quantos trabalhadores a empresa tem hoje, no total\?/);
  assert.match(f, /2\. Quantos trabalhadores participariam dos encontros/);
  assert.ok(!f.includes("inventada"));
});

test("perguntas: DRPS sem intervenções pergunta do questionário, não dos encontros", () => {
  const c = cartao({ intervencoes: [], plano: null, servicos: [{ servico: "DRPS / Questionário Psicossocial", setores: [], origens: [], justificativa: [], situacao: "Oportunidade aberta", venda: "" }] });
  const ids = perguntasQueFaltam(c).map((p) => p.id);
  assert.ok(ids.includes("questionario"));
  assert.ok(!ids.includes("psicossocial"));
});
