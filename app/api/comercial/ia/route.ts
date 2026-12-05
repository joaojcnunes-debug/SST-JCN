// Comercial › assistente IA (0.3.373, banco v393, Fase 5 da precificação): gera os textos do orçamento, o e-mail de envio e
// o follow-up. A tela manda só a ação e o id do orçamento; o prompt é montado AQUI, a partir do orçamento salvo, só com a
// parte pública (lib/comercial/ia/prompts.ts) — custo e margem nunca vão para a IA. Cada chamada passa pelo limite do dia
// e fica registrada (comercial_ia_reservar/comercial_ia_concluir); o texto gerado vai para o histórico.
// 0.3.374 (etapa 2): "Resumo para o cliente" e "Perguntas que faltam", do cartão das Oportunidades. O cartão é montado na
// tela (useComercial) e chega em texto (`dadosDoCartao`, o mesmo do PDF do cartão); a rota confere com `validarCartao` e
// tira o que é interno (lib/comercial/ia/cartao.ts). As perguntas são do código: a tela manda só os ids das marcadas.

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/client";
import { ACOES_CARTAO, ACOES_ORCAMENTO, fatosDoOrcamento, lerResposta, promptSistema, promptUsuario, type AcaoIa } from "@/lib/comercial/ia/prompts";
import { fatosDasPerguntas, fatosDoCartao, perguntasEscolhidas, temPsicossocial } from "@/lib/comercial/ia/cartao";
import { BASE_LEGAL_PSICOSSOCIAL } from "@/lib/comercial/ia/base-legal";
import { validarCartao } from "@/lib/comercial/exportar-cartao";
import { ErroGroq, gerarComGroq } from "@/lib/comercial/ia/groq";
import type { Orcamento } from "@/lib/orcamentos/modelo";

export const maxDuration = 60;

const TAMANHO_MAX = 2_000_000;

interface Pedido {
  acao?: string;
  id_orcamento?: string;
  id_empresa?: string;
  cartao?: unknown;
  perguntas?: unknown;
}

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  // As funções da v393 ainda não estão no tipo `Database`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createSupabaseServerClient(cookieStore) as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const bruto = await req.text();
  if (bruto.length > TAMANHO_MAX) return NextResponse.json({ error: "Pedido grande demais." }, { status: 413 });
  let body: Pedido;
  try {
    body = JSON.parse(bruto);
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const acao = body.acao as AcaoIa;
  const doOrcamento = ACOES_ORCAMENTO.includes(acao);
  const doCartao = ACOES_CARTAO.includes(acao);
  if ((!doOrcamento && !doCartao) || (doOrcamento && !body.id_orcamento) || (doCartao && !body.id_empresa)) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  // Os fatos do prompt (montados aqui) e o que a tela recebe de volta.
  let fatos: string;
  let baseLegal: string | null = null;
  let estimado = false;
  if (doOrcamento) {
    // O orçamento pela RLS (comercial_pode_usar): quem não usa o Comercial não lê.
    const { data: o, error: erroO } = await supabase.from("comercial_orcamentos").select("*").eq("id_orcamento", body.id_orcamento).maybeSingle();
    if (erroO) return NextResponse.json({ error: erroO.message }, { status: 500 });
    if (!o) return NextResponse.json({ error: "Orçamento não encontrado." }, { status: 404 });
    const orc = o as Orcamento;
    fatos = fatosDoOrcamento(orc);
    estimado = !!orc.dados?.precificacao?.estimado;
  } else {
    const cartao = validarCartao(body.cartao);
    if (!cartao) return NextResponse.json({ error: "Cartão inválido." }, { status: 400 });
    if (acao === "perguntas") {
      const ids = Array.isArray(body.perguntas) ? body.perguntas.filter((x): x is string => typeof x === "string") : null;
      const escolhidas = perguntasEscolhidas(cartao, ids);
      if (!escolhidas.length) return NextResponse.json({ error: "Marque ao menos uma pergunta." }, { status: 400 });
      fatos = fatosDasPerguntas(cartao, escolhidas);
    } else {
      fatos = fatosDoCartao(cartao);
      if (temPsicossocial(cartao)) baseLegal = BASE_LEGAL_PSICOSSOCIAL;
    }
  }

  // Limite do dia + linha de uso (o banco confere o acesso de novo).
  const { data: idUso, error: erroR } = await supabase.rpc("comercial_ia_reservar", {
    p_acao: acao, p_id_orcamento: doOrcamento ? body.id_orcamento : null, p_id_empresa: doCartao ? String(body.id_empresa).slice(0, 200) : null,
  });
  if (erroR) return NextResponse.json({ error: erroR.message }, { status: erroR.code === "42501" ? 403 : 429 });

  const { data: eu } = await supabase.from("usuarios").select("nome").ilike("email", user.email ?? "").maybeSingle();

  let r: Awaited<ReturnType<typeof gerarComGroq>> | null = null;
  try {
    r = await gerarComGroq(promptSistema(acao), promptUsuario(acao, fatos, eu?.nome ?? null, baseLegal));
    const texto = lerResposta(acao, r.conteudo);
    const { data: idTexto, error: erroC } = await supabase.rpc("comercial_ia_concluir", {
      p_id_uso: idUso, p_modelo: r.modelo, p_tokens_entrada: r.tokensEntrada, p_tokens_saida: r.tokensSaida, p_gerado: texto, p_erro: null,
    });
    if (erroC) return NextResponse.json({ error: erroC.message }, { status: 500 });
    return NextResponse.json({ data: { id_texto: idTexto, acao, texto, estimado } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro ao gerar com a IA.";
    await supabase.rpc("comercial_ia_concluir", { p_id_uso: idUso, p_modelo: r?.modelo ?? null, p_tokens_entrada: r?.tokensEntrada ?? 0, p_tokens_saida: r?.tokensSaida ?? 0, p_gerado: null, p_erro: msg,
    });
    if (e instanceof ErroGroq) {
      return NextResponse.json(e.limite ?? { error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
