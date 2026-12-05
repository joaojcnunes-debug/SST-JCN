// Comercial › Oportunidades › Prospectar pelo CNPJ (0.3.375, banco v394, Fase 5 da precificação, etapa 3): a CONSULTA,
// sem IA e sem gastar o limite do dia. Devolve a empresa (Receita), a classe CNAE, o grau de risco da NR-04 e os serviços
// que as regras dos gestores de preço indicam. A abordagem é gerada depois em app/api/comercial/ia (ação "prospectar"),
// que refaz esta consulta no servidor.

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/client";
import { montarProspeccao } from "@/lib/comercial/ia/prospeccao-servidor";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createSupabaseServerClient(cookieStore);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const r = await montarProspeccao(supabase, req.nextUrl.searchParams.get("cnpj") ?? "");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ data: r.p });
}
