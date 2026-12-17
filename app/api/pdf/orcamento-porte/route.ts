import { NextRequest, NextResponse } from "next/server";
import { abrirSessao } from "@/lib/pdf/psicossocial-empresa";
import { LOGO_JCN_DATA_URI } from "@/lib/pdf/logo-jcn";
import { MARCAS, type MarcaOrcamento } from "@/lib/orcamentos/marcas";
import { planoParaOrcamento, type PrecificacaoOrcamento } from "@/lib/orcamentos/modelo";
import { FAIXAS_PORTE, dadosDaFaixa, htmlTabelaPorte, linhaPorte, nomePlanoDoPorte, servicosDaTabela, servicosDoPorte } from "@/lib/orcamentos/porte";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * PDF da tabela por porte de uma marca (0.3.372, precificação Fase 4). A conta é a do orçamento (comercial_precificar, com o
 * client de quem pede: a vendedora recebe só preço e piso), para cada faixa de lib/orcamentos/porte.ts.
 */
export async function GET(req: NextRequest) {
  const marcaId = (req.nextUrl.searchParams.get("marca") ?? "jcn") as MarcaOrcamento;
  const marca = MARCAS[marcaId];
  if (!marca) return NextResponse.json({ error: "Marca inválida" }, { status: 400 });
  const sessao = await abrirSessao();
  if ("recusa" in sessao) return sessao.recusa;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = sessao.supabase as any;
  try {
    // 0.3.411 (v420): o plano padrão do cadastro (sem ele, o Plano Essencial fixo).
    const pp = await sb.from("comercial_planos_orcamento").select("*").eq("padrao", true).maybeSingle();
    const plano = pp.data ? planoParaOrcamento(pp.data) : null;
    const resultados = await Promise.all(
      FAIXAS_PORTE.map(async (f) => {
        const { data, error } = await sb.rpc("comercial_precificar", { p_marca: marcaId, p_modelo: "essencial", p_dados: dadosDaFaixa(f, plano) });
        if (error) throw new Error(error.message);
        return (data ?? null) as PrecificacaoOrcamento | null;
      }),
    );
    const linhas = FAIXAS_PORTE.map((f, i) => linhaPorte(f, resultados[i]));
    const html = htmlTabelaPorte(marca, linhas, servicosDaTabela(resultados[0], servicosDoPorte(plano)), {
      plano: nomePlanoDoPorte(plano),
      estimado: resultados.some((r) => r?.estimado),
      data: new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      logo: marcaId === "jcn" ? LOGO_JCN_DATA_URI : null,
    });
    const { gerarPdf } = await import("@/lib/pdf/gerar-pdf");
    const pdf = await gerarPdf(html, { preferCssPageSize: true, margens: { top: "0", bottom: "0", left: "0", right: "0" } });
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Tabela-por-porte-${marca.nome}.pdf"` },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao gerar o PDF" }, { status: 500 });
  }
}
