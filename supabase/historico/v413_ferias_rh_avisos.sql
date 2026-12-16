-- v413 — Férias e Escala (RH), Etapa 4: avisos no sino (e e-mail) sobre prazos e férias que vão começar (16/12/2026, 0.3.400).
--
-- POR QUÊ: o RH e os responsáveis de setor só viam um prazo vencendo abrindo a tela Férias. Decisão do usuário (16/12):
-- avisar o RH e os responsáveis do setor da pessoa quando um período com dias para programar passa do ideal, do prazo do
-- gestor e da data máxima; 30 dias antes do limite da CLT (férias em dobro); e 7 dias antes de férias começarem.
--
-- O QUE FAZ
--   1. rh_ferias_avisos_enviados: o que já foi avisado (cada aviso sai UMA vez por período/parcela).
--   2. rh_ferias_destinatarios(id_colaborador): RH (pode_rh) e responsáveis do setor da pessoa, ativos, com o módulo.
--   3. rh_ferias_avisos_diario(): monta os avisos do dia na fila gestao_notificacoes (tipo 'ferias'): o sino da foto e
--      o e-mail do worker de avisos já usam essa fila. Num período que já passou de vários marcos (primeira rodada),
--      só o marco mais adiantado é avisado; os anteriores ficam marcados como enviados.
--   4. pg_cron 'rh-ferias-avisos' todo dia às 09:10 UTC (06:10 em Brasília), se o pg_cron existir.
--
-- REAPLICAR: idempotente. ROLLBACK: scripts/sql/v413_ferias_rh_avisos_rollback.sql
begin;

do $$ begin
  if to_regclass('public.rh_ferias_parcelas') is null or to_regclass('public.gestao_notificacoes') is null then
    raise exception 'v413: falta a v411 (Férias e Escala, Etapa 2) ou a fila gestao_notificacoes';
  end if;
end $$;

-- ── 1) Avisos já enviados ────────────────────────────────────────────────────
create table if not exists public.rh_ferias_avisos_enviados (
  chave     text primary key,  -- 'periodo:<id>:<marco>' ou 'parcela:<id>:lembrete'
  enviado_em timestamptz not null default now()
);
alter table public.rh_ferias_avisos_enviados enable row level security;  -- sem política: só as funções abaixo mexem
comment on table public.rh_ferias_avisos_enviados is 'v413: avisos de férias já enviados (para não repetir).';

-- ── 2) Quem recebe ───────────────────────────────────────────────────────────
create or replace function public.rh_ferias_destinatarios(p_id_colaborador text)
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select distinct lower(btrim(u.email))
    from public.usuarios u
    join public.colaboradores_chabra c on c.id_colaborador = p_id_colaborador
   where u.ativo_sistema = true and u.email like '%@%'
     and (u.perfil = 'Admin' or 'ferias_rh' = any(coalesce(u.modulos_permitidos, '{}')))
     and (u.pode_rh = true
          or exists (select 1 from public.rh_setor_responsaveis r
                      where r.id_setor = c.id_setor and r.usuario_email = lower(btrim(u.email))));
$$;
revoke all on function public.rh_ferias_destinatarios(text) from public, anon, authenticated;

-- ── 3) Os avisos do dia ──────────────────────────────────────────────────────
create or replace function public.rh_ferias_avisos_diario()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ideal int := 59; v_gestor int := 242; v_maxima int := 318; p record; pa record; d text;
  v_marcos text[]; v_datas date[]; v_i int; v_alto int; v_saldo int;
  v_titulo text; v_msg text; v_n int := 0;
begin
  select coalesce(max(dias_ideal), 59), coalesce(max(dias_gestor), 242), coalesce(max(dias_maxima), 318)
    into v_ideal, v_gestor, v_maxima from public.rh_ferias_config where id = 1;

  -- a) Prazos de períodos já terminados que ainda têm dias para programar.
  for p in
    select pe.id_periodo, pe.inicio, pe.fim, pe.dias_direito, c.id_colaborador, c.nome,
           coalesce((select sum(x.dias) from public.rh_ferias_parcelas x where x.id_periodo = pe.id_periodo), 0) as programados
      from public.rh_periodos pe
      join public.colaboradores_chabra c on c.id_colaborador = pe.id_colaborador and c.ativo
     where pe.fim < v_hoje
  loop
    v_saldo := p.dias_direito - p.programados;
    continue when v_saldo <= 0;
    v_marcos := array['ideal', 'gestor', 'maxima', 'clt30'];
    v_datas := array[p.fim + v_ideal, p.fim + v_gestor, p.fim + v_maxima,
                     ((p.fim + interval '1 year')::date - 30)];
    -- o marco mais adiantado já alcançado (ideal/gestor/máxima: passou do dia; clt30: chegou o dia)
    v_alto := 0;
    for v_i in 1..4 loop
      if (v_i < 4 and v_hoje > v_datas[v_i]) or (v_i = 4 and v_hoje >= v_datas[v_i]) then v_alto := v_i; end if;
    end loop;
    continue when v_alto = 0;
    continue when exists (select 1 from public.rh_ferias_avisos_enviados
                           where chave = 'periodo:' || p.id_periodo || ':' || v_marcos[v_alto]);
    v_titulo := case v_marcos[v_alto]
      when 'ideal'  then 'Férias: ' || p.nome || ' passou do prazo ideal'
      when 'gestor' then 'Férias: ' || p.nome || ' passou do prazo do gestor'
      when 'maxima' then 'Férias: ' || p.nome || ' passou da data máxima'
      else case when v_hoje > (p.fim + interval '1 year')::date
                then 'Férias: ' || p.nome || ' passou do limite da CLT (férias em dobro)'
                else 'Férias: ' || p.nome || ' chega ao limite da CLT em 30 dias (férias em dobro)' end end;
    v_msg := 'Período ' || to_char(p.inicio, 'DD/MM/YYYY') || ' a ' || to_char(p.fim, 'DD/MM/YYYY') || ': faltam programar '
          || v_saldo || ' dia(s). '
          || case v_marcos[v_alto]
               when 'clt30' then 'Limite da CLT: ' || to_char((p.fim + interval '1 year')::date, 'DD/MM/YYYY') || '.'
               else 'Data ' || case v_marcos[v_alto] when 'ideal' then 'ideal' when 'gestor' then 'do gestor' else 'máxima' end
                    || ': ' || to_char(v_datas[v_alto], 'DD/MM/YYYY') || '.' end;
    for d in select * from public.rh_ferias_destinatarios(p.id_colaborador) loop
      insert into public.gestao_notificacoes (id, destinatario, tipo, titulo, mensagem)
        values (gen_random_uuid(), d, 'ferias', left(v_titulo, 300), v_msg);
      v_n := v_n + 1;
    end loop;
    -- este marco e os anteriores ficam como avisados
    for v_i in 1..v_alto loop
      insert into public.rh_ferias_avisos_enviados (chave) values ('periodo:' || p.id_periodo || ':' || v_marcos[v_i])
        on conflict do nothing;
    end loop;
  end loop;

  -- b) Férias que começam nos próximos 7 dias.
  for pa in
    select x.id_parcela, x.inicio, x.dias, c.id_colaborador, c.nome
      from public.rh_ferias_parcelas x
      join public.rh_periodos pe on pe.id_periodo = x.id_periodo
      join public.colaboradores_chabra c on c.id_colaborador = pe.id_colaborador and c.ativo
     where x.inicio between v_hoje and v_hoje + 7
       and not exists (select 1 from public.rh_ferias_avisos_enviados e where e.chave = 'parcela:' || x.id_parcela || ':lembrete')
  loop
    v_titulo := 'Férias: ' || pa.nome || ' sai de férias em ' || to_char(pa.inicio, 'DD/MM');
    v_msg := pa.dias || ' dia(s), de ' || to_char(pa.inicio, 'DD/MM/YYYY') || ' a '
          || to_char(pa.inicio + pa.dias - 1, 'DD/MM/YYYY') || '; volta em ' || to_char(pa.inicio + pa.dias, 'DD/MM/YYYY') || '.';
    for d in select * from public.rh_ferias_destinatarios(pa.id_colaborador) loop
      insert into public.gestao_notificacoes (id, destinatario, tipo, titulo, mensagem)
        values (gen_random_uuid(), d, 'ferias', left(v_titulo, 300), v_msg);
      v_n := v_n + 1;
    end loop;
    insert into public.rh_ferias_avisos_enviados (chave) values ('parcela:' || pa.id_parcela || ':lembrete') on conflict do nothing;
  end loop;

  return v_n;
end $$;
revoke all on function public.rh_ferias_avisos_diario() from public, anon, authenticated;

-- ── 4) Todo dia de manhã ─────────────────────────────────────────────────────
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('rh-ferias-avisos', '10 9 * * *', 'select public.rh_ferias_avisos_diario()');
  else
    raise notice 'v413: pg_cron não instalado — agende "select public.rh_ferias_avisos_diario()" uma vez por dia.';
  end if;
end $$;

commit;
