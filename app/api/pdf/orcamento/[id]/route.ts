import { NextRequest, NextResponse } from "next/server";
import { abrirSessao } from "@/lib/pdf/psicossocial-empresa";
import { LOGO_JCN_DATA_URI } from "@/lib/pdf/logo-jcn";
import { MARCAS } from "@/lib/orcamentos/marcas";
import { rotuloDoModelo, bloqueadoPeloPiso, rotuloNumero, type Orcamento } from "@/lib/orcamentos/modelo";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * PDF de um orçamento do Comercial (0.3.339, banco v375). Relido no servidor com o client de quem pede (a RLS
 * comercial_pode_usar decide); o PDF sai no padrão visual da marca escolhida. A4, páginas montadas no template.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await ctx.params).id);
  const sessao = await abrirSessao();
  if ("recusa" in sessao) return sessao.recusa;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = sessao.supabase as any;

  try {
    const { data, error } = await sb.from("comercial_orcamentos").select("*").eq("id_orcamento", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return NextResponse.json({ error: "Orçamento não encontrado" }, { status: 404 });
    const o = { ...(data as Orcamento), total: Number((data as Orcamento).total) };
    // 0.3.370 (precificação, Fase 2): abaixo do piso, o PDF não sai (o semáforo é gravado pelo banco, não pela tela). A Fase 4
    // traz a aprovação de desconto que libera. Orçamento sem preço sugerido (todos os antigos) segue como sempre.
    // 0.3.372 (v392): com o desconto aprovado pelo gestor para este conteúdo (dados.precificacao.aprovacao, gravado pelo banco), sai.
    if (bloqueadoPeloPiso(o.dados?.precificacao)) {
      return new NextResponse(
        `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8" /><title>PDF bloqueado</title></head><body style="font-family:sans-serif;max-width:40rem;margin:4rem auto;color:#7f1d1d">` +
          `<h1 style="font-size:1.25rem">O PDF deste orçamento está bloqueado</h1>` +
          `<p>O valor está abaixo do piso da base de custos. Volte ao orçamento e ajuste o valor (o semáforo fica amarelo ou verde), ou peça a aprovação do desconto a um gestor de preços.</p>` +
          `<p>Se o desconto já estava aprovado, o orçamento mudou depois da aprovação (valor, itens ou dados do cliente): é preciso pedir de novo.</p></body></html>`,
        { status: 409, headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    }
    const marca = MARCAS[o.marca] ?? MARCAS.jcn;
    const logo = o.marca === "jcn" ? LOGO_JCN_DATA_URI : null;

    const [{ default: React }, { renderToStaticMarkup }, { OrcamentoTemplate, estiloOrcamento }] = await Promise.all([
      import("react"),
      import("react-dom/server"),
      import("@/components/pdf/templates/OrcamentoTemplate"),
    ]);
    const corpo = renderToStaticMarkup(React.createElement(OrcamentoTemplate, { o, marca, logo }));
    const titulo = `Orçamento ${rotuloNumero(o)} — ${o.cliente_nome}`.replace(/[<>&]/g, "");
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8" /><title>${titulo}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${estiloOrcamento(marca)}</style></head><body>${corpo}</body></html>`;

    const { gerarPdf } = await import("@/lib/pdf/gerar-pdf");
    const pdf = await gerarPdf(html, { margens: { top: "0", bottom: "0", left: "0", right: "0" } });
    const nome = `Orcamento-${String(o.numero).padStart(4, "0")}${o.versao > 1 ? `-v${o.versao}` : ""}-${rotuloDoModelo(o.modelo, o.dados)}-${o.cliente_nome}`
      .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${nome}.pdf"` },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao gerar o PDF" }, { status: 500 });
  }
}
