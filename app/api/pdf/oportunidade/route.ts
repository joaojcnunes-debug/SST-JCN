import { NextRequest, NextResponse } from "next/server";
import { abrirSessao, agoraBrasilia } from "@/lib/pdf/psicossocial-empresa";
import { LOGO_JCN_DATA_URI } from "@/lib/pdf/logo-jcn";
import { nomeArquivoCartao, validarCartao } from "@/lib/comercial/exportar-cartao";

export const runtime = "nodejs";
export const maxDuration = 60;

const TAMANHO_MAX = 2_000_000;

/**
 * PDF do cartão aberto das Oportunidades (0.3.344, pedido do usuário). O cartão é montado na tela (useComercial junta
 * inspeção, AEP, Conciliação, grupos, planos e vendas) e chega aqui já em texto (`dadosDoCartao`): o PDF é uma cópia do
 * que o vendedor vê, não um documento oficial. Por isso a rota só aceita quem usa o Comercial (comercial_pode_usar),
 * confere os campos (`validarCartao`) e desenha com React, que escapa o texto.
 */
export async function POST(req: NextRequest) {
  const sessao = await abrirSessao();
  if ("recusa" in sessao) return sessao.recusa;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = sessao.supabase as any;

  const { data: pode, error: errPode } = await sb.rpc("comercial_pode_usar");
  if (errPode) return NextResponse.json({ error: errPode.message }, { status: 500 });
  if (!pode) return NextResponse.json({ error: "Sem acesso ao Comercial" }, { status: 403 });

  const texto = await req.text();
  if (texto.length > TAMANHO_MAX) return NextResponse.json({ error: "Cartão grande demais para o PDF" }, { status: 413 });
  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }
  const d = validarCartao(corpo);
  if (!d) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  d.geradoEm = agoraBrasilia();

  try {
    const [{ default: React }, { renderToStaticMarkup }, { OportunidadeTemplate, estiloOportunidade }] = await Promise.all([
      import("react"),
      import("react-dom/server"),
      import("@/components/pdf/templates/OportunidadeTemplate"),
    ]);
    const corpoHtml = renderToStaticMarkup(React.createElement(OportunidadeTemplate, { d, logoUrl: LOGO_JCN_DATA_URI }));
    const titulo = `Oportunidades — ${d.nome}`.replace(/[<>&"]/g, "");
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8" /><title>${titulo}</title><style>${estiloOportunidade()}</style></head><body>${corpoHtml}</body></html>`;
    const { gerarPdf } = await import("@/lib/pdf/gerar-pdf");
    const pdf = await gerarPdf(html, { margens: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" }, numeroPaginas: true });
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${nomeArquivoCartao(d)}.pdf"` },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao gerar o PDF" }, { status: 500 });
  }
}
