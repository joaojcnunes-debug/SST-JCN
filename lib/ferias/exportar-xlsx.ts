/**
 * Férias e Escala (0.3.400), Etapa 4: exportar para Excel no formato da planilha do RH.
 *
 * - Aba "Férias": uma linha por parcela do período em foco (ou uma linha sem parcela), com os prazos.
 * - Aba "Escala 5x2": a escala em vigor de cada pessoa; e a aba "Resumo" com quantos por horário.
 *
 * Datas saem como DATA de verdade (número de série do Excel com formato dd/mm/aaaa) e quantidades como NÚMERO:
 * o RH ordena, filtra e soma em cima disso. Quem exporta leva só o que a tela mostra (os filtros valem).
 */
import * as XLSX from "xlsx";
import { ROTULO_SITUACAO, diaDaSemana, fimParcela, retornoParcela, type ResumoPeriodo } from "@/lib/ferias/regras";
import { cargaDiaria, contar, horaBr, horarioBr, type Escala } from "@/lib/ferias/escala";

type Celula = string | number | null;

/** "2027-01-25" → número de série do Excel (dias desde 30/12/1899). */
export function serialExcel(iso: string): number {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

/** Marca de data: vira célula de data na hora de montar a aba. */
interface Data { data: string }
const data = (iso: string | null | undefined): Data | null => (iso ? { data: iso } : null);

function aba(linhas: (Celula | Data)[][], larguras: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(linhas.map((l) => l.map((c) => (c && typeof c === "object" ? serialExcel(c.data) : c))));
  linhas.forEach((l, r) => l.forEach((c, col) => {
    if (c && typeof c === "object") {
      const cel = ws[XLSX.utils.encode_cell({ r, c: col })];
      if (cel) { cel.t = "n"; cel.z = "dd/mm/yyyy"; }
    }
  }));
  ws["!cols"] = larguras.map((wch) => ({ wch }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, linhas.length - 1), c: larguras.length - 1 } }) };
  return ws;
}

export interface PessoaXlsx {
  gestor: string;
  colaborador: string;
  unidade: string;
  setor: string;
}

export interface LinhaFeriasXlsx extends PessoaXlsx {
  admissao: string | null;
  foco: ResumoPeriodo | null;
}

export interface LinhaEscalaXlsx extends PessoaXlsx {
  escala: Escala | null;
}

export const CABECALHO_FERIAS = [
  "GESTOR", "COLABORADOR", "UNIDADE", "SETOR", "DT ADMISSÃO", "PERÍODO AQU. INICIAL", "PERÍODO AQU. FINAL",
  "DATA LIMITE IDEAL", "DATA LIMITE GESTOR", "DATA LIMITE MÁXIMA", "LIMITE CLT (DOBRA)",
  "INÍCIO", "DIA DA SEMANA", "QTD DIAS", "FIM", "RETORNO", "FALTAM PROGRAMAR", "SITUAÇÃO",
];

export function linhasFerias(pessoas: LinhaFeriasXlsx[]): (Celula | Data)[][] {
  const corpo: (Celula | Data)[][] = [];
  for (const p of pessoas) {
    const base: (Celula | Data)[] = [p.gestor, p.colaborador, p.unidade, p.setor, data(p.admissao)];
    const f = p.foco;
    if (!f) {
      corpo.push([...base, null, null, null, null, null, null, null, null, null, null, null, null,
        p.admissao ? "Sem período ainda" : "Sem data de admissão"]);
      continue;
    }
    const periodo = [data(f.periodo.inicio), data(f.periodo.fim), data(f.limites.ideal), data(f.limites.gestor), data(f.limites.maxima), data(f.limites.clt)];
    const fim = [f.saldo, ROTULO_SITUACAO[f.situacao]];
    if (f.parcelas.length === 0) corpo.push([...base, ...periodo, null, null, null, null, null, ...fim]);
    for (const x of f.parcelas) {
      corpo.push([...base, ...periodo, data(x.inicio), diaDaSemana(x.inicio), x.dias,
        data(fimParcela(x.inicio, x.dias)), data(retornoParcela(x.inicio, x.dias)), ...fim]);
    }
  }
  return [CABECALHO_FERIAS, ...corpo];
}

export const CABECALHO_ESCALA = ["GESTOR", "COLABORADOR", "UNIDADE", "SETOR", "ESCALA", "ENTRADA E SAÍDA", "ALMOÇO", "HORAS POR DIA", "COMBINADO COM O COLABORADOR", "VALE DESDE", "OBSERVAÇÃO"];

export function almocoTexto(e: Escala): string {
  return e.almoco_livre ? "Sem horário fixo" : horaBr(e.almoco);
}

export function linhasEscala(pessoas: LinhaEscalaXlsx[]): (Celula | Data)[][] {
  const corpo = pessoas.map((p): (Celula | Data)[] => {
    const e = p.escala;
    if (!e) return [p.gestor, p.colaborador, p.unidade, p.setor, "Sem escala", null, null, null, null, null, null];
    return [p.gestor, p.colaborador, p.unidade, p.setor, e.tipo, horarioBr(e.entrada, e.saida), almocoTexto(e),
      cargaDiaria(e.entrada, e.saida), e.combinado ? "Sim" : "Não", data(e.vale_desde), e.observacao];
  });
  return [CABECALHO_ESCALA, ...corpo];
}

export function linhasResumoEscala(pessoas: LinhaEscalaXlsx[]): Celula[][] {
  const com = pessoas.filter((p) => p.escala).map((p) => p.escala!);
  return [
    ["ENTRADA E SAÍDA", "PESSOAS"],
    ...contar(com, (e) => horarioBr(e.entrada, e.saida)).map((x) => [x.valor, x.qtd]),
    [null, null],
    ["SAÍDA PARA ALMOÇO", "PESSOAS"],
    ...contar(com, almocoTexto).map((x) => [x.valor, x.qtd]),
  ];
}

export function montarXlsxFerias(pessoas: LinhaFeriasXlsx[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, aba(linhasFerias(pessoas), [22, 32, 16, 18, 12, 12, 12, 12, 12, 12, 12, 12, 12, 9, 12, 12, 10, 26]), "Férias");
  return wb;
}

export function montarXlsxEscala(pessoas: LinhaEscalaXlsx[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, aba(linhasEscala(pessoas), [22, 32, 16, 18, 8, 16, 16, 10, 14, 12, 30]), "Escala 5x2");
  XLSX.utils.book_append_sheet(wb, aba(linhasResumoEscala(pessoas), [22, 10]), "Resumo");
  return wb;
}

export function baixarXlsx(wb: XLSX.WorkBook, nome: string) {
  XLSX.writeFile(wb, nome);
}
