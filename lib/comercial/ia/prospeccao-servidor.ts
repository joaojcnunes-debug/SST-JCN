/**
 * Comercial › assistente IA › prospecção pelo CNPJ (0.3.375, banco v394): monta a prospecção NO SERVIDOR — consulta da
 * Receita, grau de risco da NR-04 (cnae_grau_risco) e os serviços das regras ligadas (comercial_ia_regras_servicos).
 * Usado pela consulta (app/api/comercial/prospectar, sem IA) e pela geração (app/api/comercial/ia): a geração refaz tudo
 * aqui e não confia no que a tela mandou.
 */

import { consultarCnpj } from "@/lib/cnpj/consulta";
import {
  ativaNaReceita, classeDoCnae, digitosCnpj, empresaDoCnpj, servicosDoGrau, type Prospeccao, type RegraServico,
} from "@/lib/comercial/ia/prospectar";

export type ResultadoProspeccao = { ok: true; p: Prospeccao } | { ok: false; status: number; error: string };

// As tabelas da v394 ainda não estão no tipo `Database`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function montarProspeccao(supabase: any, cnpj: string): Promise<ResultadoProspeccao> {
  const digitos = digitosCnpj(cnpj);
  if (digitos.length !== 14) return { ok: false, status: 400, error: "CNPJ deve ter 14 dígitos." };

  const { data: pode } = await supabase.rpc("comercial_pode_usar");
  if (!pode) return { ok: false, status: 403, error: "Sem acesso ao Comercial." };

  const r = await consultarCnpj(digitos);
  if (!r.ok) return r;
  const empresa = empresaDoCnpj(digitos, r.dados);
  if (!ativaNaReceita(empresa)) {
    return { ok: false, status: 422, error: `Este CNPJ não está ativo na Receita (situação: ${empresa.situacao}).` };
  }

  const classe = classeDoCnae(empresa.cnae);
  let grau: number | null = null;
  let denominacao: string | null = null;
  if (classe) {
    const { data: g } = await supabase.from("cnae_grau_risco").select("grau_risco, denominacao").eq("cnae_classe", classe).maybeSingle();
    if (g) {
      grau = Number(g.grau_risco) || null;
      denominacao = g.denominacao ?? null;
    }
  }

  const { data: regras, error } = await supabase
    .from("comercial_ia_regras_servicos").select("id, servico, motivo, graus, obrigatorio, ativo, ordem").eq("ativo", true);
  if (error) return { ok: false, status: 500, error: error.message };
  const servicos = servicosDoGrau((regras ?? []) as RegraServico[], grau);
  if (!servicos.length) {
    return { ok: false, status: 409, error: "Nenhuma regra de serviço ligada para este grau de risco. Peça ao gestor de preços para cadastrar em Orçamentos › Assistente IA." };
  }
  return { ok: true, p: { empresa, classe, grau, denominacao, servicos } };
}
