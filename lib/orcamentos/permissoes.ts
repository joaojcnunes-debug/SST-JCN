// Permissões do comercial (0.3.420, v427; 0.3.425, v432: o Comercial confidencial). Puro: usado pelas telas e pelos testes.

// 0.3.425 (v432): Acessar, Editar e Excluir na frente — o Comercial é confidencial e só o dono libera (nem Admin entra sozinho).
export const CHAVES_PERMISSAO = ["acessar", "editar", "excluir", "ver_custos", "catalogo", "base_custos", "cadastros", "painel", "assistente_ia", "aprovar_desconto", "permissoes"] as const;
export type ChavePermissao = (typeof CHAVES_PERMISSAO)[number];
export type PermissoesComercial = Record<ChavePermissao, boolean>;
export const SEM_PERMISSAO: PermissoesComercial = Object.fromEntries(CHAVES_PERMISSAO.map((c) => [c, false])) as PermissoesComercial;

/** O que cada permissão libera (tela Permissões e Ajuda). */
export const ROTULO_PERMISSAO: Record<ChavePermissao, { nome: string; libera: string }> = {
  acessar: { nome: "Acessar o Comercial", libera: "Ver o Comercial: oportunidades, Matriz AIHA e orçamentos (sem isso, nem Admin vê)." },
  editar: { nome: "Editar", libera: "Criar e alterar orçamentos, modelos e planos; registrar venda." },
  excluir: { nome: "Excluir", libera: "Apagar orçamento em rascunho, modelo e plano; desfazer venda de outra pessoa." },
  ver_custos: { nome: "Ver custo e margem", libera: "Custo e margem no orçamento e na composição; abre Base de custos e cadastros só para ler." },
  catalogo: { nome: "Mudar preços do catálogo", libera: "Item calculado, ficha de composição, periodicidade e serviço do plano." },
  base_custos: { nome: "Base de custos", libera: "Editar impostos, margem, deslocamento e funções da equipe." },
  cadastros: { nome: "Cadastros de custo", libera: "Editar Clínicas e exames, Equipamentos, Laboratórios e Produtos." },
  painel: { nome: "Painel do comercial", libera: "Conversão, desconto, margem e uso da IA por vendedora." },
  assistente_ia: { nome: "Configurar o Assistente IA", libera: "Assuntos e regras do assistente; uso sem o limite diário." },
  aprovar_desconto: { nome: "Aprovar desconto", libera: "Aprova ou recusa desconto abaixo do piso e recebe o aviso do pedido." },
  permissoes: { nome: "Gerenciar permissões", libera: "Libera quem vê, edita e exclui. Só o dono passa ou tira; quem recebe não mexe no dono nem em outro gestor." },
};

/** Quem mexe em custo enxerga o custo (a mesma regra do banco, comercial_pode). */
export function comImplicacoes(p: PermissoesComercial): PermissoesComercial {
  return { ...p, ver_custos: p.ver_custos || p.catalogo || p.base_custos || p.cadastros };
}

/**
 * 0.3.425 (v432): marcar uma caixa na tela de Permissões. Sem "Acessar" nada vale: desmarcar Acessar tira tudo; marcar
 * qualquer outra liga o Acessar. 0.3.429 (v435): "Gerenciar permissões" só muda quando quem marca é o dono (souDono);
 * para os outros fica como está.
 */
export function marcarPermissao(p: PermissoesComercial, c: ChavePermissao, v: boolean, souDono = false): PermissoesComercial {
  if (c === "permissoes") return souDono ? { ...p, permissoes: v, acessar: p.acessar || v } : p;
  if (c === "acessar" && !v) return { ...(Object.fromEntries(CHAVES_PERMISSAO.map((k) => [k, false])) as PermissoesComercial), permissoes: souDono ? false : p.permissoes };
  return comImplicacoes({ ...p, [c]: v, acessar: c === "acessar" ? v : p.acessar || v });
}

/**
 * 0.3.429 (v435): quem está na tela pode mexer nesta linha? A do dono nunca muda; a de quem também gerencia (inclusive a
 * própria) só o dono muda. É a mesma regra do banco (comercial_salvar_permissoes).
 */
export function podeMexerNaLinha(linha: { dono: boolean; permissoes: boolean }, souDono: boolean): boolean {
  return !linha.dono && (souDono || !linha.permissoes);
}
