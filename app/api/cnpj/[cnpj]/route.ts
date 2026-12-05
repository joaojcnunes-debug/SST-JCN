import { NextRequest, NextResponse } from "next/server";
import { consultarCnpj } from "@/lib/cnpj/consulta";

export const runtime = "nodejs";

/**
 * Proxy server-side da consulta de CNPJ.
 *
 * Antes o componente fazia `fetch` direto para a BrasilAPI no navegador, o que
 * quebrava com "Failed to fetch" no app Electron (CSP do renderer bloqueia
 * connect-src externo) e ficava sujeito a CORS/instabilidade no web.
 *
 * Aqui o fetch roda no servidor (sem CORS/CSP) e devolvemos o JSON no mesmo
 * formato que o componente já consome (campos da BrasilAPI). Há um provedor de
 * fallback (CNPJ.ws público) mapeado para os mesmos campos.
 * 0.3.375: a consulta foi para lib/cnpj/consulta.ts (a prospecção do Comercial também usa).
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ cnpj: string }> },
) {
  const { cnpj } = await params;
  const r = await consultarCnpj(cnpj);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json(r.dados, { status: 200 });
}
