-- v400 — Apresentação de Indicadores (E4b): foto mensal dos indicadores + números do "Evolução do Programa".
--
-- 1) indicadores_snapshot (especificação 6.3: mes · unidade_id · indicador · valor)
--    Pulso de Segurança, saúde dos documentos e pendências são fotografias do momento: não dá para recalcular um mês
--    passado. Em vez de um job no banco (que duplicaria as regras escritas em TypeScript), a PRÓPRIA página grava: a 1ª
--    pessoa que abre a Apresentação ou o Início num mês novo grava, uma vez, os números do mês que fechou, calculados
--    com as mesmas funções da tela (calcularPulso, contarSaude, pendências da Apresentação). Quem chegar depois não
--    sobrescreve (on conflict do nothing). gravado_em mostra quando a foto foi tirada.
--    Grava SÓ pela função indicadores_snapshot_gravar (security definer): só o mês que acabou de fechar (horário de São
--    Paulo), só os indicadores da lista, e só por Admin — quem enxerga a carteira inteira (um Técnico com vínculo veria
--    só as empresas dele e gravaria uma foto parcial). Lê: quem tem o módulo Indicadores.
--
-- 2) apresentacao_programa(p_unidade): totais por mês para a seção "Evolução do Programa" que vêm de tabelas que só o
--    Admin lê (presença, auditoria) ou que a tela não carrega (PDFs gerados, ações, empresas). Devolve SÓ contagens
--    agregadas — nenhum nome, e-mail ou evento. Exige o módulo Indicadores (ind_tem).
--    Auditoria: "pessoas" = ação de usuário logado (role authenticated com e-mail); o resto (postgres, service_role,
--    anon: agenda Google, SLA, gatilhos) = automático.
--
-- Rollback: scripts/sql/v400_indicadores_snapshot_rollback.sql

begin;

create table if not exists public.indicadores_snapshot (
  mes date not null check (extract(day from mes) = 1),
  -- '' = toda a carteira (Pulso e saúde são sempre da carteira, como no Início).
  unidade_id text not null default '',
  indicador text not null,
  valor numeric null,
  gravado_em timestamptz not null default now(),
  gravado_por text null,
  primary key (mes, unidade_id, indicador)
);

comment on table public.indicadores_snapshot is 'Apresentação de Indicadores: foto mensal (Pulso, saúde dos documentos, pendências), gravada pela página no 1º acesso do mês seguinte (v400).';

alter table public.indicadores_snapshot enable row level security;

drop policy if exists indicadores_snapshot_ler on public.indicadores_snapshot;
create policy indicadores_snapshot_ler on public.indicadores_snapshot for select to authenticated
  using (public.ind_tem('indicadores_seguranca'));

revoke all on public.indicadores_snapshot from anon;
grant select on public.indicadores_snapshot to authenticated;

-- Indicadores aceitos (a tela é a dona do cálculo; o banco só guarda).
create or replace function public.indicadores_snapshot_gravar(p_mes date, p_unidade text, p_itens jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_fechado date := (date_trunc('month', (now() at time zone 'America/Sao_Paulo')) - interval '1 month')::date;
  v_n integer;
begin
  if v_email is null or not exists (
    select 1 from public.usuarios u where lower(u.email) = v_email and u.perfil = 'Admin' and coalesce(u.ativo_sistema, true)
  ) then
    return 0;
  end if;
  -- Só o mês que acabou de fechar: não dá para "corrigir" um mês antigo nem gravar o futuro.
  if p_mes is distinct from v_fechado or jsonb_typeof(p_itens) is distinct from 'array' then
    return 0;
  end if;

  insert into public.indicadores_snapshot (mes, unidade_id, indicador, valor, gravado_por)
  select v_fechado, coalesce(p_unidade, ''), i ->> 'indicador', (i ->> 'valor')::numeric, v_email
    from jsonb_array_elements(p_itens) i
   where i ->> 'indicador' in (
           'pulso', 'saude_em_dia', 'saude_vencendo', 'saude_vencido', 'saude_sem_validade',
           'pendencias_total', 'pendencias_criticas', 'prazo_vencido')
     and (i ->> 'valor' is null or (i ->> 'valor') ~ '^-?[0-9]+(\.[0-9]+)?$')
  on conflict (mes, unidade_id, indicador) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function public.indicadores_snapshot_gravar(date, text, jsonb) from public, anon;
grant execute on function public.indicadores_snapshot_gravar(date, text, jsonb) to authenticated;

create or replace function public.apresentacao_programa(p_unidade text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ini date;
  v_res jsonb;
begin
  if not public.ind_tem('indicadores_seguranca') then
    return null;
  end if;

  select date_trunc('month', least(
           (select min(bloco) at time zone 'America/Sao_Paulo' from presenca_pings),
           (select min(ocorrido_em) at time zone 'America/Sao_Paulo' from auditoria_eventos),
           (select min(created_at) at time zone 'America/Sao_Paulo' from empresas)))::date
    into v_ini;
  v_ini := greatest(coalesce(v_ini, date_trunc('month', v_hoje)::date), (date_trunc('month', v_hoje) - interval '35 months')::date);

  with meses as (
    select generate_series(v_ini, date_trunc('month', v_hoje)::date, interval '1 month')::date as mes
  ),
  emp as (
    select id_empresa, created_at from empresas where nullif(p_unidade, '') is null or id_unidade = p_unidade
  ),
  pres as (
    select date_trunc('month', bloco at time zone 'America/Sao_Paulo')::date as mes,
           round(sum(least(pings, 5)) / 60.0, 1) as horas, count(distinct usuario_email) as pessoas
      from presenca_pings group by 1
  ),
  aud as (
    select date_trunc('month', ocorrido_em at time zone 'America/Sao_Paulo')::date as mes,
           count(*) filter (where usuario_role = 'authenticated' and usuario_email is not null) as pessoas,
           count(*) filter (where not (usuario_role = 'authenticated' and usuario_email is not null)) as auto
      from auditoria_eventos group by 1
  ),
  empm as (
    select date_trunc('month', created_at at time zone 'America/Sao_Paulo')::date as mes, count(*) as n from emp group by 1
  )
  select jsonb_build_object(
    'meses', (select coalesce(jsonb_agg(jsonb_build_object(
        'mes', to_char(m.mes, 'YYYY-MM'),
        'horas_ativas', coalesce(p.horas, 0),
        'pessoas_ativas', coalesce(p.pessoas, 0),
        'eventos_pessoas', coalesce(a.pessoas, 0),
        'eventos_auto', coalesce(a.auto, 0),
        'empresas_novas', coalesce(e.n, 0),
        'empresas_total', (select count(*) from emp where (created_at at time zone 'America/Sao_Paulo')::date < (m.mes + interval '1 month')::date)
      ) order by m.mes), '[]'::jsonb)
      from meses m left join pres p using (mes) left join aud a using (mes) left join empm e using (mes)),
    'inicio', jsonb_build_object(
        'presenca', (select to_char(min(bloco) at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') from presenca_pings),
        'auditoria', (select to_char(min(ocorrido_em) at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') from auditoria_eventos)),
    'totais', jsonb_build_object(
        'pdfs', (select count(*) from pdfs_gerados g where nullif(p_unidade, '') is null or g.empresa_id in (select id_empresa from emp)),
        'acoes', (select count(*) from acoes_5w2h x where nullif(p_unidade, '') is null or x.id_empresa in (select id_empresa from emp)),
        'empresas', (select count(*) from emp))
  ) into v_res;
  return v_res;
end $$;

revoke all on function public.apresentacao_programa(text) from public, anon;
grant execute on function public.apresentacao_programa(text) to authenticated;

commit;
