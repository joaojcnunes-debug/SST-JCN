-- v416 (0.3.403): aviso diário de férias só marca "avisado" quando alguém recebeu.
-- Antes, sem RH nem responsável do setor cadastrado, o aviso era dado como enviado e nunca mais saía.
-- Correção vinda do Painel (dev, 0.3.1154). Rollback: scripts/sql/v416_ferias_avisos_sem_destinatario_rollback.sql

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
    -- Sem ninguém para receber, não marca como avisado: sai quando houver RH ou responsável.
    continue when not exists (select 1 from public.rh_ferias_destinatarios(p.id_colaborador));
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
    continue when not exists (select 1 from public.rh_ferias_destinatarios(pa.id_colaborador));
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
