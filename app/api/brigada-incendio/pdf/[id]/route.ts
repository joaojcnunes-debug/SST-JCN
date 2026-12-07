import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/client";
import type { BrigadaCalculo } from "@/lib/brigada/registro";
import { rotuloRevisao } from "@/lib/brigada/registro";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * PDF do Dimensionamento de Brigada de Incêndio (0.3.386, banco v403). Lê o cálculo sob RLS (quem não tem o módulo não
 * vê) e usa a FOTO salva do resultado, não recalcula: o PDF de um finalizado sai sempre igual ao que foi entregue.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const cookieStore = await cookies();
  const supabase = createSupabaseServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { data: row, error } = await supabase.from("brigada_calculos").select("*").eq("id", id).maybeSingle();
    if (error || !row) return NextResponse.json({ error: "Cálculo não encontrado" }, { status: 404 });
    const c = row as unknown as BrigadaCalculo;

    const [{ data: empresa }, { data: logoRow }] = await Promise.all([
      supabase.from("empresas").select("nome_empresa, cnpj").eq("id_empresa", c.empresa_id).maybeSingle(),
      supabase.from("configuracoes").select("valor").eq("chave", "logo_url").maybeSingle(),
    ]);
    const emp = (empresa ?? {}) as { nome_empresa?: string; cnpj?: string | null };
    const shortId = String(id).replace(/-/g, "").slice(0, 8).toUpperCase();

    const [{ default: React }, { renderToStaticMarkup }, { default: Template }] = await Promise.all([
      import("react"),
      import("react-dom/server"),
      import("@/components/pdf/templates/BrigadaIncendioTemplate"),
    ]);

    const bodyHtml = renderToStaticMarkup(
      React.createElement(Template, {
        empresa: { nome: emp.nome_empresa ?? "—", cnpj: emp.cnpj ?? null },
        edificacao: c.edificacao,
        revisao: rotuloRevisao(c.revisao),
        status: c.status,
        dataCalculo: c.data_calculo,
        responsavel: c.responsavel_tecnico,
        observacoes: c.observacoes,
        entrada: c.entrada,
        foto: c.resultado,
        logoUrl: (logoRow as { valor?: string } | null)?.valor ?? null,
        identificador: `BRIG-${(c.data_calculo ?? "").slice(0, 4)}-${shortId}`,
      }),
    );

    const styleMatch = bodyHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/);
    const headStyle = styleMatch ? styleMatch[1] : "";
    const bodyWithoutStyle = bodyHtml.replace(/<style[^>]*>[\s\S]*?<\/style>/, "");
    const fullHtml = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8" /><title>Dimensionamento de Brigada de Incêndio</title>
<style>${headStyle}</style></head>
<body style="margin:0;padding:0;background:#fff;font-family:Calibri,Arial,Helvetica,sans-serif;color:#111827;">
${bodyWithoutStyle}
</body></html>`;

    const { gerarPdf } = await import("@/lib/pdf/gerar-pdf");
    const pdfBuffer = await gerarPdf(fullHtml, {
      margens: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" },
      numeroPaginas: true,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="brigada-${shortId}.pdf"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Falha ao gerar PDF" }, { status: 500 });
  }
}
