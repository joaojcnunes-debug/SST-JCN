import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient, createSupabaseServiceClient } from "@/lib/supabase/client";
import { comporTitulo, faltando, normalizarEtiquetaForm, perguntaVisivel, preencherComUsuario, type PreencherUsuario, type UsuarioForm } from "@/lib/gestao/formularios";
import { chaveTicketAnexo, gerarTicketAnexo } from "@/lib/gestao/anexo-ticket";
import { herancaLayout, idDoCampo, preencherVazios, resolverLayout, valoresPadrao } from "@/lib/gestao/layout-tarefa";

export const dynamic = "force-dynamic";

/**
 * Formulário público da Gestão (porta a Edge Function gestao-form-submit p/ a .107).
 * PÚBLICO, guardado por token do formulário. Usa service_role (PostgREST .107).
 * Precisa de CF Access "Bypass" no path /api/gestao/* p/ ser alcançável de fora.
 *   GET  ?token=...  -> definição pública do formulário
 *   POST { token, titulo, descricao?, prazo?, prioridade?, respostas[] } -> cria tarefa
 * Pergunta tipo "anexo" (OS de T.I): chega aqui só com os NOMES dos arquivos (regra de
 * obrigatória); o POST devolve { id_tarefa, ticket_anexo } e os arquivos sobem um a um em
 * /api/gestao/form/anexo, que confere o ticket (lib/gestao/anexo-ticket.ts).
 */
// F1 (GESTAO-KANBAN-03): pergunta tipada com destino estruturado.
//   tipo:   texto|texto_longo|email|cnpj|cpf|telefone|data|data_hora|selecao|multipla
//   destino: "descricao" (default) | "etiquetas" | "prazo" | "campo:<id do gestao_campos>"
// F1.5 (v230): id estável, ajuda, condicao (pergunta condicional), pendente_anexo; e o
//   formulário pode ter titulo_composicao (título montado das respostas — o campo "título"
//   some do form público). Regras puras em lib/gestao/formularios.ts.
interface Pergunta {
  id?: string; label: string; obrigatorio: boolean; tipo?: string; opcoes?: string[]; destino?: string;
  ajuda?: string; condicao?: { pergunta: string; opcao: string } | null; pendente_anexo?: boolean;
  preencher?: PreencherUsuario | null; caixas?: boolean;
}
type Resposta = string | string[];

/**
 * Quem está logado no painel (login Google) ao abrir/enviar o form — o form continua público:
 * sem sessão volta null e a pessoa digita nome/e-mail. Só conta usuário INTERNO ATIVO, e o nome
 * vem do cadastro (usuarios), nunca do navegador. Mesmo match de e-mail do responsável abaixo
 * (ilike + igualdade exata em JS: `_`/`%` do e-mail não viram curinga).
 */
async function usuarioDaSessao(sb: ReturnType<typeof createSupabaseServiceClient>): Promise<UsuarioForm | null> {
  try {
    const { data: { user } } = await createSupabaseServerClient(await cookies()).auth.getUser();
    const email = user?.email?.trim().toLowerCase();
    if (!email) return null;
    const { data: cands } = await sb.from("usuarios").select("email,nome,ativo_sistema,perfil").ilike("email", email);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const u = ((cands ?? []) as any[]).find((c) => (c.email as string).toLowerCase() === email);
    if (!u || u.ativo_sistema === false || u.perfil === "Cliente") return null;
    return { nome: ((u.nome as string | null) ?? "").trim() || email, email };
  } catch {
    return null;
  }
}

function gerarIdTarefa(): string {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(4)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `TRF-${hex}`;
}

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("token");
  if (!token) return NextResponse.json({ error: "Token ausente." }, { status: 400 });
  const sb = createSupabaseServiceClient({ email: null, origem: "formulario-publico" });
  const { data } = await sb.from("gestao_formularios").select("*").eq("token", token).maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const f = data as any;
  if (!f || !f.ativo) return NextResponse.json({ error: "Formulário indisponível." }, { status: 404 });
  const perguntasF = (f.perguntas ?? []) as Pergunta[];
  // v0.3.935: olha a sessão em todo formulário — quem envia logado fica gravado como quem criou a tarefa
  // (origem.enviado_por) e o form mostra "Enviando como". Sem login: null, nada muda.
  const usuario = await usuarioDaSessao(sb);
  return NextResponse.json({
    // Quem está logado: o form mostra "Enviando como" e esconde as perguntas `preencher`.
    usuario,
    titulo: f.titulo,
    descricao: f.descricao,
    mostra_descricao: f.mostra_descricao,
    mostra_prazo: f.mostra_prazo,
    mostra_prioridade: f.mostra_prioridade,
    prioridade_padrao: f.prioridade_padrao,
    // Título composto das respostas? Então o form público não pede título.
    titulo_composto: Array.isArray(f.titulo_composicao) && f.titulo_composicao.length > 0,
    // Esconde o `destino` (mapeamento interno); o form público precisa de label/obrigatório/tipo/
    // opções + id/ajuda/condição/anexo-pendente (F1.5) para renderizar e esconder perguntas.
    perguntas: perguntasF.map((p) => ({
      id: p.id ?? null, label: p.label, obrigatorio: p.obrigatorio, tipo: p.tipo ?? "texto", opcoes: p.opcoes ?? [],
      ajuda: p.ajuda ?? null, condicao: p.condicao ?? null, pendente_anexo: !!p.pendente_anexo, preencher: p.preencher ?? null,
      caixas: !!p.caixas,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });   // a resposta agora depende de quem está logado
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as
    | { token?: string; titulo?: string; descricao?: string; prazo?: string; prioridade?: string; respostas?: Resposta[] }
    | null;
  if (!body?.token) return NextResponse.json({ error: "Token ausente." }, { status: 400 });

  const sb = createSupabaseServiceClient({ email: null, origem: "formulario-publico" });
  const { data } = await sb.from("gestao_formularios").select("*").eq("token", body.token).maybeSingle();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const f = data as any;
  if (!f || !f.ativo) return NextResponse.json({ error: "Formulário indisponível." }, { status: 404 });

  const perguntas = (f.perguntas ?? []) as Pergunta[];
  // Logado no painel: nome/e-mail das perguntas `preencher` vêm da SESSÃO (o que o navegador mandar é ignorado).
  // v0.3.935: a sessão é lida em todo formulário — quem enviou vai para origem.enviado_por ("Criada por").
  const usuario = await usuarioDaSessao(sb);
  const respostas = preencherComUsuario(perguntas, Array.isArray(body.respostas) ? body.respostas : [], usuario);

  // F1.5: título composto das respostas (tokens em titulo_composicao) quando o form não pede título.
  const tokensTitulo = Array.isArray(f.titulo_composicao) ? (f.titulo_composicao as string[]) : null;
  const titulo = (body.titulo ?? "").trim() || comporTitulo(tokensTitulo, f.titulo ?? "", perguntas, respostas);
  if (!titulo) return NextResponse.json({ error: "Informe o título da solicitação." }, { status: 400 });

  // Obrigatórias só entre as VISÍVEIS (pergunta condicional oculta não bloqueia o envio).
  const faltam = faltando(perguntas, respostas);
  if (faltam.length) return NextResponse.json({ error: `Responda: ${faltam[0].label}` }, { status: 400 });

  let status = f.status_inicial as string | null;
  if (!status) {
    const { data: st } = await sb
      .from("gestao_status")
      .select("slug")
      .eq("id_quadro", f.id_quadro)
      .order("ordem", { ascending: true })
      .limit(1)
      .maybeSingle();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    status = (st as any)?.slug ?? "A_FAZER";
  }

  // F1: campos personalizados p/ o destino "campo:<id>" (valida contra as opções). F1.5: busca pelos
  // ids referenciados nas perguntas, sem filtrar por quadro — o campo "Produtos" é global (vive no
  // Comercial, id eb5d9daf…) e os forms do "SST — Entrada" gravam nele para a esteira das unidades.
  const idsCampos = perguntas.map((p) => (p.destino ?? "").startsWith("campo:") ? (p.destino as string).slice(6) : "").filter(Boolean);
  const { data: camposDefRaw } = idsCampos.length
    ? await sb.from("gestao_campos").select("id,tipo,opcoes").in("id", idsCampos)
    : { data: [] as unknown[] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const camposDef = new Map(((camposDefRaw ?? []) as any[]).map((c) => [c.id as string, c]));

  const strOf = (r: Resposta | undefined) => (Array.isArray(r) ? r.join(", ") : (r ?? "")).trim();
  const vaziaResp = (r: Resposta | undefined) =>
    Array.isArray(r) ? r.filter((x) => (x ?? "").trim()).length === 0 : !(r ?? "").trim();
  const arrOf = (r: Resposta | undefined) =>
    (Array.isArray(r) ? r : String(r ?? "").split(",")).map((x) => x.trim()).filter(Boolean);

  // Mapeia cada resposta pelo `destino`: campo estruturado / etiqueta / prazo / descrição.
  const etiquetas: string[] = [...((f.etiquetas_padrao ?? []) as string[])];
  const campos: Record<string, unknown> = {};
  const linhasDesc: string[] = [];
  let prazoDeCampo: string | null = null;
  let anexoPendente = false;

  perguntas.forEach((p, i) => {
    // Pergunta condicional oculta: a resposta (se veio) é ignorada.
    if (!perguntaVisivel(p, perguntas, respostas)) return;
    const r = respostas[i];
    // Anexo: os arquivos sobem depois (rota /anexo) e aparecem nos anexos da tarefa — não vão p/ a descrição.
    if (p.tipo === "anexo") return;
    if (p.pendente_anexo && !vaziaResp(r)) anexoPendente = true;
    const dest = p.destino ?? "descricao";
    if (dest === "etiquetas") {
      // Normaliza como as automações de roteamento esperam ("Teresópolis" → "teresopolis").
      arrOf(r).map(normalizarEtiquetaForm).filter(Boolean).forEach((v) => { if (!etiquetas.includes(v)) etiquetas.push(v); });
    } else if (dest === "prazo") {
      const v = strOf(r); if (v) prazoDeCampo = v;
    } else if (dest.startsWith("campo:")) {
      const def = camposDef.get(dest.slice(6));
      if (def) {
        const ops = new Set((def.opcoes ?? []) as string[]);
        const ok = (v: string) => ops.size === 0 || ops.has(v); // sem opções (texto/numero/data) aceita qualquer
        // Valor fora do catálogo do campo NÃO some: vai para a descrição (ex.: form importado do
        // Runrun oferece 44 "Produtos", o catálogo do Gestão tem 25 — AET/AEP etc. ficam legíveis).
        const fora: string[] = [];
        if (p.tipo === "multipla" || def.tipo === "multi") {
          const todos = arrOf(r);
          const vals = todos.filter(ok);
          todos.filter((v) => !ok(v)).forEach((v) => fora.push(v));
          if (vals.length) campos[def.id] = vals;
        } else {
          const v = strOf(r);
          if (v && ok(v)) campos[def.id] = v; else if (v) fora.push(v);
        }
        if (fora.length) linhasDesc.push(`${p.label} (fora do catálogo): ${fora.join(", ")}`);
      } else {
        const v = strOf(r); if (v) linhasDesc.push(`${p.label}: ${v}`);
      }
    } else {
      const v = strOf(r); if (v) linhasDesc.push(`${p.label}: ${v}`);
    }
  });

  const partes: string[] = [];
  if (f.mostra_descricao && (body.descricao ?? "").trim()) partes.push((body.descricao ?? "").trim());
  if (linhasDesc.length) partes.push(linhasDesc.join("\n"));
  // F1.5: pergunta de anexo (Runrun `documents`) sem upload público ainda → a tarefa nasce marcada
  // para a equipe pedir/anexar o arquivo (a F2 decide o upload).
  if (anexoPendente) partes.push("⚠️ Anexo pendente: o respondente indicou documentos; solicitar/anexar na tarefa.");
  const descricao = partes.join("\n\n") || null;

  let prioridade = f.mostra_prioridade && body.prioridade ? body.prioridade : f.prioridade_padrao;

  // v408 (0.3.391): a tarefa do formulário também segue a tarefa padrão da lista (herdada da Pasta/Espaço): os campos
  // e as etiquetas com valor padrão entram quando o formulário não preencheu; a prioridade padrão da lista vale quando o
  // formulário não pergunta e ficou na Média. O modelo padrão da lista NÃO entra aqui (só na Nova tarefa).
  try {
    const { data: q } = await sb
      .from("gestao_quadros")
      .select("layout_tarefa, gestao_pastas(layout_tarefa), gestao_espacos(layout_tarefa)")
      .eq("id_quadro", f.id_quadro)
      .maybeSingle();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const qq = q as any;
    const efetivo = herancaLayout([
      { tipo: "lista", layout: qq?.layout_tarefa ?? null },
      { tipo: "pasta", layout: qq?.gestao_pastas?.layout_tarefa ?? null },
      { tipo: "espaco", layout: qq?.gestao_espacos?.layout_tarefa ?? null },
    ]).efetivo;
    if (efetivo) {
      // Os ids dos campos com padrão (resolverLayout só guarda o padrão de campo que existe).
      const ids = efetivo.map((x) => idDoCampo(x.k)).filter((x): x is string => !!x);
      const p = valoresPadrao(resolverLayout(efetivo, ids.map((id) => ({ id }))));
      Object.assign(campos, preencherVazios(campos, p.campos));
      for (const t of p.etiquetas) if (!etiquetas.some((x) => x.toLowerCase() === t.toLowerCase())) etiquetas.push(t);
      if (p.prioridade && !(f.mostra_prioridade && body.prioridade) && (prioridade ?? "Media") === "Media") prioridade = p.prioridade;
    }
  } catch {
    // Sem a tarefa padrão, a tarefa entra como antes.
  }
  const prazo = prazoDeCampo ?? (f.mostra_prazo && body.prazo ? body.prazo : null);
  const now = new Date().toISOString();

  // Resolve o responsável por E-MAIL (F1.3-D). Só um usuário INTERNO ATIVO conta —
  // nunca input livre. Match case-insensitive e literal (ilike + verificação exata em
  // JS, para o `_`/`%` de um e-mail não virar wildcard). Se resolveu, a tarefa nasce
  // com created_by=<e-mail> e um vínculo tipo=responsavel (service_role); o trigger v187
  // espelha gestao_tarefas.responsavel = usuarios.nome. Se NÃO resolveu, cai no fallback
  // legado (created_by='Formulário', responsavel=nome-espelho, sem vínculo → gestor-only).
  const emailForm = (f.responsavel_email ?? "").trim();
  let responsavelEmailResolvido: string | null = null;
  if (emailForm) {
    const { data: cands } = await sb
      .from("usuarios")
      .select("email,nome,ativo_sistema")
      .ilike("email", emailForm);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const match = ((cands ?? []) as any[]).find(
      (c) => (c.email as string).toLowerCase() === emailForm.toLowerCase() && c.ativo_sistema,
    );
    if (match) responsavelEmailResolvido = match.email as string;
  }

  const idTarefa = gerarIdTarefa();
  const { error } = await sb.from("gestao_tarefas").insert({
    id_tarefa: idTarefa,
    id_quadro: f.id_quadro,
    titulo,
    descricao,
    status,
    prioridade,
    // Sempre null: com e-mail resolvido, o trigger-espelho preenche a partir do vínculo; sem e-mail
    // (ou usuário inativo), o nome antigo `responsavel_padrao` virava um responsável só de texto, sem
    // vínculo — ninguém era avisado nem via na agenda. Melhor a tarefa entrar sem responsável.
    responsavel: null,
    prazo,
    data_inicio: null,
    ordem: 0,
    etiquetas,
    subtarefas: [],
    campos,
    recorrencia: null,
    pontos: null,
    created_by: responsavelEmailResolvido ?? "Formulário",
    // v298: marca a origem para as automações ("Origem da tarefa = Formulário").
    // v0.3.935: quem enviou (logado, e-mail do cadastro — nunca o que o navegador digitou) e o nome do formulário,
    // para o "Criada por". O created_by acima segue o responsável fixo: é ele que decide acesso e avisos.
    origem: { tipo: "formulario", id_formulario: f.id, titulo_formulario: f.titulo ?? null, enviado_por: usuario?.email ?? null },
    created_at: now,
    updated_at: now,
  } as never);
  if (error) return NextResponse.json({ error: "Não foi possível registrar a solicitação." }, { status: 500 });

  // Vínculo + trilha só quando resolveu. Falha aqui NÃO derruba a tarefa já criada
  // (a solicitação foi registrada; a lacuna de visibilidade é degradação suave, não erro).
  if (responsavelEmailResolvido) {
    const emailLc = responsavelEmailResolvido.toLowerCase(); // CHECK de gestao_tarefa_vinculados exige lower(email)
    const { error: vErr } = await sb.from("gestao_tarefa_vinculados").insert({
      id_tarefa: idTarefa,
      usuario_email: emailLc,
      tipo: "responsavel",
      origem: "form",
    } as never);
    if (!vErr) {
      await sb.from("gestao_vinculo_log").insert({
        ator_email: "Formulário",
        alvo_email: emailLc,
        acao: "vinculou",
        tipo: "responsavel",
        id_tarefa: idTarefa,
      } as never);
    }
  }

  // Ticket só quando o form tem pergunta de anexo (a chave HMAC é o token service_role, server-only).
  const temAnexo = perguntas.some((p) => p.tipo === "anexo");
  const ticket_anexo = temAnexo ? gerarTicketAnexo(chaveTicketAnexo(), idTarefa) : undefined;
  return NextResponse.json({ ok: true, id_tarefa: idTarefa, ticket_anexo });
}
