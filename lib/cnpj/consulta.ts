/**
 * Consulta de CNPJ no servidor (BrasilAPI, com o CNPJ.ws público de reserva), no formato de campos da BrasilAPI.
 *
 * 0.3.375: saiu de app/api/cnpj/[cnpj]/route.ts para ser usada também pela prospecção do assistente IA do Comercial
 * (app/api/comercial/prospectar e app/api/comercial/ia). Só roda no servidor: no navegador a CSP do Electron e o CORS
 * bloqueiam o fetch externo.
 */

export type ResultadoCnpj =
  | { ok: true; dados: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export async function consultarCnpj(cnpj: string): Promise<ResultadoCnpj> {
  const digitos = (cnpj ?? "").replace(/\D/g, "");
  if (digitos.length !== 14) return { ok: false, status: 400, error: "CNPJ deve ter 14 dígitos." };

  // 1) BrasilAPI (formato já esperado pelos componentes)
  try {
    const r = await fetchComTimeout(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`, 8000);
    if (r.status === 404) return { ok: false, status: 404, error: "CNPJ não encontrado na Receita." };
    if (r.ok) return { ok: true, dados: await r.json() };
  } catch {
    // cai para o fallback
  }

  // 2) Fallback: CNPJ.ws público — mapeado para os campos da BrasilAPI
  try {
    const r = await fetchComTimeout(`https://publica.cnpj.ws/cnpj/${digitos}`, 8000);
    if (r.status === 404) return { ok: false, status: 404, error: "CNPJ não encontrado na Receita." };
    if (r.ok) return { ok: true, dados: mapearCnpjWs(await r.json()) };
  } catch {
    // ambos falharam
  }

  return { ok: false, status: 502, error: "Serviço de consulta de CNPJ indisponível no momento." };
}

function fetchComTimeout(url: string, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, {
    signal: ctrl.signal,
    // Sem User-Agent próprio o Node manda um genérico, e a BrasilAPI passou a
    // devolver 403 para ele (medido 29/09: 403 sem UA, 200 com qualquer UA).
    // Aí tudo caía no CNPJ.ws, lento e limitado a 3 consultas/min → 502.
    headers: {
      Accept: "application/json",
      "User-Agent": "sst-jcn/1.0 (+https://sst-jcn.vercel.app)",
    },
  }).finally(() => clearTimeout(t));
}

/** Converte a resposta do CNPJ.ws público para o shape da BrasilAPI. */
function mapearCnpjWs(d: Record<string, unknown>): Record<string, unknown> {
  const est = (d.estabelecimento ?? {}) as Record<string, unknown>;
  const estado = (est.estado ?? {}) as Record<string, unknown>;
  const cidade = (est.cidade ?? {}) as Record<string, unknown>;
  const atividade = (est.atividade_principal ?? {}) as Record<string, unknown>;
  const ddd = (est.ddd1 ?? "") as string;
  const tel = (est.telefone1 ?? "") as string;
  return {
    razao_social: d.razao_social ?? "",
    nome_fantasia: est.nome_fantasia ?? "",
    cep: est.cep ?? "",
    logradouro: [est.tipo_logradouro, est.logradouro].filter(Boolean).join(" ").trim() || "",
    numero: est.numero ?? "",
    complemento: est.complemento ?? "",
    bairro: est.bairro ?? "",
    municipio: cidade.nome ?? "",
    uf: estado.sigla ?? "",
    ddd_telefone_1: [ddd, tel].filter(Boolean).join(" ").trim(),
    email: est.email ?? "",
    cnae_fiscal: atividade.id ?? atividade.subclasse ?? "",
    cnae_fiscal_descricao: atividade.descricao ?? "",
    descricao_situacao_cadastral: est.situacao_cadastral ?? "",
    porte: (d.porte as Record<string, unknown>)?.descricao ?? "",
  };
}
