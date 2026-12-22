import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/client";
import { assinarCapitulos, assinarMidiaPdf } from "@/lib/pdf/assinar-midia";
import { montarSignatarioTecnico } from "@/lib/pdf/folha-assinatura-tecnico";
import { notasRodape, rotuloRevisao, valoresTextoRelacao, type RelacaoMaquinas } from "@/lib/relacao-maquinas/registro";
import { formatarDataBR, montarValoresEmpresa } from "@/lib/textos-padrao/variaveis";
import type { TextoPadraoCapitulo } from "@/lib/textos-padrao/types";
import type { Empresa } from "@/lib/supabase/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * PDF da Relação de Máquinas e Equipamentos (0.3.421, banco v428). Lê a relação sob RLS (quem não tem o módulo não vê)
 * e assina as fotos do bucket `fotos` para o Puppeteer baixar. A4 paisagem, 4 máquinas por página.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const cookieStore = await cookies();
  const supabase = createSupabaseServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { data: row, error } = await supabase.from("relacao_maquinas").select("*").eq("id", id).maybeSingle();
    if (error || !row) return NextResponse.json({ error: "Relação não encontrada" }, { status: 404 });
    const r = row as unknown as RelacaoMaquinas;
    const maquinas = Array.isArray(r.maquinas) ? r.maquinas : [];

    const [{ data: empresa }, { data: logoRow }, fotos, { data: rawCaps }, { data: rawUsuario }] = await Promise.all([
      supabase.from("empresas").select("*").eq("id_empresa", r.empresa_id).maybeSingle(),
      supabase.from("configuracoes").select("valor").eq("chave", "logo_url").maybeSingle(),
      assinarMidiaPdf(supabase, maquinas.map((m) => m.foto)),
      // 0.3.426 (v433): Texto Padrão da Relação (capítulos antes/depois da tabela).
      supabase.from("textos_padrao").select("*").eq("modulo", "relacao_maquinas").order("ordem", { ascending: true }),
      supabase.from("usuarios").select("nome").eq("email", user.email).maybeSingle(),
    ]);
    const emp = (empresa ?? {}) as unknown as Empresa;
    const capitulos = await assinarCapitulos(supabase, (rawCaps ?? []) as unknown as TextoPadraoCapitulo[]);
    const valores: Record<string, string> = {
      ...montarValoresEmpresa(empresa ? emp : null),
      ...valoresTextoRelacao(r),
      data_atual: formatarDataBR(new Date().toISOString()),
      usuario_logado: (rawUsuario as { nome?: string | null } | null)?.nome ?? user.email,
    };
    const shortId = String(id).replace(/-/g, "").slice(0, 8).toUpperCase();
    // 0.3.427: folha de assinatura do responsável técnico da relação (selo quando já assinada; senão, linha manual).
    const { signatario, dataHoraAssinatura } = await montarSignatarioTecnico(supabase, {
      tabela: "relacao_maquinas",
      docId: String(id),
      responsavelNome: r.responsavel_tecnico,
    });

    const [{ default: React }, { renderToStaticMarkup }, { default: Template }] = await Promise.all([
      import("react"),
      import("react-dom/server"),
      import("@/components/pdf/templates/RelacaoMaquinasTemplate"),
    ]);

    const bodyHtml = renderToStaticMarkup(
      React.createElement(Template, {
        empresa: { nome: emp.nome_empresa ?? "—", cnpj: emp.cnpj ?? null },
        endereco: r.endereco,
        dataLevantamento: r.data_levantamento,
        revisao: rotuloRevisao(r.revisao),
        status: r.status,
        responsavel: r.responsavel_tecnico,
        observacoes: r.observacoes,
        maquinas,
        fotos,
        notas: notasRodape(maquinas),
        logoUrl: (logoRow as { valor?: string } | null)?.valor ?? null,
        identificador: `RMQ-${(r.data_levantamento ?? "").slice(0, 4)}-${shortId}`,
        capitulos,
        valores,
        empresaCadastro: empresa ? emp : null,
        signatarios: [signatario],
        folhaEmpresa: empresa ? { razaoSocial: emp.nome_empresa ?? "", cnpj: emp.cnpj ?? "" } : null,
        dataHoraAssinatura,
      }),
    );

    const styleMatch = bodyHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/);
    const headStyle = styleMatch ? styleMatch[1] : "";
    const bodyWithoutStyle = bodyHtml.replace(/<style[^>]*>[\s\S]*?<\/style>/, "");
    const fullHtml = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8" /><title>Relação de Máquinas e Equipamentos</title>
<style>${headStyle}</style></head>
<body style="margin:0;padding:0;background:#fff;font-family:Calibri,Arial,Helvetica,sans-serif;color:#111827;">
${bodyWithoutStyle}
</body></html>`;

    const { gerarPdf } = await import("@/lib/pdf/gerar-pdf");
    const pdfBuffer = await gerarPdf(fullHtml, {
      margens: { top: "10mm", bottom: "12mm", left: "10mm", right: "10mm" },
      numeroPaginas: true,
      preferCssPageSize: true,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="relacao-maquinas-${shortId}.pdf"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Falha ao gerar PDF" }, { status: 500 });
  }
}
