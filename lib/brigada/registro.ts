/**
 * Brigada de Incêndio, Etapa 2 (0.3.386, banco v403): o que vai para a tabela `brigada_calculos`.
 * Puro (sem Supabase), testado em registro.test.ts.
 *
 * A "foto" guarda o resultado do momento em que salvou. Depois de FINALIZADO o banco não deixa mudar (trigger), então
 * o laudo entregue continua igual mesmo que a regra do app seja corrigida numa versão futura.
 */
import { calcularBrigada, treinamentoExigido, type EntradaBrigada, type ResultadoBrigada } from "./calculo";

export const REGRA_NT = "NT 2-11 do CBMERJ, versão 01 (Portaria CBMERJ nº 1071/2019), Anexos C e D";

export type StatusBrigada = "rascunho" | "finalizado";

export interface FotoBrigada {
  resultado: ResultadoBrigada;
  treinamento: string[];
  regra: string;
  calculadoEm: string;
}

export interface BrigadaCalculo {
  id: string;
  empresa_id: string;
  edificacao: string;
  revisao: number;
  status: StatusBrigada;
  entrada: EntradaBrigada;
  resultado: FotoBrigada;
  ocupacao: string | null;
  brigadistas_maior_turno: number | null;
  total_formar: number | null;
  bombeiros_civis: number | null;
  responsavel_tecnico: string | null;
  observacoes: string | null;
  data_calculo: string;
  finalizado_em: string | null;
  criado_por: string | null;
  criado_em: string;
  atualizado_por: string | null;
  atualizado_em: string;
}

/** Calcula e monta a foto + as colunas de resumo da lista. */
export function fotografar(entrada: EntradaBrigada, agora = new Date()) {
  const resultado = calcularBrigada(entrada);
  const foto: FotoBrigada = { resultado, treinamento: treinamentoExigido(resultado), regra: REGRA_NT, calculadoEm: agora.toISOString() };
  const exigeBvi = resultado.bvi.situacao === "exigivel";
  return {
    resultado: foto,
    ocupacao: resultado.ocupacao ? `${resultado.ocupacao.divisao} · ${resultado.ocupacao.descricao}` : null,
    brigadistas_maior_turno: exigeBvi ? resultado.bvi.maiorTurno : 0,
    total_formar: exigeBvi ? resultado.bvi.totalFormar : 0,
    bombeiros_civis: resultado.bc.situacao === "exigivel" ? resultado.bc.porTurno : 0,
  };
}

/** Normaliza o nome da edificação para comparar revisões (espaços e maiúsculas não criam uma edificação nova). */
export function chaveEdificacao(nome: string): string {
  return nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

/** Próxima revisão da mesma edificação da mesma empresa: maior + 1 (0 quando é a primeira). */
export function proximaRevisao(existentes: Pick<BrigadaCalculo, "empresa_id" | "edificacao" | "revisao">[], empresaId: string, edificacao: string): number {
  const k = chaveEdificacao(edificacao);
  const revs = existentes.filter((c) => c.empresa_id === empresaId && chaveEdificacao(c.edificacao) === k).map((c) => c.revisao);
  return revs.length ? Math.max(...revs) + 1 : 0;
}

/** O que falta para salvar. Vazio = pode salvar. */
export function pendenciasParaSalvar(d: { empresaId: string | null; edificacao: string }): string[] {
  const p: string[] = [];
  if (!d.empresaId) p.push("Escolha a empresa.");
  if (!d.edificacao.trim()) p.push("Informe a edificação ou unidade.");
  return p;
}

/** O que falta para FINALIZAR (o laudo entregue precisa estar completo). */
export function pendenciasParaFinalizar(d: { empresaId: string | null; edificacao: string; responsavel: string; entrada: EntradaBrigada }): string[] {
  const p = pendenciasParaSalvar(d);
  if (!d.responsavel.trim()) p.push("Informe o responsável técnico.");
  if (d.entrada.ocupacoes.length === 0) p.push("Escolha ao menos uma ocupação.");
  const temGente = d.entrada.setores.some((s) => s.pessoas.some((n) => n > 0));
  const r = calcularBrigada(d.entrada);
  if (r.bvi.situacao === "exigivel" && !temGente) p.push("Informe as pessoas por turno.");
  return p;
}

export const rotuloRevisao = (n: number) => `Rev. ${String(n).padStart(2, "0")}`;
