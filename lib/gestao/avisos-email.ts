// v295 — E-mail dos avisos da Gestão (atribuição, seguidor, status, comentário, menção).
// Os avisos nascem por gatilho no banco (gestao_notificacoes); o worker /api/gestao/google/sync
// (agendador, 1/min) chama enviarAvisosPendentes: reserva no banco (sem duplicar entre chamadas),
// envia pelo Gmail (JCN, SMTP com senha de app) ou pelo Resend e marca enviado/erro. Sem nenhum
// dos dois não reserva nada (nada se perde).

import type { createSupabaseServiceClient } from "@/lib/supabase/client";

type Svc = ReturnType<typeof createSupabaseServiceClient>;

export interface AvisoReservado {
  id: string;
  destinatario: string;
  nome: string | null;
  tipo: string;
  titulo: string;
  id_tarefa: string | null;
  id_quadro: string | null;
  tarefa_titulo: string | null;
  quadro_nome: string | null;
  prazo: string | null;
  /** v298: corpo do e-mail da ação "enviar e-mail" das automações. */
  mensagem?: string | null;
}

const ROTULO_TIPO: Record<string, string> = {
  atribuicao: "Você foi atribuído a uma tarefa",
  seguidor: "Você agora segue uma tarefa",
  status: "Uma tarefa sua mudou de status",
  comentario: "Novo comentário numa tarefa sua",
  mencao: "Você foi mencionado num comentário",
  comentario_atribuido: "Um comentário foi atribuído a você",
  prazo_atendimento: "Prazo de atendimento de uma tarefa",
  quadro: "Nova tarefa num quadro seu",
  prazo: "Prazo de uma tarefa sua",
  automacao: "Mensagem automática da Gestão",
  etapa: "Uma tarefa entrou numa coluna que você segue",
  // 0.3.338 (v374): empresa ou serviço que entrou nas Oportunidades do Comercial.
  comercial: "Nova oportunidade no Comercial",
  // 0.3.372 (v392): pedido de aprovação de desconto (para os gestores de preço) e a decisão (para quem pediu).
  comercial_desconto: "Aprovação de desconto de orçamento",
  // 0.3.400 (v413): prazos e lembretes de férias (RH e responsáveis do setor).
  ferias: "Aviso de férias",
};

function esc(s: string | null | undefined): string {
  return (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function fmtData(iso: string | null): string | null {
  if (!iso) return null;
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : null;
}

/** Link direto para a tarefa (a página /gestao abre quadro + tarefa por query). */
import { linkTarefa } from "@/lib/gestao/link-tarefa";
// O link mora em lib/gestao/link-tarefa.ts (puro, também usado no navegador); reexportado aqui para os e-mails e o teste.
export { linkTarefa } from "@/lib/gestao/link-tarefa";

/** Assunto + HTML do e-mail. Função pura (testada). */
/** 0.3.338: o aviso do Comercial (v374) leva às Oportunidades; os demais, à tarefa da Gestão. */
export function linkDoAviso(appUrl: string, a: Pick<AvisoReservado, "tipo" | "id_quadro" | "id_tarefa">): string {
  const base = appUrl.replace(/\/+$/, "");
  if (a.tipo === "comercial") return `${base}/comercial`;
  if (a.tipo === "comercial_desconto") return `${base}/comercial-orcamentos?situacao=aguardando_aprovacao`;
  if (a.tipo === "ferias") return `${base}/ferias/ferias`;
  return linkTarefa(appUrl, a);
}

export function montarEmailAviso(a: AvisoReservado, appUrl: string): { assunto: string; html: string } {
  const comercial = a.tipo === "comercial" || a.tipo === "comercial_desconto";
  const ferias = a.tipo === "ferias";
  const area = comercial ? "Comercial JCN Consultoria" : ferias ? "Férias e Escala JCN Consultoria" : "Gestão JCN Consultoria";
  const assunto = `[${area}] ${a.titulo}`.slice(0, 200);
  const primeiro = (a.nome ?? "").trim().split(/\s+/)[0];
  const linhas: [string, string][] = [];
  if (a.tarefa_titulo) linhas.push(["Tarefa", a.tarefa_titulo]);
  if (a.quadro_nome) linhas.push(["Quadro", a.quadro_nome]);
  const prazo = fmtData(a.prazo);
  if (prazo) linhas.push(["Prazo", prazo]);
  const tabela = linhas
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#6b7280;">${esc(k)}</td><td style="padding:4px 0;color:#111827;font-weight:600;">${esc(v)}</td></tr>`)
    .join("");
  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${area}</title></head>
<body style="margin:0;padding:0;background:#f0f9ff;font-family:Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 16px;">
    <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr><td style="background:#0284c7;padding:18px 24px;color:#ffffff;font-size:16px;font-weight:700;">${area}</td></tr>
      <tr><td style="padding:24px;">
        <p style="margin:0 0 6px;color:#6b7280;font-size:13px;">${esc(ROTULO_TIPO[a.tipo] ?? "Aviso da Gestão")}</p>
        <h2 style="margin:0 0 16px;font-size:18px;line-height:1.35;color:#111827;">${primeiro ? `${esc(primeiro)}, ` : ""}${esc(a.titulo)}</h2>
        ${a.mensagem ? `<p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#374151;white-space:pre-line;">${esc(a.mensagem)}</p>` : ""}
        ${tabela ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;font-size:14px;">${tabela}</table>` : ""}
        <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#0284c7;border-radius:8px;">
          <a href="${esc(linkDoAviso(appUrl, a))}" style="display:inline-block;padding:11px 24px;font-weight:700;color:#ffffff;text-decoration:none;font-size:14px;">${a.tipo === "comercial_desconto" ? "Abrir os orçamentos →" : comercial ? "Abrir as Oportunidades →" : ferias ? "Abrir as Férias →" : "Abrir no painel →"}</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="padding:12px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;">
        ${comercial ? "Você recebe este e-mail porque tem acesso ao módulo Comercial." : ferias ? "Você recebe este e-mail porque é do RH ou responsável pelo setor desta pessoa." : "Você recebe este e-mail porque é responsável, seguidor ou foi mencionado nesta tarefa."}<br>© JCN Consultoria · SST JCN
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  return { assunto, html };
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Por onde o e-mail sai. JCN (sem domínio próprio): Gmail por SMTP com senha de app
 * (GMAIL_USER + GMAIL_APP_PASSWORD) — o remetente é a própria conta Gmail, ~500 e-mails/dia.
 * Sem Gmail, Resend (RESEND_API_KEY), como no painel. Sem nenhum dos dois: só o sino.
 */
export type CanalEmail =
  | { tipo: "gmail"; usuario: string; senha: string; nome: string }
  | { tipo: "resend"; chave: string; from: string };

export function escolherCanalEmail(env: Record<string, string | undefined>): CanalEmail | null {
  const usuario = env.GMAIL_USER?.trim();
  // A senha de app vem em 4 grupos com espaço ("abcd efgh ijkl mnop"); o SMTP quer sem espaço.
  const senha = env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (usuario && senha) return { tipo: "gmail", usuario, senha, nome: env.EMAIL_REMETENTE_NOME?.trim() || "SST JCN Consultoria" };
  const chave = env.RESEND_API_KEY?.trim();
  if (chave) return { tipo: "resend", chave, from: env.FROM_EMAIL ?? "SST JCN Consultoria <onboarding@resend.dev>" };
  return null;
}

type Enviar = (para: string, assunto: string, html: string) => Promise<string | null>; // null = ok

async function criarEnvio(canal: CanalEmail): Promise<{ enviar: Enviar; fechar: () => void; pausaMs: number }> {
  if (canal.tipo === "gmail") {
    const nodemailer = (await import("nodemailer")).default;
    const t = nodemailer.createTransport({
      service: "gmail",
      pool: true,
      maxConnections: 1,
      auth: { user: canal.usuario, pass: canal.senha },
    });
    return {
      enviar: async (para, assunto, html) => {
        try {
          await t.sendMail({ from: { name: canal.nome, address: canal.usuario }, to: para, subject: assunto, html });
          return null;
        } catch (e) {
          // Sem a senha no texto: o nodemailer não a inclui na mensagem de erro.
          return (e instanceof Error ? e.message : "falha").slice(0, 200);
        }
      },
      fechar: () => t.close(),
      pausaMs: 300,
    };
  }
  return {
    enviar: async (para, assunto, html) => {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${canal.chave}` },
          body: JSON.stringify({ from: canal.from, to: para, subject: assunto, html }),
          signal: AbortSignal.timeout(10_000),
        });
        return res.ok ? null : `HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`;
      } catch (e) {
        return e instanceof Error ? e.name : "falha";
      }
    },
    fechar: () => {},
    pausaMs: 550, // limite do Resend: 2 envios/segundo
  };
}

/** Envia até `limite` avisos pendentes. Best-effort: nunca lança. */
export async function enviarAvisosPendentes(
  sb: Svc,
  cfg: { canal: CanalEmail | null; appUrl: string; limite?: number }
): Promise<{ enviados: number; falhas: number }> {
  if (!cfg.canal) return { enviados: 0, falhas: 0 };
  const { data, error } = await sb.rpc("gestao_aviso_email_reservar", { p_limite: cfg.limite ?? 20 } as never);
  if (error || !Array.isArray(data) || (data as unknown[]).length === 0) return { enviados: 0, falhas: 0 };
  const { enviar, fechar, pausaMs } = await criarEnvio(cfg.canal);
  let enviados = 0;
  let falhas = 0;
  try {
    for (const a of data as AvisoReservado[]) {
      let erro: string | null;
      try {
        const { assunto, html } = montarEmailAviso(a, cfg.appUrl);
        erro = await enviar(a.destinatario, assunto, html);
      } catch (e) {
        erro = e instanceof Error ? e.name : "falha";
      }
      const ok = erro === null;
      await sb.rpc("gestao_aviso_email_concluir", { p_id: a.id, p_ok: ok, p_erro: erro } as never);
      if (ok) enviados++; else falhas++;
      await pausa(pausaMs);
    }
  } finally {
    fechar();
  }
  return { enviados, falhas };
}
