-- v430 — Relação de Máquinas: contador de tempo (play/pausa) e reabrir como na Inspeção (0.3.423, 22/12/2026).
--
-- POR QUÊ (pedido do usuário): seguir "as mesmas lógicas e ferramentas que usamos na inspeção": reabrir, contador de
--   tempo e responsável técnico; e "só consegue criar e editar dando o Play".
--
-- 1) Tempo: usa as MESMAS sessões da AEP/AET (laudo_sessoes, v378), com modulo = 'relacao_maquinas' e
--    id_relatorio = relacao_maquinas.id. As funções laudo_* recebem a relação pelo TEXTO ATUAL delas
--    (pg_get_functiondef + troca): vale igual em bancos onde elas já mudaram; se o trecho esperado não existir, para
--    com erro claro.
--    Quem aponta tempo: o responsável técnico (pelo nome) ou quem criou a relação (criado_por = e-mail do login).
--    Finalizar fecha as sessões abertas (motivo CONCLUIDO); a relação finalizada não aceita play.
-- 2) Reabrir (Finalizado → Rascunho): antes só o Admin; agora, como na Inspeção, o supervisor (perfil Admin ou nível
--    Aprovação/Admin) ou quem aponta tempo na relação. A Nova revisão continua para documento já entregue.
-- Rollback: scripts/sql/v430_relacao_maquinas_tempo_reabrir_rollback.sql

begin;

-- 1a) As sessões e as correções aceitam o módulo novo.
alter table public.laudo_sessoes drop constraint if exists laudo_sessoes_modulo_check;
alter table public.laudo_sessoes add constraint laudo_sessoes_modulo_check check (modulo in ('aep', 'aet', 'relacao_maquinas'));
alter table public.laudo_sessoes_correcoes drop constraint if exists laudo_sessoes_correcoes_modulo_check;
alter table public.laudo_sessoes_correcoes add constraint laudo_sessoes_correcoes_modulo_check check (modulo in ('aep', 'aet', 'relacao_maquinas'));

-- 1b) Quem aponta tempo numa relação.
create or replace function public.relacao_maquinas_aponta(p_id uuid, p_nome text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.relacao_maquinas r
     where r.id = p_id
       and ((nullif(btrim(r.responsavel_tecnico), '') is not null
             and lower(public.sem_acento(btrim(r.responsavel_tecnico))) = lower(public.sem_acento(btrim(coalesce(p_nome, '')))))
         or (r.criado_por is not null and lower(r.criado_por) = lower(nullif(auth.jwt() ->> 'email', ''))))
  )
$$;
revoke all on function public.relacao_maquinas_aponta(uuid, text) from public, anon;
grant execute on function public.relacao_maquinas_aponta(uuid, text) to authenticated;

-- 1c) As funções laudo_* passam a conhecer a relação (troca no texto atual).
do $$
declare
  v_def text; v_novo text;
begin
  -- laudo_empresa: + when 'relacao_maquinas'
  v_def := pg_get_functiondef('public.laudo_empresa(text, uuid)'::regprocedure);
  if v_def !~ 'relacao_maquinas' then
    v_novo := regexp_replace(v_def, '(when ''aet'' then [^\n]*\n)',
      E'\\1           when ''relacao_maquinas'' then (select empresa_id from public.relacao_maquinas where id = p_id_relatorio)\n');
    if v_novo = v_def then raise exception 'v430: laudo_empresa sem o trecho esperado'; end if;
    execute v_novo;
  end if;

  -- laudo_status: finalizado conta como CONCLUIDO (não aceita play)
  v_def := pg_get_functiondef('public.laudo_status(text, uuid)'::regprocedure);
  if v_def !~ 'relacao_maquinas' then
    v_novo := regexp_replace(v_def, '(when ''aet'' then [^\n]*\n)',
      E'\\1           when ''relacao_maquinas'' then (select case status when ''finalizado'' then ''CONCLUIDO'' else status end from public.relacao_maquinas where id = p_id_relatorio)\n');
    if v_novo = v_def then raise exception 'v430: laudo_status sem o trecho esperado'; end if;
    execute v_novo;
  end if;

  -- laudo_sessao_quem: aceita o módulo
  v_def := pg_get_functiondef('public.laudo_sessao_quem(text, uuid)'::regprocedure);
  if v_def !~ 'relacao_maquinas' then
    v_novo := replace(v_def, 'p_modulo not in (''aep'', ''aet'')', 'p_modulo not in (''aep'', ''aet'', ''relacao_maquinas'')');
    if v_novo = v_def then raise exception 'v430: laudo_sessao_quem sem o trecho esperado'; end if;
    execute v_novo;
  end if;

  -- laudo_sessao_pode: a relação tem regra própria (responsável técnico ou quem criou)
  v_def := pg_get_functiondef('public.laudo_sessao_pode(text, uuid, text)'::regprocedure);
  if v_def !~ 'relacao_maquinas' then
    v_novo := regexp_replace(v_def, E'\nbegin\n',
      E'\nbegin\n  if p_modulo = ''relacao_maquinas'' then return public.relacao_maquinas_aponta(p_id_relatorio, p_nome); end if;\n');
    if v_novo = v_def then raise exception 'v430: laudo_sessao_pode sem o trecho esperado'; end if;
    execute v_novo;
  end if;
end $$;

-- 1d) Finalizar fecha as sessões abertas da relação.
create or replace function public.relacao_maquinas_fechar_sessoes_trg()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.status = 'finalizado' then
    update public.laudo_sessoes
       set fim = greatest(now(), inicio), motivo_fim = 'CONCLUIDO'
     where modulo = 'relacao_maquinas' and id_relatorio = new.id and fim is null;
  end if;
  return null;
end $$;
revoke all on function public.relacao_maquinas_fechar_sessoes_trg() from public, anon, authenticated;
drop trigger if exists relacao_maquinas_fechar_sessoes on public.relacao_maquinas;
create trigger relacao_maquinas_fechar_sessoes after update of status on public.relacao_maquinas
  for each row execute function public.relacao_maquinas_fechar_sessoes_trg();

-- 2) Reabrir como na Inspeção: supervisor ou quem aponta tempo.
create or replace function public.relacao_maquinas_pode_reabrir(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.usuarios u
     where lower(u.email) = lower(nullif(auth.jwt() ->> 'email', '')) and u.ativo_sistema = true
       and (u.perfil = 'Admin' or u.nivel in ('Aprovacao', 'Admin') or public.relacao_maquinas_aponta(p_id, u.nome))
  )
$$;
revoke all on function public.relacao_maquinas_pode_reabrir(uuid) from public, anon;
grant execute on function public.relacao_maquinas_pode_reabrir(uuid) to authenticated;

create or replace function public.relacao_maquinas_antes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := nullif(auth.jwt() ->> 'email', '');
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(v_email, new.criado_por);
    new.criado_em := now();
  else
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
    if old.status = 'finalizado' then
      -- v430: reabre o supervisor ou quem aponta tempo na relação (antes: só o Admin).
      if new.status = 'rascunho' and auth.jwt() is not null and not public.relacao_maquinas_pode_reabrir(old.id) then
        raise exception 'Só o supervisor ou o responsável pela relação reabre. Use Nova revisão.';
      end if;
      if new.status = 'finalizado' and (new.maquinas is distinct from old.maquinas or new.empresa_id is distinct from old.empresa_id
          or new.unidade is distinct from old.unidade or new.revisao is distinct from old.revisao
          or new.endereco is distinct from old.endereco or new.data_levantamento is distinct from old.data_levantamento) then
        raise exception 'Relação finalizada não pode ser alterada. Use Nova revisão.';
      end if;
    end if;
  end if;
  new.qtd_maquinas := jsonb_array_length(new.maquinas);
  if new.status = 'finalizado' and (tg_op = 'INSERT' or old.status <> 'finalizado') then
    new.finalizado_em := now();
  elsif new.status = 'rascunho' then
    new.finalizado_em := null;
  end if;
  new.atualizado_por := coalesce(v_email, new.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;

-- Conferência.
do $$
begin
  if pg_get_functiondef('public.laudo_empresa(text, uuid)'::regprocedure) !~ 'relacao_maquinas'
     or pg_get_functiondef('public.laudo_status(text, uuid)'::regprocedure) !~ 'relacao_maquinas'
     or pg_get_functiondef('public.laudo_sessao_quem(text, uuid)'::regprocedure) !~ 'relacao_maquinas'
     or pg_get_functiondef('public.laudo_sessao_pode(text, uuid, text)'::regprocedure) !~ 'relacao_maquinas' then
    raise exception 'v430: alguma função laudo_* não recebeu a relação';
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
