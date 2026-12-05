/**
 * Comercial › assistente IA › "Prospectar pelo CNPJ" (0.3.375, banco v394, Fase 5 da precificação, etapa 3).
 *
 * Módulo puro (testado). O servidor consulta o CNPJ na Receita (lib/cnpj/consulta.ts), tira a classe do CNAE, busca o
 * grau de risco da NR-04 (tabela cnae_grau_risco) e as regras de serviço que os gestores de preço cadastram
 * (comercial_ia_regras_servicos). QUEM DECIDE os serviços é o código, aqui (`servicosDoGrau`); a IA só redige a abordagem.
 *
 * Para a IA só vai o que serve à abordagem: nome, cidade, atividade, porte, grau e os serviços com o motivo. Endereço,
 * telefone, e-mail e sócios ficam de fora.
 */

export interface RegraServico {
  id: string;
  servico: string;
  motivo: string;
  /** Graus de risco (1 a 4) em que a regra vale; null = todos. */
  graus: number[] | null;
  obrigatorio: boolean;
  ativo: boolean;
  ordem: number;
}

export interface EmpresaCnpj {
  cnpj: string;
  razao: string;
  fantasia: string;
  municipio: string;
  uf: string;
  cnae: string;
  cnaeDescricao: string;
  porte: string;
  situacao: string;
}

export interface Prospeccao {
  empresa: EmpresaCnpj;
  classe: string | null;
  grau: number | null;
  /** A denominação da classe na NR-04 (quando a tabela tem). */
  denominacao: string | null;
  servicos: RegraServico[];
}

const limpar = (s: unknown, max = 200) =>
  String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

export const digitosCnpj = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

export function fmtCnpj(s: string): string {
  const d = digitosCnpj(s);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : s;
}

/** A chave do histórico da prospecção em comercial_ia_textos.id_empresa. */
export const chaveProspeccao = (cnpj: string) => `cnpj:${digitosCnpj(cnpj)}`;

/**
 * Classe CNAE de 5 dígitos (a granularidade da NR-04). A BrasilAPI devolve a subclasse como NÚMERO, e as subclasses que
 * começam com 0 (agricultura, 0111-3/01) chegam com 6 dígitos: completa com o zero da frente antes de cortar.
 */
export function classeDoCnae(cnae: unknown): string | null {
  let d = String(cnae ?? "").replace(/\D/g, "");
  if (d.length === 6) d = `0${d}`;
  return d.length >= 5 ? d.slice(0, 5) : null;
}

/** Os campos da BrasilAPI (ou do CNPJ.ws mapeado) que a prospecção usa. */
export function empresaDoCnpj(cnpj: string, d: Record<string, unknown>): EmpresaCnpj {
  return {
    cnpj: digitosCnpj(cnpj),
    razao: limpar(d.razao_social, 200),
    fantasia: limpar(d.nome_fantasia, 200),
    municipio: limpar(d.municipio, 80),
    uf: limpar(d.uf, 2),
    cnae: limpar(d.cnae_fiscal, 20),
    cnaeDescricao: limpar(d.cnae_fiscal_descricao, 200),
    porte: limpar(d.porte, 60),
    situacao: limpar(d.descricao_situacao_cadastral, 40),
  };
}

/** Sem situação informada, conta como ativa (o CNPJ.ws às vezes não traz). */
export const ativaNaReceita = (e: EmpresaCnpj) => !e.situacao || /^ativa$/i.test(e.situacao);

/**
 * Os serviços a oferecer: as regras ligadas que valem para o grau (as de "todos os graus" sempre; as de graus específicos
 * só quando o grau é conhecido e está na lista). Obrigatórios primeiro, depois pela ordem cadastrada.
 */
export function servicosDoGrau(regras: readonly RegraServico[], grau: number | null): RegraServico[] {
  return regras
    .filter((r) => r.ativo && (!r.graus || r.graus.length === 0 || (grau != null && r.graus.includes(grau))))
    .sort((a, b) => Number(b.obrigatorio) - Number(a.obrigatorio) || a.ordem - b.ordem || a.servico.localeCompare(b.servico));
}

export function nomeDaEmpresa(e: EmpresaCnpj): string {
  return e.fantasia && e.fantasia.toLowerCase() !== e.razao.toLowerCase() ? `${e.fantasia} (${e.razao})` : e.razao;
}

/** Os fatos que a IA pode usar na abordagem. */
export function fatosDaProspeccao(p: Prospeccao): string {
  const e = p.empresa;
  const l: string[] = [];
  l.push(`Cliente: ${e.fantasia || e.razao}`);
  if (e.fantasia && e.razao && e.fantasia.toLowerCase() !== e.razao.toLowerCase()) l.push(`Razão social: ${e.razao}`);
  if (e.municipio) l.push(`Cidade: ${e.municipio}${e.uf ? `/${e.uf}` : ""}`);
  if (e.cnaeDescricao) l.push(`Atividade principal: ${e.cnaeDescricao}`);
  if (e.porte) l.push(`Porte: ${e.porte}`);
  if (p.grau != null) l.push(`Grau de risco da atividade (NR-04): ${p.grau}`);
  if (p.servicos.length) {
    l.push("Serviços para oferecer (com o motivo):");
    for (const s of p.servicos) l.push(`- ${limpar(s.servico, 120)}${s.obrigatorio ? " (obrigatório)" : ""}: ${limpar(s.motivo, 500)}`);
  }
  return l.join("\n");
}
