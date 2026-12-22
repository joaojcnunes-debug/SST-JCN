-- Rollback da v430 — tira o contador de tempo da Relação de Máquinas e volta o "só o Admin reabre".
-- ATENÇÃO: apaga as sessões de tempo da relação (faça backup antes:
--   create table public._bkp_laudo_sessoes_rm as select * from public.laudo_sessoes where modulo = 'relacao_maquinas';).
begin;

drop trigger if exists relacao_maquinas_fechar_sessoes on public.relacao_maquinas;
drop function if exists public.relacao_maquinas_fechar_sessoes_trg();

delete from public.laudo_sessoes_correcoes where modulo = 'relacao_maquinas';
delete from public.laudo_sessoes where modulo = 'relacao_maquinas';

do $$
declare v_def text; v_novo text;
begin
  v_def := pg_get_functiondef('public.laudo_empresa(text, uuid)'::regprocedure);
  v_novo := regexp_replace(v_def, E'\\s*when ''relacao_maquinas'' then [^\n]*', '');
  if v_novo <> v_def then execute v_novo; end if;
  v_def := pg_get_functiondef('public.laudo_status(text, uuid)'::regprocedure);
  v_novo := regexp_replace(v_def, E'\\s*when ''relacao_maquinas'' then [^\n]*', '');
  if v_novo <> v_def then execute v_novo; end if;
  v_def := pg_get_functiondef('public.laudo_sessao_quem(text, uuid)'::regprocedure);
  v_novo := replace(v_def, ', ''relacao_maquinas'')', ')');
  if v_novo <> v_def then execute v_novo; end if;
  v_def := pg_get_functiondef('public.laudo_sessao_pode(text, uuid, text)'::regprocedure);
  v_novo := regexp_replace(v_def, E'\n  if p_modulo = ''relacao_maquinas'' then [^\n]*', '');
  if v_novo <> v_def then execute v_novo; end if;
end $$;

alter table public.laudo_sessoes drop constraint if exists laudo_sessoes_modulo_check;
alter table public.laudo_sessoes add constraint laudo_sessoes_modulo_check check (modulo in ('aep', 'aet'));
alter table public.laudo_sessoes_correcoes drop constraint if exists laudo_sessoes_correcoes_modulo_check;
alter table public.laudo_sessoes_correcoes add constraint laudo_sessoes_correcoes_modulo_check check (modulo in ('aep', 'aet'));

-- Reabrir volta a ser só do Admin (texto da v428).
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
      if new.status = 'rascunho' and public.relacao_maquinas_perfil() is distinct from 'Admin' and auth.jwt() is not null then
        raise exception 'Só o Admin reabre uma relação finalizada. Use Nova revisão.';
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

drop function if exists public.relacao_maquinas_pode_reabrir(uuid);
drop function if exists public.relacao_maquinas_aponta(uuid, text);

notify pgrst, 'reload schema';
commit;
