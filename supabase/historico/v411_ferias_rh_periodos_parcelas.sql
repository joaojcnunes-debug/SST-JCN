-- v411 — Férias e Escala (RH), Etapa 2: períodos aquisitivos, parcelas de férias, prazos e importação (16/12/2026, 0.3.398).
--
-- POR QUÊ: a planilha "Férias - 2027" (Segurança do Trabalho, Teresópolis) controla, por colaborador, o período
-- aquisitivo, três prazos (ideal, gestor, máxima) e as férias marcadas. Auditoria da planilha:
--   * o período aquisitivo quase nunca começa na admissão (só 12 de 61 linhas): a empresa usa datas próprias
--     (18/12, 22/12...). Por isso o período é GUARDADO por pessoa; os seguintes emendam sozinhos (fim + 1 dia, 1 ano);
--   * prazos a partir do FIM do período: ideal +59 dias, gestor +242, máxima +318 (configuráveis em rh_ferias_config).
--
-- O QUE FAZ
--   1. rh_ferias_config (linha única): dias dos três prazos.
--   2. rh_periodos (período aquisitivo por colaborador) e rh_ferias_parcelas (até 3 por período, total <= direito).
--   3. rh_pode_colab(id_colaborador): RH, ou responsável do setor da pessoa. Parcelas: RH e responsável.
--      Períodos: só o RH muda (os automáticos entram pela função abaixo).
--   4. rh_garantir_periodos(): cria os períodos que faltam (primeiro pela admissão; depois emendando) até hoje.
--   5. rh_importar_ferias(unidade, setor, linhas jsonb): grava a planilha lida no navegador (só RH; no SQL Editor,
--      sem login, também roda — é como o dev migra os dados).
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v411_ferias_rh_periodos_parcelas_rollback.sql
begin;

do $$ begin
  if to_regclass('public.rh_setores') is null or to_regprocedure('public.rh_eh_rh()') is null then
    raise exception 'v411: falta a v410 (Férias e Escala, Etapa 1)';
  end if;
end $$;

-- ── 1) Prazos ────────────────────────────────────────────────────────────────
create table if not exists public.rh_ferias_config (
  id            integer primary key default 1 check (id = 1),
  dias_ideal    integer not null default 59  check (dias_ideal between 0 and 400),
  dias_gestor   integer not null default 242 check (dias_gestor between 0 and 400),
  dias_maxima   integer not null default 318 check (dias_maxima between 0 and 400),
  atualizado_por text,
  atualizado_em  timestamptz not null default now()
);
insert into public.rh_ferias_config (id) values (1) on conflict (id) do nothing;
comment on table public.rh_ferias_config is
  'v411: prazos das férias em dias depois do FIM do período aquisitivo (padrão da planilha: 59 / 242 / 318).';

-- ── 2) Períodos e parcelas ──────────────────────────────────────────────────
create table if not exists public.rh_periodos (
  id_periodo     text primary key default gen_random_uuid()::text,
  id_colaborador text not null references public.colaboradores_chabra(id_colaborador) on delete cascade,
  inicio         date not null,
  fim            date not null,
  dias_direito   integer not null default 30 check (dias_direito between 0 and 30),
  observacao     text,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  check (fim > inicio),
  unique (id_colaborador, inicio)
);
create index if not exists ix_rh_periodos_colab on public.rh_periodos (id_colaborador, inicio);
comment on table public.rh_periodos is 'v411: período aquisitivo de férias de um colaborador (30 dias de direito por padrão).';

create table if not exists public.rh_ferias_parcelas (
  id_parcela    text primary key default gen_random_uuid()::text,
  id_periodo    text not null references public.rh_periodos(id_periodo) on delete cascade,
  inicio        date not null,
  dias          integer not null check (dias between 1 and 30),
  observacao    text,
  criado_por    text,
  criado_em     timestamptz not null default now(),
  atualizado_por text,
  atualizado_em  timestamptz
);
create index if not exists ix_rh_parcelas_periodo on public.rh_ferias_parcelas (id_periodo, inicio);
comment on table public.rh_ferias_parcelas is 'v411: parte das férias de um período (até 3; a soma não passa do direito).';

-- No máximo 3 parcelas e a soma não passa do direito do período.
create or replace function public.rh_parcelas_trava()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_qtd int; v_soma int; v_direito int;
begin
  select dias_direito into v_direito from public.rh_periodos where id_periodo = new.id_periodo for update;
  select count(*), coalesce(sum(dias), 0) into v_qtd, v_soma
    from public.rh_ferias_parcelas where id_periodo = new.id_periodo and id_parcela <> new.id_parcela;
  if v_qtd >= 3 then
    raise exception 'Este período já tem 3 parcelas de férias (o máximo da CLT).' using errcode = '23514';
  end if;
  if v_soma + new.dias > v_direito then
    raise exception 'As parcelas somam % dias, mais que os % dias de direito do período.', v_soma + new.dias, v_direito
      using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists trg_rh_parcelas_trava on public.rh_ferias_parcelas;
create trigger trg_rh_parcelas_trava before insert or update of dias, id_periodo on public.rh_ferias_parcelas
  for each row execute function public.rh_parcelas_trava();

-- ── 3) Acesso ────────────────────────────────────────────────────────────────
create or replace function public.rh_pode_colab(p_id_colaborador text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.rh_eh_rh() or exists (
    select 1 from public.colaboradores_chabra c
     where c.id_colaborador = p_id_colaborador and public.rh_responsavel_de(c.id_setor));
$$;
comment on function public.rh_pode_colab(text) is 'v411: RH, ou responsável do setor do colaborador (Férias e Escala).';
revoke all on function public.rh_pode_colab(text) from public, anon;
grant execute on function public.rh_pode_colab(text) to authenticated;

alter table public.rh_ferias_config enable row level security;
drop policy if exists rh_cfg_sel on public.rh_ferias_config;
create policy rh_cfg_sel on public.rh_ferias_config for select to authenticated using (public.rh_tem_modulo());
drop policy if exists rh_cfg_upd on public.rh_ferias_config;
create policy rh_cfg_upd on public.rh_ferias_config for update to authenticated
  using (public.rh_eh_rh()) with check (public.rh_eh_rh());

alter table public.rh_periodos enable row level security;
drop policy if exists rh_periodos_sel on public.rh_periodos;
create policy rh_periodos_sel on public.rh_periodos for select to authenticated
  using (public.rh_pode_colab(id_colaborador));
drop policy if exists rh_periodos_rw on public.rh_periodos;
create policy rh_periodos_rw on public.rh_periodos for all to authenticated
  using (public.rh_eh_rh()) with check (public.rh_eh_rh());

alter table public.rh_ferias_parcelas enable row level security;
drop policy if exists rh_parcelas_all on public.rh_ferias_parcelas;
create policy rh_parcelas_all on public.rh_ferias_parcelas for all to authenticated
  using (exists (select 1 from public.rh_periodos p where p.id_periodo = rh_ferias_parcelas.id_periodo
                  and public.rh_pode_colab(p.id_colaborador)))
  with check (exists (select 1 from public.rh_periodos p where p.id_periodo = rh_ferias_parcelas.id_periodo
                       and public.rh_pode_colab(p.id_colaborador)));

grant select, update on public.rh_ferias_config to authenticated;
grant select, insert, update, delete on public.rh_periodos, public.rh_ferias_parcelas to authenticated;

-- ── 4) Períodos automáticos ─────────────────────────────────────────────────
-- Para cada colaborador ativo com admissão: sem período, cria o primeiro na admissão; depois emenda (fim + 1 dia,
-- 1 ano) enquanto o último já tiver terminado. Idempotente; qualquer pessoa com o módulo pode chamar (os dados
-- são deterministas e a leitura continua presa à RLS).
create or replace function public.rh_garantir_periodos()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record; v_ini date; v_fim date; v_n int := 0; v_guarda int;
begin
  if auth.jwt() is not null and not public.rh_tem_modulo() then
    raise exception 'Sem acesso ao Férias e Escala' using errcode = '42501';
  end if;
  for r in select c.id_colaborador, c.data_admissao from public.colaboradores_chabra c
            where c.ativo and c.data_admissao is not null loop
    select max(p.fim) into v_fim from public.rh_periodos p where p.id_colaborador = r.id_colaborador;
    if v_fim is null then
      v_ini := r.data_admissao;
      insert into public.rh_periodos (id_colaborador, inicio, fim, criado_por)
        values (r.id_colaborador, v_ini, (v_ini + interval '1 year' - interval '1 day')::date, 'automático')
        on conflict do nothing;
      v_n := v_n + 1;
      v_fim := (v_ini + interval '1 year' - interval '1 day')::date;
    end if;
    v_guarda := 0;
    while v_fim < current_date and v_guarda < 60 loop
      v_ini := v_fim + 1;
      v_fim := (v_ini + interval '1 year' - interval '1 day')::date;
      insert into public.rh_periodos (id_colaborador, inicio, fim, criado_por)
        values (r.id_colaborador, v_ini, v_fim, 'automático') on conflict do nothing;
      v_n := v_n + 1;
      v_guarda := v_guarda + 1;
    end loop;
  end loop;
  return v_n;
end $$;
revoke all on function public.rh_garantir_periodos() from public, anon;
grant execute on function public.rh_garantir_periodos() to authenticated;

-- ── 5) Importar a planilha ──────────────────────────────────────────────────
-- p_linhas: [{ "nome", "admissao": "AAAA-MM-DD"|null, "periodos": [{ "inicio", "fim", "parcelas": [{ "inicio", "dias" }] }] }]
-- Reconhece quem já existe pelo nome (sem acento, maiúsculas e espaços); põe na unidade/setor escolhidos e
-- completa a admissão vazia. Período repetido (mesmo início) e parcela repetida (mesmo início) não duplicam.
create or replace function public.rh_importar_ferias(p_id_unidade text, p_id_setor text, p_linhas jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  l jsonb; pe jsonb; pa jsonb;
  v_id text; v_per text; v_nome text; v_chave text; v_setor_nome text; v_email text;
  v_novos int := 0; v_atualizados int := 0; v_periodos int := 0; v_parcelas int := 0; v_n int;
begin
  if auth.jwt() is not null and not public.rh_eh_rh() then
    raise exception 'Só o RH importa a planilha de férias' using errcode = '42501';
  end if;
  select s.nome into v_setor_nome from public.rh_setores s where s.id_setor = p_id_setor and s.id_unidade = p_id_unidade;
  if v_setor_nome is null then
    raise exception 'Setor não encontrado nesta unidade' using errcode = '22023';
  end if;
  v_email := coalesce(lower(auth.jwt() ->> 'email'), 'importação');

  for l in select * from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) loop
    v_nome := btrim(regexp_replace(coalesce(l ->> 'nome', ''), '\s+', ' ', 'g'));
    continue when v_nome = '';
    v_chave := lower(translate(v_nome, 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüç',
                                       'AAAAAEEEEIIIIOOOOOUUUUCaaaaaeeeeiiiiooooouuuuc'));
    select c.id_colaborador into v_id from public.colaboradores_chabra c
     where lower(translate(btrim(regexp_replace(c.nome, '\s+', ' ', 'g')),
                 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüç',
                 'AAAAAEEEEIIIIOOOOOUUUUCaaaaaeeeeiiiiooooouuuuc')) = v_chave
     order by c.ativo desc, c.criado_em limit 1;
    if v_id is null then
      insert into public.colaboradores_chabra (id_unidade, nome, setor, id_setor, data_admissao, ativo, criado_por)
        values (p_id_unidade, v_nome, v_setor_nome, p_id_setor, nullif(l ->> 'admissao', '')::date, true, v_email)
        returning id_colaborador into v_id;
      v_novos := v_novos + 1;
    else
      update public.colaboradores_chabra
         set id_unidade = p_id_unidade, id_setor = p_id_setor, setor = v_setor_nome,
             data_admissao = coalesce(data_admissao, nullif(l ->> 'admissao', '')::date), updated_at = now()
       where id_colaborador = v_id;
      v_atualizados := v_atualizados + 1;
    end if;

    for pe in select * from jsonb_array_elements(coalesce(l -> 'periodos', '[]'::jsonb)) loop
      insert into public.rh_periodos (id_colaborador, inicio, fim, criado_por)
        values (v_id, (pe ->> 'inicio')::date, (pe ->> 'fim')::date, v_email)
        on conflict (id_colaborador, inicio) do nothing;
      get diagnostics v_n = row_count;
      v_periodos := v_periodos + v_n;
      select p.id_periodo into v_per from public.rh_periodos p
       where p.id_colaborador = v_id and p.inicio = (pe ->> 'inicio')::date;
      for pa in select * from jsonb_array_elements(coalesce(pe -> 'parcelas', '[]'::jsonb)) loop
        if not exists (select 1 from public.rh_ferias_parcelas x
                        where x.id_periodo = v_per and x.inicio = (pa ->> 'inicio')::date) then
          insert into public.rh_ferias_parcelas (id_periodo, inicio, dias, observacao, criado_por)
            values (v_per, (pa ->> 'inicio')::date, (pa ->> 'dias')::int, 'importado da planilha', v_email);
          v_parcelas := v_parcelas + 1;
        end if;
      end loop;
    end loop;
  end loop;

  return jsonb_build_object('novos', v_novos, 'atualizados', v_atualizados, 'periodos', v_periodos, 'parcelas', v_parcelas);
end $$;
revoke all on function public.rh_importar_ferias(text, text, jsonb) from public, anon;
grant execute on function public.rh_importar_ferias(text, text, jsonb) to authenticated;

-- ── Conferência ──────────────────────────────────────────────────────────────
do $$ begin
  if to_regclass('public.rh_periodos') is null or to_regclass('public.rh_ferias_parcelas') is null
     or not exists (select 1 from public.rh_ferias_config where id = 1) then
    raise exception 'v411: estrutura não criada';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
