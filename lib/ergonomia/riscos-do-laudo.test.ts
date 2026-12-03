import { test } from "node:test";
import assert from "node:assert/strict";
import { casarSetoresDoLaudo, laudoForaDoPgr, semelhancaSetor, chaveSetor, previaDoLaudo, riscosDoLaudo, tipoDaInspecao, type RiscoGravado, type SetorDoLaudo } from "./riscos-do-laudo";
import { tempoBasico } from "@/lib/riscos/listas";
import { montarBiblioteca } from "@/lib/aep/biblioteca";

const setorAep: SetorDoLaudo = {
  id: "s1",
  nome_setor: "Administração",
  riscos: [
    { id: "r1", tipo: "Ergonômico", risco: "Postura inadequada", classificacao_risco: "De Atenção", medida_preventiva: "Pausas" },
    { id: "r2", tipo: "Acidentes", risco: "  ", classificacao_risco: "Alto" },
  ],
  checklist_organizacional: { assedio: "sim", sobrecarga: "nao" },
  aiha_organizacional: {
    assedio: { probabilidade: "Exposição elevada", severidade: "Irreversíveis", nivel: "Alto" },
    sobrecarga: { probabilidade: "Exposição moderada", severidade: "Severos", nivel: "Moderado" },
  },
};

test("tipoDaInspecao e chaveSetor", () => {
  assert.equal(tipoDaInspecao("Acidentes"), "Acidente");
  assert.equal(tipoDaInspecao("Químico"), "Químico");
  assert.equal(tipoDaInspecao(""), "Ergonômico");
  assert.equal(chaveSetor("  ADMINISTRAÇÃO  Geral "), "administracao geral");
});

test("riscosDoLaudo: riscos com nome e fatores organizacionais 'Sim' com AIHA", () => {
  const r = riscosDoLaudo("AEP", [setorAep]);
  assert.deepEqual(r.map((x) => x.chave), ["aep:s1:r1", "aep:s1:org:assedio"]);
  assert.equal(r[0].dados.nivel_risco, "Baixo");
  // 0.3.348: em lista (JSON), como o editor de risco grava; o "igual" abaixo mostra que o texto solto antigo vale o mesmo.
  assert.equal(r[0].dados.medidas_recomendadas, '["Pausas"]');
  // Sem o contexto da AEP (checklist de gestão e biblioteca), o fator leva só o que levava antes.
  assert.equal(r[1].dados.fonte_geradora, null);
  assert.equal(r[1].dados.tipo_risco, "Psicossocial");
  assert.equal(r[1].dados.agente, "Assédio de qualquer natureza no trabalho");
  assert.equal(r[1].dados.probabilidade, "Exposição elevada");
  assert.equal(r[1].dados.nivel_risco, "Alto");
});

test("previaDoLaudo: casa o setor pelo nome; novo, igual, atualizar e fora do laudo", () => {
  const setores = [{ id_setor: "SET-1", setor_ghe: "ADMINISTRACAO" }];
  const vazia = previaDoLaudo("AEP", [setorAep], setores, []);
  assert.deepEqual(vazia.itens.map((i) => [i.situacao, i.idSetor]), [["novo", "SET-1"], ["novo", "SET-1"]]);

  const gravados: RiscoGravado[] = [
    {
      id_risco: "RSC-1", id_setor: "SET-9", origem_chave: "aep:s1:r1", tipo_risco: "Ergonômico", agente: "Postura inadequada",
      nivel_risco: "Baixo", probabilidade: null, severidade: null, medidas_recomendadas: "Pausas",
    },
    {
      id_risco: "RSC-2", id_setor: "SET-1", origem_chave: "aep:s1:org:assedio", tipo_risco: "Psicossocial",
      agente: "Assédio de qualquer natureza no trabalho", nivel_risco: "Moderado", probabilidade: "Exposição elevada",
      severidade: "Irreversíveis", medidas_recomendadas: null,
    },
    {
      id_risco: "RSC-3", id_setor: "SET-1", origem_chave: "aep:s1:velho", tipo_risco: "Físico", agente: "Ruído",
      nivel_risco: "Baixo", probabilidade: null, severidade: null, medidas_recomendadas: null,
    },
    { id_risco: "RSC-4", id_setor: "SET-1", origem_chave: null, tipo_risco: "Físico", agente: "Calor", nivel_risco: null, probabilidade: null, severidade: null, medidas_recomendadas: null },
  ];
  const p = previaDoLaudo("AEP", [setorAep], setores, gravados);
  assert.equal(p.itens[0].situacao, "igual");
  assert.equal(p.itens[0].idSetor, "SET-9", "fica no setor onde o técnico deixou");
  assert.equal(p.itens[1].situacao, "atualizar");
  assert.deepEqual(p.itens[1].mudou, ["nivel_risco"]);
  assert.deepEqual(p.foraDoLaudo.map((r) => r.id_risco), ["RSC-3"]);
});

test("previaDoLaudo: setor sem par fica para escolher", () => {
  const p = previaDoLaudo("AET", [{ id: "x", nome_setor: "Forno", riscos: [{ id: "a", tipo: "Físico", risco: "Calor", classificacao_risco: "Crítico" }] }], [{ id_setor: "SET-1", setor_ghe: "Administração" }], []);
  assert.equal(p.itens[0].idSetor, null);
  assert.equal(p.itens[0].dados.nivel_risco, "Muito Alto");
  assert.equal(p.itens[0].chave, "aet:x:a");
});

test("setor do laudo: igual vai direto, parecido vem para conferir, sem nenhum sugere criar (com o pré-cadastro)", () => {
  const insp = [{ id_setor: "S1", setor_ghe: "Administrativo" }, { id_setor: "S2", setor_ghe: "Produção" }] as never;
  const cad = [{ nome: "Expedição", descricao: "Carga e descarga" }];
  const itens = [{ setorLaudo: "PRODUCAO" }, { setorLaudo: "producao" }, { setorLaudo: "Administrativ" }, { setorLaudo: "Expedicao" }, { setorLaudo: "teste" }];
  const r = casarSetoresDoLaudo(itens, insp, cad);
  const por = Object.fromEntries(r.map((c) => [c.setorLaudo, c]));
  assert.equal(por["PRODUCAO"].como, "igual");
  assert.equal(por["PRODUCAO"].riscos, 2);
  assert.deepEqual(por["PRODUCAO"].sugestao, { tipo: "existente", idSetor: "S2" });
  assert.equal(por["Administrativ"].como, "parecido");
  assert.deepEqual(por["Administrativ"].sugestao, { tipo: "existente", idSetor: "S1" });
  assert.deepEqual(por["Expedicao"].sugestao, { tipo: "criar", nome: "Expedição", descricao: "Carga e descarga" });
  assert.deepEqual(por["teste"].sugestao, { tipo: "criar", nome: "teste", descricao: null });
  assert.equal(semelhancaSetor("Adm", "Administrativo"), 0.9);
  assert.ok(semelhancaSetor("Teste", "Loja") < 0.8);
});

test("tempoBasico: o tempo da biblioteca vira a opção básica (a do envio ao SGG)", () => {
  assert.equal(tempoBasico("Habitual e permanente"), "Permanente");
  assert.equal(tempoBasico("Habitual e intermitente"), "Intermitente");
  assert.equal(tempoBasico("Intermitente (durante processos de mudança)"), "Intermitente");
  assert.equal(tempoBasico("Eventual"), "Ocasional");
  assert.equal(tempoBasico("habitual"), "Habitual");
  assert.equal(tempoBasico("Outro texto"), "Outro texto");
  assert.equal(tempoBasico("  "), null);
});

test("fator da AEP leva o inventário inteiro para os campos do risco (0.3.348)", () => {
  const biblioteca = montarBiblioteca(
    [{ fator: "assedio", ordem: 1, meio_propagacao: "Relações interpessoais", situacao_padrao: "Normal", tempo_exposicao_padrao: "Habitual e permanente" }],
    [
      { id_item: "F1", fator: "assedio", topico: "fonte", texto: "Gestão autoritária", codigo: "1.4", status: "ativo" },
      { id_item: "F2", fator: "assedio", topico: "fonte", texto: "Fonte bloqueada", codigo: "1.9", status: "bloqueado", padrao: true },
      { id_item: "D1", fator: "assedio", topico: "descricao", texto: "Exposição a condutas abusivas.", status: "ativo", padrao: true },
      { id_item: "N1", fator: "assedio", topico: "danos", texto: "Ansiedade", status: "ativo", padrao: true },
      { id_item: "E1", fator: "assedio", topico: "evidencia", texto: "Relatos de humilhação", status: "ativo" },
      { id_item: "M1", fator: "assedio", topico: "medida", texto: "Canal de denúncia", status: "ativo" },
      { id_item: "R1", fator: "assedio", topico: "medida_recomendada", texto: "Política de prevenção", status: "ativo", padrao: true },
      { id_item: "S1", fator: "assedio", topico: "sugestao", texto: "Treinar lideranças", status: "ativo", padrao: true },
      { id_item: "A1", fator: "assedio", topico: "acao", texto: "Criar comitê", status: "ativo", padrao: true },
      { id_item: "C1", fator: "assedio", topico: "meio", texto: "Relações interpessoais", status: "ativo", padrao: true }, // 0.3.361: por fator
      { id_item: "C2", fator: "assedio", topico: "situacao", texto: "Normal", status: "ativo", padrao: true },
      { id_item: "C3", fator: "assedio", topico: "tempo", texto: "Habitual e permanente", status: "ativo", padrao: true },
    ],
  );
  const setor = {
    ...setorAep,
    inventario: { assedio: { sel: { fonte: ["F1", "F2"], evidencia: ["E1"], medida: ["M1"] }, extra: { acao: ["Ação manual"] } } },
  } as SetorDoLaudo;
  const [, fator] = riscosDoLaudo("AEP", [setor], { gestao: null, biblioteca });
  assert.equal(fator.dados.fator_psicossocial, "Assédio de qualquer natureza no trabalho");
  // A fonte bloqueada que o técnico já tinha marcado continua.
  assert.deepEqual(JSON.parse(fator.dados.fonte_geradora!), ["1.9 — Fonte bloqueada", "1.4 — Gestão autoritária"]);
  assert.deepEqual(fator.dados.meio_propagacao, ["Relações interpessoais"]);
  // 0.3.349: o tempo como está no laudo; a situação da biblioteca (Normal) não vem para o risco.
  assert.equal(fator.dados.tempo_exposicao, "Habitual e permanente");
  assert.equal("situacao" in fator.dados, false);
  assert.deepEqual(JSON.parse(fator.dados.medidas_adotadas!), ["Canal de denúncia"]);
  assert.deepEqual(JSON.parse(fator.dados.medidas_recomendadas!), ["Política de prevenção"]);
  assert.equal(fator.dados.descricao_risco, "Exposição a condutas abusivas.");
  assert.equal(fator.dados.danos_saude, "Ansiedade");
  assert.deepEqual(JSON.parse(fator.dados.evidencias!), ["Relatos de humilhação"]);
  assert.deepEqual(JSON.parse(fator.dados.sugestoes_iniciais!), ["Treinar lideranças"]);
  assert.deepEqual(JSON.parse(fator.dados.acoes_risco!), ["Criar comitê", "Ação manual"]);

  // O risco trazido antes (só agente/nível) aparece como "atualizar", com os campos novos na lista do que muda.
  const gravado: RiscoGravado = {
    id_risco: "RSC-2", id_setor: "SET-1", origem_chave: "aep:s1:org:assedio", tipo_risco: "Psicossocial",
    agente: "Assédio de qualquer natureza no trabalho", nivel_risco: "Alto", probabilidade: "Exposição elevada",
    severidade: "Irreversíveis", medidas_recomendadas: null,
  };
  const p = previaDoLaudo("AEP", [setor], [{ id_setor: "SET-1", setor_ghe: "Administração" }], [gravado], { gestao: null, biblioteca });
  const item = p.itens.find((i) => i.chave === "aep:s1:org:assedio")!;
  assert.equal(item.situacao, "atualizar");
  assert.ok(item.mudou.includes("fonte_geradora") && item.mudou.includes("descricao_risco") && !item.mudou.includes("nivel_risco"));

  // 0.3.349: a situação que o técnico escolheu (ou o "Normal" trazido até a 0.3.348) não conta como mudança.
  const atualizado = { ...gravado, ...item.dados, situacao: "Controlada" } as RiscoGravado;
  const p2 = previaDoLaudo("AEP", [setor], [{ id_setor: "SET-1", setor_ghe: "Administração" }], [atualizado], { gestao: null, biblioteca });
  assert.equal(p2.itens.find((i) => i.chave === "aep:s1:org:assedio")!.situacao, "igual");
});

test("laudoForaDoPgr: só risco da AEP/AET Trivial ou Baixo", () => {
  assert.equal(laudoForaDoPgr({ origem: "AEP", nivel_risco: "Trivial" }), true);
  assert.equal(laudoForaDoPgr({ origem: "AET", nivel_risco: "Baixo" }), true);
  assert.equal(laudoForaDoPgr({ origem: "AEP", nivel_risco: "Moderado" }), false);
  assert.equal(laudoForaDoPgr({ origem: null, nivel_risco: "Baixo" }), false);
});
