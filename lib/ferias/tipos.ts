/** Férias e Escala (v410): setor de uma unidade. */
export interface RhSetor {
  id_setor: string;
  id_unidade: string;
  nome: string;
  ordem: number;
  ativo: boolean;
  criado_por: string | null;
  criado_em: string;
}

/** Quem responde por um setor (e-mail em minúsculas). */
export interface RhResponsavel {
  id_setor: string;
  usuario_email: string;
  criado_por: string | null;
  criado_em: string;
}

/** "2024-11-04" → "04/11/2024"; vazio → "—". */
export function dataBr(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : "—";
}

/** Tempo de casa por extenso curto: "2 anos e 1 mês", "5 meses", "menos de 1 mês". */
export function tempoDeCasa(admissao: string | null | undefined, hoje = new Date()): string {
  if (!admissao) return "—";
  const [a, m, d] = admissao.slice(0, 10).split("-").map(Number);
  if (!a || !m || !d) return "—";
  let meses = (hoje.getFullYear() - a) * 12 + (hoje.getMonth() + 1 - m);
  if (hoje.getDate() < d) meses -= 1;
  if (meses < 0) return "—";
  if (meses === 0) return "menos de 1 mês";
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const pA = anos ? `${anos} ${anos === 1 ? "ano" : "anos"}` : "";
  const pM = resto ? `${resto} ${resto === 1 ? "mês" : "meses"}` : "";
  return [pA, pM].filter(Boolean).join(" e ");
}
