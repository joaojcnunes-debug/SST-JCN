-- v412 — Férias e Escala (RH), Etapa 3: escala 5x2 (horário e almoço) e gestor de cada colaborador (16/12/2026, 0.3.399).
--
-- POR QUÊ: a aba "Escala 5x2 - A partir de 1612" da planilha da Segurança do Trabalho (Teresópolis) diz, de cada pessoa,
-- o gestor, o horário (07h-16h24, 07h36-17h, 08h-17h24), a saída de almoço (11h30, 12h, 12h30, 13h ou "sem horário
-- fixo") e um "ok" = combinado com o colaborador. A escala muda com o tempo ("a partir de 16/12"): por isso cada
-- escala tem "vale a partir de" e as antigas ficam como histórico.
--
-- O QUE FAZ
--   1. colaboradores_chabra.id_gestor: o gestor da pessoa (outro colaborador).
--   2. rh_escalas: escala por colaborador e data de início (entrada, saída, almoço ou livre, combinado).
--      RLS igual às férias: RH e responsável do setor da pessoa (rh_pode_colab, v411).
--   3. rh_importar_escala(unidade, setor, vale_desde, linhas): grava a aba da planilha (só RH; no SQL Editor também).
--      Quem não existe é criado na unidade/setor escolhidos; o gestor é ligado pelo nome completo.
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v412_ferias_rh_escala_rollback.sql
begin;

do $$ begin
  if to_regclass('public.rh_periodos') is null or to_regprocedure('public.rh_pode_colab(text)') is null then
    raise exception 'v412: falta a v411 (Férias e Escala, Etapa 2)';
  end if;
end $$;

-- ── 1) Gestor ────────────────────────────────────────────────────────────────
alter table public.colaboradores_chabra
  add column if not exists id_gestor text references public.colaboradores_chabra(id_colaborador) on delete set null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'colaboradores_chabra_gestor_nao_proprio') then
    alter table public.colaboradores_chabra
      add constraint colaboradores_chabra_gestor_nao_proprio check (id_gestor is null or id_gestor <> id_colaborador);
  end if;
end $$;
create index if not exists ix_colab_chabra_gestor on public.colaboradores_chabra (id_gestor) where id_gestor is not null;
comment on column public.colaboradores_chabra.id_gestor is 'v412: gestor direto (outro colaborador). Férias e Escala.';

-- ── 2) Escalas ───────────────────────────────────────────────────────────────
create table if not exists public.rh_escalas (
  id_escala      text primary key default gen_random_uuid()::text,
  id_colaborador text not null references public.colaboradores_chabra(id_colaborador) on delete cascade,
  vale_desde     date not null,
  tipo           text not null default '5x2' check (tipo in ('5x2')),
  entrada        time not null,
  saida          time not null,
  almoco         time,
  almoco_livre   boolean not null default false,
  combinado      boolean not null default false,
  observacao     text,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  atualizado_por text,
  atualizado_em  timestamptz,
  check (saida > entrada),
  check (almoco_livre or almoco is not null),
  check (almoco is null or (almoco > entrada and almoco < saida)),
  unique (id_colaborador, vale_desde)
);
create index if not exists ix_rh_escalas_colab on public.rh_escalas (id_colaborador, vale_desde desc);
comment on table public.rh_escalas is
  'v412: escala 5x2 (segunda a sexta) de um colaborador a partir de uma data. A vigente é a de maior vale_desde <= hoje.';

alter table public.rh_escalas enable row level security;
drop policy if exists rh_escalas_all on public.rh_escalas;
create policy rh_escalas_all on public.rh_escalas for all to authenticated
  using (public.rh_pode_colab(id_colaborador)) with check (public.rh_pode_colab(id_colaborador));
grant select, insert, update, delete on public.rh_escalas to authenticated;

-- ── 3) Importar a aba de escala ─────────────────────────────────────────────
-- p_linhas: [{ "nome", "gestor": nome completo|null, "entrada": "HH:MM", "saida": "HH:MM", "almoco": "HH:MM"|null,
--              "almoco_livre": bool, "combinado": bool }]
-- Reconhece as pessoas pelo nome (sem acento, maiúsculas e espaços), como rh_importar_ferias. Quem não existe entra na
-- unidade/setor escolhidos (sem admissão). Escala no mesmo "vale a partir de" é atualizada (não duplica).
-- O gestor é ligado depois de todos existirem; gestor igual à própria pessoa fica vazio.
create or replace function public.rh_importar_escala(p_id_unidade text, p_id_setor text, p_vale_desde date, p_linhas jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  l jsonb;
  v_id text; v_gestor text; v_setor_nome text; v_email text; v_n int;
  v_novos int := 0; v_escalas int := 0; v_gestores int := 0;
  c_de constant text := 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüç';
  c_para constant text := 'AAAAAEEEEIIIIOOOOOUUUUCaaaaaeeeeiiiiooooouuuuc';
begin
  if auth.jwt() is not null and not public.rh_eh_rh() then
    raise exception 'Só o RH importa a escala' using errcode = '42501';
  end if;
  if p_vale_desde is null then
    raise exception 'Informe a data a partir da qual a escala vale' using errcode = '22023';
  end if;
  select s.nome into v_setor_nome from public.rh_setores s where s.id_setor = p_id_setor and s.id_unidade = p_id_unidade;
  if v_setor_nome is null then
    raise exception 'Setor não encontrado nesta unidade' using errcode = '22023';
  end if;
  v_email := coalesce(lower(auth.jwt() ->> 'email'), 'importação');

  create temp table if not exists _rh_imp_escala (id_colab text primary key, gestor_chave text) on commit drop;
  truncate _rh_imp_escala;

  for l in select * from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) loop
    continue when btrim(coalesce(l ->> 'nome', '')) = '';
    v_id := null;
    select c.id_colaborador into v_id from public.colaboradores_chabra c
     where lower(translate(btrim(regexp_replace(c.nome, '\s+', ' ', 'g')), c_de, c_para))
         = lower(translate(btrim(regexp_replace(l ->> 'nome', '\s+', ' ', 'g')), c_de, c_para))
     order by c.ativo desc, c.criado_em limit 1;
    if v_id is null then
      insert into public.colaboradores_chabra (id_unidade, nome, setor, id_setor, ativo, criado_por)
        values (p_id_unidade, btrim(regexp_replace(l ->> 'nome', '\s+', ' ', 'g')), v_setor_nome, p_id_setor, true, v_email)
        returning id_colaborador into v_id;
      v_novos := v_novos + 1;
    end if;

    insert into public.rh_escalas (id_colaborador, vale_desde, entrada, saida, almoco, almoco_livre, combinado, criado_por)
      values (v_id, p_vale_desde, (l ->> 'entrada')::time, (l ->> 'saida')::time,
              case when coalesce((l ->> 'almoco_livre')::boolean, false) then null else nullif(l ->> 'almoco', '')::time end,
              coalesce((l ->> 'almoco_livre')::boolean, false), coalesce((l ->> 'combinado')::boolean, false), v_email)
    on conflict (id_colaborador, vale_desde) do update
      set entrada = excluded.entrada, saida = excluded.saida, almoco = excluded.almoco,
          almoco_livre = excluded.almoco_livre, combinado = excluded.combinado,
          atualizado_por = v_email, atualizado_em = now();
    v_escalas := v_escalas + 1;

    if nullif(btrim(coalesce(l ->> 'gestor', '')), '') is not null then
      insert into _rh_imp_escala values (v_id, lower(translate(btrim(regexp_replace(l ->> 'gestor', '\s+', ' ', 'g')), c_de, c_para)))
        on conflict (id_colab) do update set gestor_chave = excluded.gestor_chave;
    end if;
  end loop;

  -- Segunda volta: gestor pelo nome completo (agora que todos existem).
  for v_id, v_gestor in select id_colab, gestor_chave from _rh_imp_escala loop
    update public.colaboradores_chabra c
       set id_gestor = g.id_colaborador, updated_at = now()
      from (select c2.id_colaborador from public.colaboradores_chabra c2
             where lower(translate(btrim(regexp_replace(c2.nome, '\s+', ' ', 'g')), c_de, c_para)) = v_gestor
             order by c2.ativo desc, c2.criado_em limit 1) g
     where c.id_colaborador = v_id and g.id_colaborador <> v_id
       and c.id_gestor is distinct from g.id_colaborador;
    get diagnostics v_n = row_count;
    v_gestores := v_gestores + v_n;
  end loop;

  return jsonb_build_object('novos', v_novos, 'escalas', v_escalas, 'gestores', v_gestores);
end $$;
revoke all on function public.rh_importar_escala(text, text, date, jsonb) from public, anon;
grant execute on function public.rh_importar_escala(text, text, date, jsonb) to authenticated;

-- ── Conferência ──────────────────────────────────────────────────────────────
do $$ begin
  if to_regclass('public.rh_escalas') is null
     or not exists (select 1 from information_schema.columns where table_name = 'colaboradores_chabra' and column_name = 'id_gestor') then
    raise exception 'v412: estrutura não criada';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
