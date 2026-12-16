/**
 * Férias e Escala (0.3.400), Etapa 4: o calendário do mês, sem banco e sem tela (testado em calendario.test.ts).
 * Datas como texto "AAAA-MM-DD", contas em UTC (igual a regras.ts).
 */
import { fimParcela, somarDias, type Parcela, type Periodo } from "@/lib/ferias/regras";

export interface DiaDoMes {
  data: string;
  dia: number;
  /** 0 = domingo … 6 = sábado */
  semana: number;
  fimDeSemana: boolean;
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const LETRA_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

/** "2027-01" → "janeiro de 2027". */
export function nomeDoMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return `${NOMES_MES[m - 1]} de ${a}`;
}

/** Mês ("AAAA-MM") somado de N meses (N pode ser negativo). */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** Aceita só "AAAA-MM"; senão devolve o padrão. */
export function mesValido(valor: string | null | undefined, padrao: string): string {
  return valor && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : padrao;
}

export function diasDoMes(mes: string): DiaDoMes[] {
  const [a, m] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => {
    const data = `${mes}-${String(i + 1).padStart(2, "0")}`;
    const semana = new Date(Date.UTC(a, m - 1, i + 1)).getUTCDay();
    return { data, dia: i + 1, semana, fimDeSemana: semana === 0 || semana === 6 };
  });
}

export interface FaixaFerias {
  id_parcela: string;
  inicio: string;
  fim: string;
  dias: number;
}

export interface LinhaCalendario {
  id_colaborador: string;
  /** Parcelas que tocam o mês. */
  faixas: FaixaFerias[];
  /** Dias do mês (AAAA-MM-DD) em que a pessoa está de férias. */
  diasDeFerias: Set<string>;
}

/**
 * Para cada colaborador pedido, as férias que tocam o mês; e, por dia, quantas pessoas estão de férias.
 * Parcela sem período conhecido (ou de outra pessoa) é ignorada.
 */
export function calendarioDoMes(
  idsColaboradores: string[],
  periodos: Pick<Periodo, "id_periodo" | "id_colaborador">[],
  parcelas: Pick<Parcela, "id_parcela" | "id_periodo" | "inicio" | "dias">[],
  mes: string,
): { linhas: LinhaCalendario[]; porDia: Map<string, number> } {
  const dias = diasDoMes(mes);
  const primeiro = dias[0].data;
  const ultimo = dias[dias.length - 1].data;
  const donoDoPeriodo = new Map(periodos.map((p) => [p.id_periodo, p.id_colaborador]));
  const pedidos = new Set(idsColaboradores);
  const porColab = new Map<string, FaixaFerias[]>();
  for (const p of parcelas) {
    const dono = donoDoPeriodo.get(p.id_periodo);
    if (!dono || !pedidos.has(dono) || p.dias <= 0) continue;
    const fim = fimParcela(p.inicio, p.dias);
    if (fim < primeiro || p.inicio > ultimo) continue;
    porColab.set(dono, [...(porColab.get(dono) ?? []), { id_parcela: p.id_parcela, inicio: p.inicio, fim, dias: p.dias }]);
  }
  const porDia = new Map<string, number>(dias.map((d) => [d.data, 0]));
  const linhas = idsColaboradores.map((id) => {
    const faixas = (porColab.get(id) ?? []).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const diasDeFerias = new Set<string>();
    for (const f of faixas) {
      for (let d = f.inicio < primeiro ? primeiro : f.inicio; d <= f.fim && d <= ultimo; d = somarDias(d, 1)) diasDeFerias.add(d);
    }
    for (const d of diasDeFerias) porDia.set(d, (porDia.get(d) ?? 0) + 1);
    return { id_colaborador: id, faixas, diasDeFerias };
  });
  return { linhas, porDia };
}
