-- v410 — Férias e Escala (RH), Etapa 1: setores por unidade, responsáveis e permissão RH (16/12/2026, 0.3.397).
--
-- POR QUÊ: pedido de 16/12 — levar o controle de férias da equipe (planilha "Férias - 2027") para o sistema, num
-- card de "Sistema Interno", separado por UNIDADE e por SETOR. O RH (Alessandra Pimentel no Painel) alimenta e vê
-- todas as unidades; o RESPONSÁVEL de cada setor vê e altera só o próprio setor; Admin vê tudo.
--
-- O QUE FAZ
--   1. usuarios.pode_rh (flag da tela de Usuários) + trava: só Admin (ou service role) muda essa flag.
--   2. rh_setores (setores de cada unidade) e rh_setor_responsaveis (quem responde por cada setor).
--   3. colaboradores_chabra (roster da v166, usado pelos Equipamentos) ganha id_setor e data_admissao.
--      As políticas dos Equipamentos NÃO mudam: entram políticas NOVAS (permissivas, somam) para o RH e o responsável.
--   4. Funções rh_eh_rh(), rh_tem_modulo(), rh_responsavel_de(setor).
--   5. Admins ativos ganham o módulo 'ferias_rh' (não há constraint de valores em modulos_permitidos).
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v410_ferias_rh_setores_rollback.sql
begin;

do $$ begin
  if to_regclass('public.colaboradores_chabra') is null then
    raise exception 'v410: falta a v166 (colaboradores_chabra)';
  end if;
  if to_regprocedure('public.caller_eh_admin()') is null or to_regprocedure('public.caller_unidades()') is null then
    raise exception 'v410: faltam caller_eh_admin()/caller_unidades()';
  end if;
end $$;

-- ── 1) Permissão RH no usuário ───────────────────────────────────────────────
alter table public.usuarios add column if not exists pode_rh boolean not null default false;
comment on column public.usuarios.pode_rh is
  'v410: RH do módulo Férias e Escala — vê e altera os colaboradores e os setores de todas as unidades. Só Admin marca.';

create or replace function public.usuarios_trava_pode_rh()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pode_rh is distinct from old.pode_rh
     and coalesce(auth.role(), '') <> 'service_role'
     and auth.jwt() is not null
     and not public.caller_eh_admin() then
    raise exception 'A permissão de RH só pode ser dada ou tirada por um administrador' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_usuarios_trava_pode_rh on public.usuarios;
create trigger trg_usuarios_trava_pode_rh before update of pode_rh on public.usuarios
  for each row execute function public.usuarios_trava_pode_rh();

-- ── 2) Setores e responsáveis ────────────────────────────────────────────────
create table if not exists public.rh_setores (
  id_setor    text primary key default gen_random_uuid()::text,
  id_unidade  text not null references public.unidades(id_unidade) on delete restrict,
  nome        text not null check (btrim(nome) <> ''),
  ordem       integer not null default 0,
  ativo       boolean not null default true,
  criado_por  text,
  criado_em   timestamptz not null default now()
);
create unique index if not exists ux_rh_setores_nome on public.rh_setores (id_unidade, lower(btrim(nome)));
comment on table public.rh_setores is 'v410: setores de cada unidade (Férias e Escala). O mesmo nome pode existir em unidades diferentes.';

create table if not exists public.rh_setor_responsaveis (
  id_setor       text not null references public.rh_setores(id_setor) on delete cascade,
  usuario_email  text not null check (usuario_email = lower(btrim(usuario_email)) and usuario_email <> ''),
  criado_por     text,
  criado_em      timestamptz not null default now(),
  primary key (id_setor, usuario_email)
);
create index if not exists ix_rh_setor_resp_email on public.rh_setor_responsaveis (usuario_email);
comment on table public.rh_setor_responsaveis is 'v410: quem responde por cada setor (vê e altera os colaboradores dele). E-mail em minúsculas.';

-- ── 3) Colaborador: setor e admissão ─────────────────────────────────────────
alter table public.colaboradores_chabra
  add column if not exists id_setor text references public.rh_setores(id_setor) on delete set null,
  add column if not exists data_admissao date;
create index if not exists ix_colab_chabra_setor on public.colaboradores_chabra (id_setor) where id_setor is not null;

-- ── 4) Funções de acesso ─────────────────────────────────────────────────────
create or replace function public.rh_eh_rh()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.caller_eh_admin() or exists (
    select 1 from public.usuarios u
     where lower(u.email) = lower(auth.jwt() ->> 'email') and u.ativo_sistema = true and u.pode_rh = true);
$$;
comment on function public.rh_eh_rh() is 'v410: Admin ou usuário ativo com pode_rh (Férias e Escala: todas as unidades).';

create or replace function public.rh_tem_modulo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.caller_eh_admin() or exists (
    select 1 from public.usuarios u
     where lower(u.email) = lower(auth.jwt() ->> 'email') and u.ativo_sistema = true
       and 'ferias_rh' = any(coalesce(u.modulos_permitidos, '{}')));
$$;

create or replace function public.rh_responsavel_de(p_id_setor text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_id_setor is not null and public.rh_tem_modulo() and exists (
    select 1 from public.rh_setor_responsaveis r
     where r.id_setor = p_id_setor and r.usuario_email = lower(auth.jwt() ->> 'email'));
$$;
comment on function public.rh_responsavel_de(text) is 'v410: o usuário é responsável por este setor (e tem o módulo ferias_rh).';

revoke all on function public.rh_eh_rh(), public.rh_tem_modulo(), public.rh_responsavel_de(text) from public, anon;
grant execute on function public.rh_eh_rh(), public.rh_tem_modulo(), public.rh_responsavel_de(text) to authenticated;

-- ── 5) RLS ───────────────────────────────────────────────────────────────────
alter table public.rh_setores enable row level security;
drop policy if exists rh_setores_sel on public.rh_setores;
create policy rh_setores_sel on public.rh_setores for select to authenticated
  using (public.rh_eh_rh() or public.rh_responsavel_de(id_setor));
drop policy if exists rh_setores_rw on public.rh_setores;
create policy rh_setores_rw on public.rh_setores for all to authenticated
  using (public.rh_eh_rh()) with check (public.rh_eh_rh());

alter table public.rh_setor_responsaveis enable row level security;
drop policy if exists rh_setor_resp_sel on public.rh_setor_responsaveis;
create policy rh_setor_resp_sel on public.rh_setor_responsaveis for select to authenticated
  using (public.rh_eh_rh() or public.rh_responsavel_de(id_setor));
drop policy if exists rh_setor_resp_rw on public.rh_setor_responsaveis;
create policy rh_setor_resp_rw on public.rh_setor_responsaveis for all to authenticated
  using (public.rh_eh_rh()) with check (public.rh_eh_rh());

-- colaboradores_chabra: políticas NOVAS, somam às dos Equipamentos (v166). Ninguém exclui por aqui (desativa).
drop policy if exists colab_rh_sel on public.colaboradores_chabra;
create policy colab_rh_sel on public.colaboradores_chabra for select to authenticated
  using (public.rh_eh_rh() or public.rh_responsavel_de(id_setor));
drop policy if exists colab_rh_ins on public.colaboradores_chabra;
create policy colab_rh_ins on public.colaboradores_chabra for insert to authenticated
  with check (public.rh_eh_rh());
drop policy if exists colab_rh_upd on public.colaboradores_chabra;
create policy colab_rh_upd on public.colaboradores_chabra for update to authenticated
  using (public.rh_eh_rh() or public.rh_responsavel_de(id_setor))
  with check (public.rh_eh_rh() or public.rh_responsavel_de(id_setor));

grant select, insert, update, delete on public.rh_setores, public.rh_setor_responsaveis to authenticated;

-- ── 6) Módulo para os Admins ─────────────────────────────────────────────────
update public.usuarios
   set modulos_permitidos = array_append(modulos_permitidos, 'ferias_rh')
 where perfil = 'Admin' and ativo_sistema = true
   and modulos_permitidos is not null and not ('ferias_rh' = any(modulos_permitidos));

-- ── Conferência ──────────────────────────────────────────────────────────────
do $$ begin
  if to_regclass('public.rh_setores') is null or to_regclass('public.rh_setor_responsaveis') is null then
    raise exception 'v410: tabelas não criadas';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'colaboradores_chabra' and column_name = 'id_setor') then
    raise exception 'v410: colaboradores_chabra.id_setor não criada';
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
