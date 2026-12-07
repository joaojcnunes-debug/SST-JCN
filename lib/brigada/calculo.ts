/**
 * Brigada de Incêndio — o cálculo da NT 2-11 do CBMERJ (item 7, Anexos C e D). Código puro, testado em calculo.test.ts.
 *
 * Brigadista voluntário (Anexo C), por turno, incluindo terceirizados:
 *  - 1 a 20 pessoas: o número fixo da divisão (2; A-5: 1);
 *  - acima de 20: o percentual da divisão (10%; F-1: 30%) sobre a população fixa, ARREDONDADO PARA BAIXO, como nos três
 *    exemplos da própria NT (23 → 2, 37 → 3, 65 → 6), embora o texto fale em "regra do arredondamento";
 *  - item 7.1: por edificação, setor, pavimento ou compartimento — a pessoa escolhe o modo;
 *  - item 7.4: com mais de uma ocupação, vale a de maior risco (aqui: a que exige mais brigadistas).
 * Bombeiro civil (Anexo D), por turno, pela área total construída: só a partir de 5.000 m²; faixas 5.000–10.000,
 * acima de 10.000 até 30.000 e acima de 30.000 m² (a fração dos "a cada N m²" conta — decisão de 07/12/2026); máximo 8.
 */
import { MAXIMO_BC, OCUPACOES_NT, TREINAMENTO, ocupacaoPorDivisao, type OcupacaoNt, type RegraBvi } from "./nt211";

export const MAX_TURNOS = 4;

export interface SetorBrigada {
  nome: string;
  /** Pessoas por turno (índice = turno), incluindo terceirizados. */
  pessoas: number[];
}

export interface EntradaBrigada {
  /** Divisões da NT 2-11 presentes na edificação. */
  ocupacoes: string[];
  /** Edificação histórica com isenção de canalização (só muda a F-1: 10% em vez de 30%). */
  historica: boolean;
  /** Área total construída, em m² (para o bombeiro civil). */
  areaConstruida: number | null;
  /** "setor": calcula cada setor/pavimento; "edificacao": soma todos os setores e calcula uma vez por turno. */
  modo: "setor" | "edificacao";
  turnos: number;
  setores: SetorBrigada[];
}

export interface ContaBvi {
  rotulo: string;
  pessoas: number;
  brigadistas: number;
  conta: string;
}

export interface TurnoBvi {
  turno: number;
  populacao: number;
  brigadistas: number;
  linhas: ContaBvi[];
}

export type SituacaoBvi = "exigivel" | "nao_exigivel" | "nt_504" | "sem_ocupacao";

export interface ResultadoBvi {
  situacao: SituacaoBvi;
  turnos: TurnoBvi[];
  /** O turno que exige mais. */
  maiorTurno: number;
  /** Soma dos turnos: quantas pessoas formar (cada turno tem a sua brigada). */
  totalFormar: number;
}

export type SituacaoBc = "exigivel" | "nao_exigivel" | "abaixo_5000" | "sem_area" | "nt_504" | "obs6" | "sem_ocupacao";

export interface ResultadoBc {
  situacao: SituacaoBc;
  porTurno: number;
  conta: string;
  /** O cálculo passou de 8 e foi limitado (Anexo D). */
  limitado: boolean;
}

export interface ResultadoBrigada {
  ocupacao: OcupacaoNt | null;
  /** Cada ocupação informada, para mostrar por que a adotada é a de maior risco. */
  comparacao: { divisao: string; descricao: string; bvi: number; bc: number; situacaoBvi: SituacaoBvi }[];
  bvi: ResultadoBvi;
  bc: ResultadoBc;
  memoria: string[];
  avisos: string[];
}

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const inteiro = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

function percentualDa(regra: Extract<RegraBvi, { tipo: "calcula" }>, historica: boolean): number {
  return historica && regra.percentualHistorica != null ? regra.percentualHistorica : regra.percentual;
}

/** Brigadistas voluntários para `pessoas` num turno, pela regra da divisão. Conta em inteiros (sem erro de vírgula). */
export function brigadistasPara(pessoas: number, regra: Extract<RegraBvi, { tipo: "calcula" }>, historica = false): { brigadistas: number; conta: string } {
  const n = inteiro(pessoas);
  if (n === 0) return { brigadistas: 0, conta: "sem pessoas neste turno" };
  if (n <= 20) return { brigadistas: regra.ate20, conta: `${n} ${n === 1 ? "pessoa" : "pessoas"} (de 1 a 20): ${regra.ate20} fixo${regra.ate20 === 1 ? "" : "s"}` };
  const p = percentualDa(regra, historica);
  const bruto = (n * p) / 100;
  const b = Math.max(regra.ate20, Math.floor((n * p) / 100));
  const arred = Number.isInteger(bruto) ? "" : ` → ${b} (arredondado para baixo)`;
  return { brigadistas: b, conta: `${n} pessoas × ${p}% = ${fmt(bruto)}${arred}` };
}

function calcularBvi(o: OcupacaoNt, e: EntradaBrigada): ResultadoBvi {
  const turnos = Math.min(Math.max(inteiro(e.turnos), 1), MAX_TURNOS);
  const vazio = (situacao: SituacaoBvi): ResultadoBvi => ({ situacao, turnos: [], maiorTurno: 0, totalFormar: 0 });
  if (o.bvi.tipo === "nao_exigivel") return vazio("nao_exigivel");
  if (o.bvi.tipo === "nt_504") return vazio("nt_504");
  const regra = o.bvi;
  const lista: TurnoBvi[] = [];
  for (let t = 0; t < turnos; t++) {
    const doTurno = e.setores.map((s, i) => ({ rotulo: s.nome.trim() || `Setor ${i + 1}`, pessoas: inteiro(s.pessoas[t]) }));
    const populacao = doTurno.reduce((a, s) => a + s.pessoas, 0);
    let linhas: ContaBvi[];
    if (e.modo === "edificacao") {
      const r = brigadistasPara(populacao, regra, e.historica);
      linhas = [{ rotulo: "Edificação inteira", pessoas: populacao, ...r }];
    } else {
      linhas = doTurno.filter((s) => s.pessoas > 0).map((s) => ({ ...s, ...brigadistasPara(s.pessoas, regra, e.historica) }));
    }
    lista.push({ turno: t + 1, populacao, brigadistas: linhas.reduce((a, l) => a + l.brigadistas, 0), linhas });
  }
  return {
    situacao: "exigivel",
    turnos: lista,
    maiorTurno: Math.max(0, ...lista.map((t) => t.brigadistas)),
    totalFormar: lista.reduce((a, t) => a + t.brigadistas, 0),
  };
}

const m2 = (n: number) => `${n.toLocaleString("pt-BR")} m²`;

/** Bombeiros civis por turno (Anexo D). */
export function calcularBc(o: OcupacaoNt, area: number | null): ResultadoBc {
  const nada = (situacao: SituacaoBc, conta: string): ResultadoBc => ({ situacao, porTurno: 0, conta, limitado: false });
  if (o.bc.tipo === "nt_504") return nada("nt_504", "Ver NT 5-04 (eventos e estruturas temporárias).");
  if (o.bc.tipo === "obs6") return nada("obs6", "Obs6: bombeiro civil não exigido; todos os agentes carcerários fazem o treinamento de brigada voluntária.");
  if (o.bc.tipo === "nao_exigivel") return nada("nao_exigivel", "Não exigível para esta ocupação, em qualquer área.");
  const a = typeof area === "number" && Number.isFinite(area) && area > 0 ? area : 0;
  if (!a) return nada("sem_area", "Informe a área total construída para calcular o bombeiro civil.");
  if (a < 5000) return nada("abaixo_5000", `${m2(a)}: abaixo de 5.000 m², o bombeiro civil não é exigido.`);

  const r = o.bc;
  let n: number;
  let conta: string;
  if (a <= 10000) {
    n = r.de5a10 ?? 0;
    conta = `${m2(a)} (de 5.000 a 10.000 m²): ${r.de5a10 == null ? "não exigível" : `${n} por turno`}`;
  } else if (a <= 30000) {
    n = r.de10a30 ?? 0;
    conta = `${m2(a)} (acima de 10.000 até 30.000 m²): ${r.de10a30 == null ? "não exigível" : `${n} por turno`}`;
  } else if (r.acima30.tipo === "nao_exigivel") {
    n = 0;
    conta = `${m2(a)} (acima de 30.000 m²): não exigível`;
  } else if (r.acima30.tipo === "mais_um_a_cada") {
    const base = r.de10a30 ?? 0;
    const extra = Math.ceil((a - 30000) / r.acima30.m2);
    n = base + extra;
    conta =
      `${m2(a)} (acima de 30.000 m², ${r.acima30.obs}: mais 1 a cada ${m2(r.acima30.m2)}): ${base} da faixa anterior + ` +
      `${extra} (${m2(a - 30000)} acima de 30.000 ÷ ${m2(r.acima30.m2)}, a fração conta) = ${n} por turno`;
  } else {
    n = Math.ceil(a / r.acima30.m2);
    conta = `${m2(a)} (acima de 30.000 m², ${r.acima30.obs}: 1 a cada ${m2(r.acima30.m2)}): ${m2(a)} ÷ ${m2(r.acima30.m2)}, a fração conta = ${n} por turno`;
  }
  const limitado = n > MAXIMO_BC;
  if (limitado) {
    conta += `; limitado a ${MAXIMO_BC} (máximo do Anexo D)`;
    n = MAXIMO_BC;
  }
  return { situacao: n > 0 ? "exigivel" : "nao_exigivel", porTurno: n, conta, limitado };
}

const PESO_BVI: Record<SituacaoBvi, number> = { exigivel: 3, nt_504: 2, nao_exigivel: 1, sem_ocupacao: 0 };

/** O cálculo completo. Ocupação adotada (item 7.4): a que exige mais brigadistas; empate → mais bombeiros civis. */
export function calcularBrigada(e: EntradaBrigada): ResultadoBrigada {
  const ocupacoes = [...new Set(e.ocupacoes)].map(ocupacaoPorDivisao).filter((o): o is OcupacaoNt => !!o);
  const avisos: string[] = [];
  const memoria: string[] = [];

  if (!ocupacoes.length) {
    return {
      ocupacao: null,
      comparacao: [],
      bvi: { situacao: "sem_ocupacao", turnos: [], maiorTurno: 0, totalFormar: 0 },
      bc: { situacao: "sem_ocupacao", porTurno: 0, conta: "", limitado: false },
      memoria,
      avisos: ["Escolha ao menos uma ocupação da edificação."],
    };
  }

  const calc = ocupacoes.map((o) => ({ o, bvi: calcularBvi(o, e), bc: calcularBc(o, e.areaConstruida) }));
  const melhor = [...calc].sort(
    (x, y) =>
      y.bvi.totalFormar - x.bvi.totalFormar ||
      PESO_BVI[y.bvi.situacao] - PESO_BVI[x.bvi.situacao] ||
      y.bc.porTurno - x.bc.porTurno,
  )[0];
  const { o, bvi, bc } = melhor;

  memoria.push(`Norma: NT 2-11 do CBMERJ (Portaria CBMERJ nº 1071/2019), Anexo C (brigadista voluntário) e Anexo D (bombeiro civil).`);
  if (calc.length > 1) {
    memoria.push(
      `Item 7.4: a edificação tem ${calc.length} ocupações (${calc.map((c) => c.o.divisao).join(", ")}); vale a de maior risco. ` +
        `Adotada a ${o.divisao} (${o.descricao}), a que exige mais.`,
    );
  } else {
    memoria.push(`Ocupação: ${o.divisao} — ${o.descricao}${o.coscip.length ? ` (COSCIP atual: ${o.coscip.join(" / ")})` : ""}.`);
  }

  if (bvi.situacao === "exigivel" && o.bvi.tipo === "calcula") {
    const p = percentualDa(o.bvi, e.historica);
    memoria.push(
      `Brigadista voluntário (Anexo C), por turno, incluindo terceirizados: de 1 a 20 pessoas, ${o.bvi.ate20}; acima de 20, ${p}% da população fixa, ` +
        `arredondado para baixo (exemplos da nota *** da NT: 23 → 2, 37 → 3, 65 → 6).`,
    );
    memoria.push(
      e.modo === "setor"
        ? "Item 7.1: calculado por setor/pavimento (cada setor com a sua conta) e somado por turno."
        : "Item 7.1: calculado pela edificação inteira (soma das pessoas do turno).",
    );
    for (const t of bvi.turnos) {
      if (!t.populacao) continue;
      memoria.push(`Turno ${t.turno}: ${t.linhas.map((l) => `${l.rotulo}: ${l.conta}`).join("; ")} → ${t.brigadistas} brigadista${t.brigadistas === 1 ? "" : "s"}.`);
    }
    if (bvi.turnos.length > 1) memoria.push(`Total a formar (soma dos turnos): ${bvi.totalFormar}.`);
    if (e.historica && o.bvi.percentualHistorica != null) avisos.push("Edificação histórica com isenção de canalização: na F-1 o percentual é 10% (em vez de 30%).");
  } else if (bvi.situacao === "nao_exigivel") {
    memoria.push(`Brigadista voluntário (Anexo C): não exigível para a ${o.divisao}.`);
  } else if (bvi.situacao === "nt_504") {
    memoria.push(`Brigadista voluntário: a NT 2-11 remete a ${o.divisao} à NT 5-04 (eventos e estruturas temporárias).`);
  }
  memoria.push(`Bombeiro civil (Anexo D): ${bc.conta}`);

  if (o.aviso) avisos.push(o.aviso);
  if (bvi.situacao === "exigivel" && bvi.totalFormar > 0) {
    avisos.push(
      "Item 7.1 e nota *: prever substitutos capacitados para férias, licenças e afastamentos — o número acima é o mínimo presente em cada turno.",
    );
  }
  avisos.push("O plano de emergência pode exigir mais brigadistas que o mínimo da NT, por acordo entre o responsável pelo plano e o proprietário.");
  if (o.coscip.length === 0 || o.coscip.some((c) => c !== o.divisao)) {
    avisos.push(
      `A numeração da NT 2-11 (COSCIP de 2018) não é a mesma do COSCIP atual: a ${o.divisao} da NT corresponde a ` +
        `${o.coscip.length ? o.coscip.join(" / ") : "nenhuma divisão"} do COSCIP compilado. Confira com o projeto aprovado no CBMERJ.`,
    );
  }

  return {
    ocupacao: o,
    comparacao: calc.map((c) => ({ divisao: c.o.divisao, descricao: c.o.descricao, bvi: c.bvi.totalFormar, bc: c.bc.porTurno, situacaoBvi: c.bvi.situacao })),
    bvi,
    bc,
    memoria,
    avisos,
  };
}

/** O treinamento exigido (NT 2-11, itens 5.2 e 5.6), conforme o resultado. */
export function treinamentoExigido(r: ResultadoBrigada): string[] {
  const t: string[] = [];
  if (r.bvi.situacao === "exigivel" && r.bvi.totalFormar > 0) {
    t.push(
      `Brigadista voluntário: formação de ${TREINAMENTO.bvi.formacaoHoras} h (${TREINAMENTO.bvi.formacaoDetalhe}) em empresa credenciada no CBMERJ; ` +
        `atualização de ${TREINAMENTO.bvi.atualizacaoHoras} h a cada ${TREINAMENTO.bvi.atualizacaoAnos} ano.`,
    );
    t.push("Requisitos do brigadista: 18 anos, alfabetizado, pertencer à população fixa e atestado médico de aptidão com validade de 1 ano.");
  }
  if (r.bc.situacao === "exigivel" && r.bc.porTurno > 0) {
    t.push(
      `Bombeiro civil: formação de ${TREINAMENTO.bc.formacaoHoras} h, homologação e habilitação no CBMERJ; atualização de ` +
        `${TREINAMENTO.bc.atualizacaoHoras} h a cada ${TREINAMENTO.bc.atualizacaoAnos} anos.`,
    );
  }
  if (r.bc.situacao === "obs6") t.push("D-5: todos os agentes que executam atividades carcerárias fazem o treinamento de brigada voluntária (Obs6).");
  return t;
}

export const ENTRADA_INICIAL: EntradaBrigada = {
  ocupacoes: [],
  historica: false,
  areaConstruida: null,
  modo: "setor",
  turnos: 1,
  setores: [{ nome: "", pessoas: [0] }],
};

/** As divisões em que a brigada voluntária é exigível (para o filtro da lista). */
export const DIVISOES_COM_BVI = OCUPACOES_NT.filter((o) => o.bvi.tipo === "calcula").map((o) => o.divisao);
