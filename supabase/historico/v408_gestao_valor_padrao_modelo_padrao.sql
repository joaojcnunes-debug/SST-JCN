-- v408 — Gestão: valor padrão dos campos e modelo padrão da lista (08/12/2026, 0.3.391). Etapa 3 de 3 do plano aprovado.
--
-- POR QUÊ: a tarefa padrão (v405/v407) dizia a ordem, o que aparece e o que é obrigatório. Agora cada campo pode ter um
--   VALOR PADRÃO — fica no próprio layout_tarefa (item { k, d }), sem coluna nova. E o modelo de tarefa:
--   - preenche também os campos personalizados da lista (campos jsonb);
--   - pode ser o PADRÃO DA LISTA (padrao): a Nova tarefa já abre com ele. No máximo um por lista: marcar um desmarca o
--     outro (gatilho) e o índice único parcial garante.
--
-- O QUE FAZ
--   gestao_subtarefa_modelos.campos jsonb not null default '{}' (objeto)
--   gestao_subtarefa_modelos.padrao boolean not null default false
--   gatilho gestao_modelo_um_padrao (antes de gravar com padrao = true: tira o padrão dos outros modelos da lista)
--   índice único parcial (id_quadro) where padrao
--   Nada muda ao aplicar: nenhum modelo nasce padrão.
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v408_gestao_valor_padrao_modelo_padrao_rollback.sql

begin;

do $$ begin
  if to_regclass('public.gestao_subtarefa_modelos') is null then raise exception 'v408: falta gestao_subtarefa_modelos'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'gestao_subtarefa_modelos' and column_name = 'na_criacao') then
    raise exception 'v408: falta a v343 (modelos de tarefa)';
  end if;
end $$;

alter table public.gestao_subtarefa_modelos
  add column if not exists campos jsonb not null default '{}'::jsonb,
  add column if not exists padrao boolean not null default false;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'gestao_subtarefa_modelos_campos_obj') then
    alter table public.gestao_subtarefa_modelos add constraint gestao_subtarefa_modelos_campos_obj check (jsonb_typeof(campos) = 'object');
  end if;
end $$;
comment on column public.gestao_subtarefa_modelos.campos is 'v408: valores dos campos personalizados (pela id) que o modelo preenche na Nova tarefa.';
comment on column public.gestao_subtarefa_modelos.padrao is 'v408: modelo padrão da lista — a Nova tarefa já abre com ele. No máximo um por lista.';

create or replace function public.gestao_modelo_um_padrao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.padrao then
    update public.gestao_subtarefa_modelos
       set padrao = false
     where id_quadro = new.id_quadro and id <> new.id and padrao;
  end if;
  return new;
end $$;
revoke all on function public.gestao_modelo_um_padrao() from public, anon, authenticated;

drop trigger if exists gestao_modelo_um_padrao on public.gestao_subtarefa_modelos;
create trigger gestao_modelo_um_padrao
  before insert or update of padrao, id_quadro on public.gestao_subtarefa_modelos
  for each row when (new.padrao) execute function public.gestao_modelo_um_padrao();

create unique index if not exists gestao_subtarefa_modelos_um_padrao on public.gestao_subtarefa_modelos (id_quadro) where padrao;

-- Confere
do $$ begin
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'gestao_subtarefa_modelos'
        and column_name in ('campos', 'padrao')) <> 2 then
    raise exception 'v408: colunas não criadas';
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'gestao_modelo_um_padrao') then raise exception 'v408: gatilho não criado'; end if;
end $$;

notify pgrst, 'reload schema';

commit;
