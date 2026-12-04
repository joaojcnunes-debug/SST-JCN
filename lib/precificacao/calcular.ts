/**
 * Precificação (0.3.369, Fase 1 — docs/precificacao/FASE1.md): o preço de um serviço a partir dos custos.
 *
 *   preço = custo ÷ (1 − impostos − comissão − margem)        piso = preço × (1 − desconto máximo)
 *   custo = Σ horas da etapa × custo da hora da função + unidades × km × R$/km + custos diretos (+ material, fase 3)
 *   horas da etapa = (fixas + por trabalhador × trab. + por setor × setores + por unidade × unidades + por turma × turmas) × fator
 *   0.3.371 (Fase 3): na etapa com `soma_horas_encontro`, cada turma soma também as horas do encontro (padrão 2 h; o item do
 *   orçamento pode mudar). Encontro psicossocial: turmas × (encontro + 0,5 h de registro).
 *   fator de complexidade: baixa 1,00 · média 1,15 · alta 1,30 (não entra no km)
 *   custo da hora = PJ > 0 ? PJ × (1 + overhead) : (salário × (1 + encargos) + benefícios) ÷ horas produtivas × (1 + overhead)
 *
 * Função pura, sem banco. É a mesma conta de `comercial_calculo_interno` (banco v389), que a vendedora usa sem ver os custos;
 * esta serve à tela do gestor (prévia ao editar) e aos testes (planilha Calculadora-Precificacao-SST.xlsx).
 */

export type Complexidade = "baixa" | "media" | "alta";

export const FATOR_COMPLEXIDADE: Record<Complexidade, number> = { baixa: 1, media: 1.15, alta: 1.3 };

export const ROTULO_COMPLEXIDADE: Record<Complexidade, string> = { baixa: "Baixa", media: "Média", alta: "Alta" };

export interface FuncaoCusto {
  nome: string;
  salario: number;
  encargos_pct: number;
  beneficios: number;
  horas_produtivas_mes: number;
  valor_hora_pj: number;
}

export interface ParametrosCusto {
  impostos_pct: number;
  comissao_pct: number;
  margem_pct: number;
  desconto_max_pct: number;
  overhead_pct: number;
  custo_km: number;
  material_por_participante: number;
  tamanho_max_turma: number;
}

export interface EtapaCusto {
  nome: string;
  funcao: string;
  horas_fixas: number;
  horas_por_trabalhador: number;
  horas_por_setor: number;
  horas_por_unidade: number;
  /** Fase 3 (encontros por turma). */
  horas_por_turma?: number;
  /** 0.3.371 (v391): cada turma soma também as horas do encontro (`Direcionadores.horas_encontro`, padrão 2 h). */
  soma_horas_encontro?: boolean;
}

export interface ComposicaoCusto {
  custo_direto_fixo: number;
  custo_direto_por_trabalhador: number;
  /** Fase 3: trabalhadores × material por participante. */
  usa_material?: boolean;
  /** Padrão true; o encontro psicossocial (fase 3) não usa. */
  aplica_complexidade?: boolean;
}

export interface Direcionadores {
  trabalhadores: number;
  setores: number;
  unidades: number;
  km_por_unidade: number;
  complexidade: Complexidade;
  /** 0.3.371 (v391): a duração do encontro (h) nas etapas com `soma_horas_encontro`. Sem ela, HORAS_ENCONTRO_PADRAO. */
  horas_encontro?: number;
}

/** A duração padrão do encontro psicossocial (h), igual à do banco (v391). */
export const HORAS_ENCONTRO_PADRAO = 2;

/** O cliente de referência do Catálogo de preços (Fase 1). */
export const CLIENTE_REFERENCIA: Direcionadores = { trabalhadores: 50, setores: 5, unidades: 1, km_por_unidade: 30, complexidade: "media" };

export interface EtapaCalculada {
  nome: string;
  funcao: string;
  horas: number;
  custo_hora: number;
  custo: number;
}

export interface ResultadoPreco {
  horas: number;
  custo: number;
  preco: number;
  piso: number;
  impostos: number;
  comissao: number;
  margem: number;
  etapas: EtapaCalculada[];
}

const norm = (s: string) => s.trim().toLowerCase();
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const r3 = (v: number) => Math.round((v + Number.EPSILON) * 1000) / 1000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** O custo de 1 hora da função (com o overhead da versão). 0 = função sem custo. */
export function custoHora(f: FuncaoCusto, overhead: number): number {
  if (num(f.valor_hora_pj) > 0) return num(f.valor_hora_pj) * (1 + num(overhead));
  const horas = num(f.horas_produtivas_mes);
  if (horas <= 0 || (num(f.salario) <= 0 && num(f.beneficios) <= 0)) return 0;
  // Multiplica antes de dividir: 17.100 × 1,3 ÷ 130 = 171 exato (dividir antes deixa uma dízima e o centavo muda).
  return ((num(f.salario) * (1 + num(f.encargos_pct)) + num(f.beneficios)) * (1 + num(overhead))) / horas;
}

/** Turmas = pelo menos uma por unidade; mais quando os trabalhadores passam do tamanho máximo da turma. */
export function turmas(d: Pick<Direcionadores, "trabalhadores" | "unidades">, tamanhoMaxTurma: number): number {
  return Math.max(num(d.unidades), Math.ceil(num(d.trabalhadores) / Math.max(1, num(tamanhoMaxTurma))));
}

export class ErroPreco extends Error {}

/** O preço do item. Lança ErroPreco com a mensagem para a tela (divisor, função ausente ou sem custo). */
export function calcular(entrada: {
  etapas: readonly EtapaCusto[];
  composicao?: Partial<ComposicaoCusto> | null;
  funcoes: readonly FuncaoCusto[];
  parametros: ParametrosCusto;
  dir: Direcionadores;
}): ResultadoPreco {
  const { etapas, funcoes, parametros: p, dir } = entrada;
  const c = entrada.composicao ?? {};
  const trab = Math.max(0, num(dir.trabalhadores));
  const setores = Math.max(0, num(dir.setores));
  const unidades = Math.max(0, num(dir.unidades));
  const km = Math.max(0, num(dir.km_por_unidade));
  const fator = c.aplica_complexidade === false ? 1 : FATOR_COMPLEXIDADE[dir.complexidade] ?? FATOR_COMPLEXIDADE.media;
  const nTurmas = turmas({ trabalhadores: trab, unidades }, p.tamanho_max_turma);
  const encontro = dir.horas_encontro == null ? HORAS_ENCONTRO_PADRAO : Math.max(0, num(dir.horas_encontro));

  let horas = 0;
  let custo = 0;
  const calculadas: EtapaCalculada[] = [];
  for (const e of etapas) {
    const h =
      (num(e.horas_fixas) + num(e.horas_por_trabalhador) * trab + num(e.horas_por_setor) * setores + num(e.horas_por_unidade) * unidades +
        (num(e.horas_por_turma) + (e.soma_horas_encontro ? encontro : 0)) * nTurmas) *
      fator;
    const f = funcoes.find((x) => norm(x.nome) === norm(e.funcao));
    if (!f) throw new ErroPreco(`A etapa "${e.nome}" usa a função "${e.funcao}", que não existe na base de custos da marca.`);
    const ch = custoHora(f, p.overhead_pct);
    if (ch <= 0 && h > 0) throw new ErroPreco(`A função "${f.nome}" está sem custo na base de custos: preencha o salário ou o valor/hora PJ.`);
    horas += h;
    custo += h * ch;
    calculadas.push({ nome: e.nome, funcao: f.nome, horas: r3(h), custo_hora: r2(ch), custo: r2(h * ch) });
  }
  custo +=
    unidades * km * num(p.custo_km) +
    num(c.custo_direto_fixo) +
    num(c.custo_direto_por_trabalhador) * trab +
    (c.usa_material ? trab * num(p.material_por_participante) : 0);

  const divisor = 1 - num(p.impostos_pct) - num(p.comissao_pct) - num(p.margem_pct);
  if (divisor <= 0.2) throw new ErroPreco("Impostos + comissão + margem passam de 80% na base de custos: o preço não fecha.");
  const preco = custo / divisor;
  return {
    horas: r3(horas),
    custo: r2(custo),
    preco: r2(preco),
    piso: r2(preco * (1 - num(p.desconto_max_pct))),
    impostos: r2(preco * num(p.impostos_pct)),
    comissao: r2(preco * num(p.comissao_pct)),
    margem: r2(preco * num(p.margem_pct)),
    etapas: calculadas,
  };
}

/** "11%" ↔ 0,11: os percentuais ficam em fração no banco e em % na tela. */
export const paraPct = (fracao: number) => Math.round(num(fracao) * 10000) / 100;
export const dePct = (pct: number) => Math.round(num(pct) * 100) / 10000;

export const ROTULO_PERIODICIDADE = (meses: number): string =>
  meses === 0 ? "Avulso" : meses === 1 ? "Mensal" : meses === 12 ? "Anual" : meses === 24 ? "Bienal" : `A cada ${meses} meses`;

export const PERIODICIDADES = [0, 1, 6, 12, 24, 36] as const;
