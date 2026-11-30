-- v378 — AEP e AET como a inspeção: tempo de trabalho (Iniciar/Pausar), conclusão com desfazer e revisão
--        (30/11/2026, 0.3.346).
--
-- POR QUÊ: pedido do João — "quero que faça o mesmo na AEP e AET considerando o botão de iniciar, concluir e todos os
-- outros que façam sentido" (prints da inspeção). Decisões dele (30/11): cronômetro igual ao da inspeção (com a trava da
-- edição sem o play), na criação Em branco · Nova revisão · Cópia de outra empresa, e Concluir igual à inspeção (com
-- confirmação e desfazer por 10 min para quem concluiu).
--
-- O QUE FAZ (o mesmo desenho do tempo de campo, v364/v365, com o laudo no lugar da inspeção):
--   laudo_sessoes              uma linha por período de trabalho de UMA pessoa numa AEP ou AET (modulo + id_relatorio):
--                              início, última atividade, fim e motivo. Uma sessão aberta por pessoa (iniciar em outro
--                              laudo fecha a anterior: TROCA). Independente das sessões de campo e do documento.
--   laudo_sessoes_correcoes    uma linha por correção do supervisor (antes/depois, justificativa).
--   laudo_empresa(modulo, id)  a empresa do laudo (para a RLS e as checagens).
--   laudo_sessao_pode(...)     quem aponta tempo: o responsável pela elaboração (nome) ou quem criou o laudo (usuario).
--   laudo_sessao_iniciar(modulo, id) · laudo_sessao_pausar(modulo, id, motivo) · laudo_sessao_atividade(modulo, id)
--   laudo_sessoes_fechar_inativas()  fecha as paradas há 30 min (INATIVIDADE); roda em cada iniciar/pausar/atividade.
--   laudo_sessao_corrigir(id_sessao, inicio, fim, justificativa)  só supervisor/admin que enxerga a empresa.
--   laudo_desfazer_conclusao(modulo, id)  quem concluiu, em até 10 min: volta a Em andamento (AEP) ou Rascunho (AET)
--                              e reabre a sessão de quem desfez.
--   aep_relatorios / aet_relatorios ganham `revisao` (nº na empresa, preenchido sozinho na inclusão; os antigos
--                              numerados pela ordem de criação) e `concluido_por` (e-mail de quem concluiu).
--                              A AET ganha também `concluido_em` (a AEP já tinha, v265).
--   gatilhos                   concluir (status CONCLUIDO) carimba concluido_em/por e fecha as sessões do laudo.
--   RLS: lê a equipe interna que enxerga a empresa; ninguém escreve direto nas sessões — só pelas funções.
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v378_laudo_sessoes_conclusao_revisao_rollback.sql
begin;

do $$ begin
  if to_regprocedure('public.sem_acento(text)') is null
     or to_regprocedure('public.psico_caller_interno()') is null
     or to_regprocedure('public.caller_pode_ver_empresa(text)') is null
     or to_regprocedure('public.auditoria_desativar(text)') is null
     or to_regprocedure('public.aep_relatorios_concluido_em()') is null then
    raise exception 'v378: falta sem_acento/psico_caller_interno/caller_pode_ver_empresa/auditoria_desativar ou a v265';
  end if;
end $$;

-- 1) Revisão e quem concluiu.
alter table public.aep_relatorios add column if not exists revisao integer;
alter table public.aep_relatorios add column if not exists concluido_por text;
alter table public.aet_relatorios add column if not exists revisao integer;
alter table public.aet_relatorios add column if not exists concluido_em timestamptz;
alter table public.aet_relatorios add column if not exists concluido_por text;

-- Os antigos: numerados pela ordem de criação na empresa (só os que ainda não têm número).
with n as (
  select id_relatorio, row_number() over (partition by id_empresa order by created_at, id_relatorio) as r
    from public.aep_relatorios)
update public.aep_relatorios a set revisao = n.r from n where a.id_relatorio = n.id_relatorio and a.revisao is null;
with n as (
  select id_relatorio, row_number() over (partition by id_empresa order by created_at, id_relatorio) as r
    from public.aet_relatorios)
update public.aet_relatorios a set revisao = n.r from n where a.id_relatorio = n.id_relatorio and a.revisao is null;
update public.aet_relatorios set concluido_em = coalesce(updated_at, created_at)
 where status = 'CONCLUIDO' and concluido_em is null;

-- Nº da revisão na inclusão: o maior da empresa + 1.
create or replace function public.laudo_revisao_trg()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.revisao is null then
    if tg_table_name = 'aep_relatorios' then
      select coalesce(max(revisao), 0) + 1 into new.revisao from public.aep_relatorios where id_empresa = new.id_empresa;
    else
      select coalesce(max(revisao), 0) + 1 into new.revisao from public.aet_relatorios where id_empresa = new.id_empresa;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_aep_relatorios_revisao on public.aep_relatorios;
create trigger trg_aep_relatorios_revisao before insert on public.aep_relatorios
  for each row execute function public.laudo_revisao_trg();
drop trigger if exists trg_aet_relatorios_revisao on public.aet_relatorios;
create trigger trg_aet_relatorios_revisao before insert on public.aet_relatorios
  for each row execute function public.laudo_revisao_trg();

-- Concluir carimba quando e quem (AEP: a função da v265 passa a carimbar também quem; AET: a mesma regra).
create or replace function public.aep_relatorios_concluido_em()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'CONCLUIDO' and (tg_op = 'INSERT' or old.status is distinct from 'CONCLUIDO') then
    new.concluido_em := now();
    new.concluido_por := nullif(lower(coalesce(auth.jwt() ->> 'email', '')), '');
  elsif new.status <> 'CONCLUIDO' then
    new.concluido_em := null;
    new.concluido_por := null;
  end if;
  return new;
end $$;
drop trigger if exists trg_aet_relatorios_concluido_em on public.aet_relatorios;
create trigger trg_aet_relatorios_concluido_em
  before insert or update of status on public.aet_relatorios
  for each row execute function public.aep_relatorios_concluido_em();

-- 2) Sessões de trabalho do laudo.
create table if not exists public.laudo_sessoes (
  id_sessao        text primary key default ('LDS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  modulo           text not null check (modulo in ('aep', 'aet')),
  id_relatorio     uuid not null,
  id_usuario       text not null,
  nome             text not null,
  email            text not null,
  inicio           timestamptz not null default now(),
  ultima_atividade timestamptz not null default now(),
  fim              timestamptz,
  motivo_fim       text check (motivo_fim is null or motivo_fim in (
                     'PAUSA', 'DESLOCAMENTO', 'AGUARDANDO_CLIENTE', 'OUTRA_PRIORIDADE', 'FIM_EXPEDIENTE',
                     'TROCA', 'INATIVIDADE', 'CONCLUIDO')),
  fechada_auto     boolean not null default false,
  corrigida        boolean not null default false,
  check (fim is null or fim >= inicio),
  check ((fim is null) = (motivo_fim is null))
);
comment on table public.laudo_sessoes is 'AEP/AET: períodos de trabalho de cada pessoa no laudo (Iniciar/Pausar/Retomar). v378.';
create unique index if not exists ux_laudo_sessao_aberta on public.laudo_sessoes (id_usuario) where fim is null;
create index if not exists ix_laudo_sessoes_laudo on public.laudo_sessoes (modulo, id_relatorio, inicio);
create index if not exists ix_laudo_sessoes_usuario on public.laudo_sessoes (id_usuario, inicio);

create table if not exists public.laudo_sessoes_correcoes (
  id_correcao   text primary key default ('LDC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  id_sessao     text not null,
  modulo        text not null check (modulo in ('aep', 'aet')),
  id_relatorio  uuid not null,
  antes         jsonb not null,
  depois        jsonb not null,
  justificativa text not null check (length(btrim(justificativa)) >= 5),
  corrigido_por text not null,
  corrigido_em  timestamptz not null default now()
);
comment on table public.laudo_sessoes_correcoes is 'AEP/AET: correções de sessão pelo supervisor (antes/depois, justificativa). v378.';
create index if not exists ix_laudo_correcoes_laudo on public.laudo_sessoes_correcoes (modulo, id_relatorio);

select public.auditoria_desativar('laudo_sessoes');

create or replace function public.laudo_empresa(p_modulo text, p_id_relatorio uuid)
returns text language sql stable security definer set search_path = public as $$
  select case p_modulo
           when 'aep' then (select id_empresa from public.aep_relatorios where id_relatorio = p_id_relatorio)
           when 'aet' then (select id_empresa from public.aet_relatorios where id_relatorio = p_id_relatorio)
         end;
$$;

alter table public.laudo_sessoes enable row level security;
drop policy if exists laudo_sessoes_select on public.laudo_sessoes;
create policy laudo_sessoes_select on public.laudo_sessoes for select to authenticated
  using (public.psico_caller_interno() and public.caller_pode_ver_empresa(public.laudo_empresa(modulo, id_relatorio)));
revoke insert, update, delete on public.laudo_sessoes from anon, authenticated;
grant select on public.laudo_sessoes to authenticated;

alter table public.laudo_sessoes_correcoes enable row level security;
drop policy if exists laudo_sessoes_correcoes_select on public.laudo_sessoes_correcoes;
create policy laudo_sessoes_correcoes_select on public.laudo_sessoes_correcoes for select to authenticated
  using (public.psico_caller_interno() and public.caller_pode_ver_empresa(public.laudo_empresa(modulo, id_relatorio)));
revoke insert, update, delete on public.laudo_sessoes_correcoes from anon, authenticated;
grant select on public.laudo_sessoes_correcoes to authenticated;

-- Quem está chamando (interno, ativo, que enxerga a empresa do laudo).
create or replace function public.laudo_sessao_quem(p_modulo text, p_id_relatorio uuid)
returns public.usuarios language plpgsql stable security definer set search_path = public as $$
declare u public.usuarios; v_empresa text;
begin
  if p_modulo not in ('aep', 'aet') then raise exception 'modulo invalido'; end if;
  select * into u from public.usuarios
   where lower(email) = lower(auth.jwt() ->> 'email') and ativo_sistema = true limit 1;
  if u.id_usuario is null or u.perfil = 'Cliente' then raise exception 'sem permissao'; end if;
  v_empresa := public.laudo_empresa(p_modulo, p_id_relatorio);
  if v_empresa is null then raise exception 'laudo nao encontrado'; end if;
  if not public.caller_pode_ver_empresa(v_empresa) then raise exception 'sem acesso a esta empresa'; end if;
  return u;
end $$;

-- Quem aponta tempo no laudo: o responsável pela elaboração (pelo nome) ou quem criou o laudo.
create or replace function public.laudo_sessao_pode(p_modulo text, p_id_relatorio uuid, p_nome text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_resp text; v_usuario uuid;
begin
  if p_modulo = 'aep' then
    select responsavel_elaboracao, usuario into v_resp, v_usuario from public.aep_relatorios where id_relatorio = p_id_relatorio;
  else
    select responsavel_elaboracao, usuario into v_resp, v_usuario from public.aet_relatorios where id_relatorio = p_id_relatorio;
  end if;
  return (nullif(btrim(v_resp), '') is not null
          and lower(public.sem_acento(btrim(v_resp))) = lower(public.sem_acento(btrim(coalesce(p_nome, '')))))
      or (v_usuario is not null and v_usuario = auth.uid());
end $$;

create or replace function public.laudo_status(p_modulo text, p_id_relatorio uuid)
returns text language sql stable security definer set search_path = public as $$
  select case p_modulo
           when 'aep' then (select status from public.aep_relatorios where id_relatorio = p_id_relatorio)
           when 'aet' then (select status from public.aet_relatorios where id_relatorio = p_id_relatorio)
         end;
$$;

create or replace function public.laudo_sessoes_fechar_inativas()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.laudo_sessoes
     set fim = ultima_atividade, motivo_fim = 'INATIVIDADE', fechada_auto = true
   where fim is null and ultima_atividade < now() - interval '30 minutes';
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.laudo_sessao_iniciar(p_modulo text, p_id_relatorio uuid)
returns text language plpgsql security definer set search_path = public as $$
declare u public.usuarios; v_aberta text; v_modulo text; v_id uuid;
begin
  u := public.laudo_sessao_quem(p_modulo, p_id_relatorio);
  if not public.laudo_sessao_pode(p_modulo, p_id_relatorio, u.nome) then
    raise exception 'so o responsavel pela elaboracao ou quem criou o laudo aponta tempo';
  end if;
  if public.laudo_status(p_modulo, p_id_relatorio) = 'CONCLUIDO' then raise exception 'laudo ja concluido'; end if;

  perform public.laudo_sessoes_fechar_inativas();
  select id_sessao, modulo, id_relatorio into v_aberta, v_modulo, v_id from public.laudo_sessoes
   where id_usuario = u.id_usuario and fim is null;
  if v_aberta is not null and v_modulo = p_modulo and v_id = p_id_relatorio then
    update public.laudo_sessoes set ultima_atividade = now() where id_sessao = v_aberta;
    return v_aberta;
  end if;
  if v_aberta is not null then
    update public.laudo_sessoes set fim = greatest(now(), inicio), motivo_fim = 'TROCA' where id_sessao = v_aberta;
  end if;
  insert into public.laudo_sessoes (modulo, id_relatorio, id_usuario, nome, email)
  values (p_modulo, p_id_relatorio, u.id_usuario, u.nome, lower(u.email))
  returning id_sessao into v_aberta;
  return v_aberta;
end $$;

create or replace function public.laudo_sessao_pausar(p_modulo text, p_id_relatorio uuid, p_motivo text default 'PAUSA')
returns boolean language plpgsql security definer set search_path = public as $$
declare u public.usuarios; n integer;
begin
  if coalesce(p_motivo, 'PAUSA') not in ('PAUSA', 'DESLOCAMENTO', 'AGUARDANDO_CLIENTE', 'OUTRA_PRIORIDADE', 'FIM_EXPEDIENTE') then
    raise exception 'motivo invalido';
  end if;
  u := public.laudo_sessao_quem(p_modulo, p_id_relatorio);
  perform public.laudo_sessoes_fechar_inativas();
  update public.laudo_sessoes
     set fim = greatest(now(), inicio), ultima_atividade = greatest(now(), inicio), motivo_fim = coalesce(p_motivo, 'PAUSA')
   where id_usuario = u.id_usuario and modulo = p_modulo and id_relatorio = p_id_relatorio and fim is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function public.laudo_sessao_atividade(p_modulo text, p_id_relatorio uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare u public.usuarios; n integer;
begin
  u := public.laudo_sessao_quem(p_modulo, p_id_relatorio);
  perform public.laudo_sessoes_fechar_inativas();
  update public.laudo_sessoes set ultima_atividade = now()
   where id_usuario = u.id_usuario and modulo = p_modulo and id_relatorio = p_id_relatorio and fim is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function public.laudo_sessao_corrigir(
  p_id_sessao text, p_inicio timestamptz, p_fim timestamptz, p_justificativa text)
returns void language plpgsql security definer set search_path = public as $$
declare u public.usuarios; s public.laudo_sessoes;
begin
  select * into u from public.usuarios
   where lower(email) = lower(auth.jwt() ->> 'email') and ativo_sistema = true limit 1;
  if u.id_usuario is null or not (u.perfil = 'Admin' or u.nivel in ('Aprovacao', 'Admin')) then
    raise exception 'so supervisor ou administrador corrige sessao';
  end if;
  select * into s from public.laudo_sessoes where id_sessao = p_id_sessao for update;
  if s.id_sessao is null then raise exception 'sessao nao encontrada'; end if;
  if not public.caller_pode_ver_empresa(public.laudo_empresa(s.modulo, s.id_relatorio)) then
    raise exception 'sem acesso a esta empresa';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) < 5 then raise exception 'justificativa obrigatoria'; end if;
  if p_inicio is null or p_fim is null or p_fim < p_inicio then raise exception 'fim antes do inicio'; end if;
  if p_fim > now() + interval '1 minute' then raise exception 'fim no futuro'; end if;
  if exists (
       select 1 from public.laudo_sessoes o
        where o.id_usuario = s.id_usuario and o.id_sessao <> s.id_sessao
          and o.inicio < p_fim and coalesce(o.fim, o.ultima_atividade) > p_inicio) then
    raise exception 'o periodo sobrepoe outra sessao da mesma pessoa';
  end if;

  insert into public.laudo_sessoes_correcoes (id_sessao, modulo, id_relatorio, antes, depois, justificativa, corrigido_por)
  values (s.id_sessao, s.modulo, s.id_relatorio,
          jsonb_build_object('inicio', s.inicio, 'fim', s.fim, 'motivo_fim', s.motivo_fim),
          jsonb_build_object('inicio', p_inicio, 'fim', least(p_fim, now()), 'motivo_fim', coalesce(s.motivo_fim, 'PAUSA')),
          btrim(p_justificativa), lower(u.email));

  update public.laudo_sessoes
     set inicio = p_inicio, fim = least(p_fim, now()), motivo_fim = coalesce(motivo_fim, 'PAUSA'),
         ultima_atividade = least(p_fim, now()), corrigida = true
   where id_sessao = s.id_sessao;
end $$;

-- Concluir o laudo fecha as sessões abertas dele.
create or replace function public.laudo_sessoes_fechar_por_status_trg()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status = 'CONCLUIDO' then
    update public.laudo_sessoes
       set fim = greatest(now(), inicio), motivo_fim = 'CONCLUIDO'
     where modulo = tg_argv[0] and id_relatorio = new.id_relatorio and fim is null;
  end if;
  return null;
end $$;
drop trigger if exists trg_aep_laudo_sessoes_fechar on public.aep_relatorios;
create trigger trg_aep_laudo_sessoes_fechar after update of status on public.aep_relatorios
  for each row execute function public.laudo_sessoes_fechar_por_status_trg('aep');
drop trigger if exists trg_aet_laudo_sessoes_fechar on public.aet_relatorios;
create trigger trg_aet_laudo_sessoes_fechar after update of status on public.aet_relatorios
  for each row execute function public.laudo_sessoes_fechar_por_status_trg('aet');

-- Quem concluiu desfaz em até 10 min: o laudo volta e a sessão de quem desfez reabre (se ele aponta tempo).
create or replace function public.laudo_desfazer_conclusao(p_modulo text, p_id_relatorio uuid)
returns void language plpgsql security definer set search_path = public as $$
declare u public.usuarios; v_por text; v_em timestamptz; v_status text;
begin
  u := public.laudo_sessao_quem(p_modulo, p_id_relatorio);
  if p_modulo = 'aep' then
    select status, concluido_por, concluido_em into v_status, v_por, v_em from public.aep_relatorios where id_relatorio = p_id_relatorio for update;
  else
    select status, concluido_por, concluido_em into v_status, v_por, v_em from public.aet_relatorios where id_relatorio = p_id_relatorio for update;
  end if;
  if v_status is distinct from 'CONCLUIDO' then raise exception 'o laudo nao esta concluido'; end if;
  if v_por is null or lower(v_por) <> lower(u.email) then raise exception 'so quem concluiu desfaz a conclusao'; end if;
  if v_em is null or v_em < now() - interval '10 minutes' then
    raise exception 'passaram os 10 minutos: peca ao supervisor para reabrir';
  end if;
  if p_modulo = 'aep' then
    update public.aep_relatorios set status = 'EM_ANDAMENTO', updated_at = now() where id_relatorio = p_id_relatorio;
  else
    update public.aet_relatorios set status = 'RASCUNHO', updated_at = now() where id_relatorio = p_id_relatorio;
  end if;
  if public.laudo_sessao_pode(p_modulo, p_id_relatorio, u.nome) then
    perform public.laudo_sessao_iniciar(p_modulo, p_id_relatorio);
  end if;
end $$;

revoke all on function public.laudo_revisao_trg() from public, anon, authenticated;
revoke all on function public.laudo_empresa(text, uuid) from public, anon, authenticated;
revoke all on function public.laudo_status(text, uuid) from public, anon, authenticated;
revoke all on function public.laudo_sessao_quem(text, uuid) from public, anon, authenticated;
revoke all on function public.laudo_sessao_pode(text, uuid, text) from public, anon, authenticated;
revoke all on function public.laudo_sessoes_fechar_inativas() from public, anon, authenticated;
revoke all on function public.laudo_sessoes_fechar_por_status_trg() from public, anon, authenticated;
revoke all on function public.laudo_sessao_iniciar(text, uuid) from public, anon;
revoke all on function public.laudo_sessao_pausar(text, uuid, text) from public, anon;
revoke all on function public.laudo_sessao_atividade(text, uuid) from public, anon;
revoke all on function public.laudo_sessao_corrigir(text, timestamptz, timestamptz, text) from public, anon;
revoke all on function public.laudo_desfazer_conclusao(text, uuid) from public, anon;
-- A RLS das sessões chama laudo_empresa: quem lê precisa poder executá-la.
grant execute on function public.laudo_empresa(text, uuid) to authenticated;
grant execute on function public.laudo_sessao_iniciar(text, uuid) to authenticated;
grant execute on function public.laudo_sessao_pausar(text, uuid, text) to authenticated;
grant execute on function public.laudo_sessao_atividade(text, uuid) to authenticated;
grant execute on function public.laudo_sessao_corrigir(text, timestamptz, timestamptz, text) to authenticated;
grant execute on function public.laudo_desfazer_conclusao(text, uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
