-- Teste da v400 (indicadores_snapshot + apresentacao_programa). NÃO GRAVA NADA: transação desfeita no fim.
-- Usa uma conta real (Técnico e depois Admin) só DENTRO da transação (juliannatere@gmail.com no JCN).
begin;
create temp table t_r (k text primary key, esperado text, obtido text);
grant all on t_r to authenticated, anon;
create temp table t_mes as select (date_trunc('month', (now() at time zone 'America/Sao_Paulo')) - interval '1 month')::date as fechado;
grant select on t_mes to authenticated, anon;
-- Começa do zero (só dentro desta transação): fotos já gravadas não interferem.
delete from public.indicadores_snapshot;

-- Técnico com o módulo: lê, mas NÃO grava (veria só as empresas vinculadas: foto parcial).
update public.usuarios set perfil = 'Tecnico', modulos_permitidos = '{painel,indicadores_seguranca}' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('tecnico_nao_grava', '0', (select public.indicadores_snapshot_gravar((select fechado from t_mes), '', '[{"indicador":"pulso","valor":50}]'::jsonb)::text));
reset role;

-- Admin grava.
update public.usuarios set perfil = 'Admin' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);

insert into t_r values ('grava_mes_fechado', '3', (select public.indicadores_snapshot_gravar((select fechado from t_mes), '',
  '[{"indicador":"pulso","valor":87},{"indicador":"pendencias_total","valor":12},{"indicador":"saude_vencido","valor":null},{"indicador":"inventado","valor":1}]'::jsonb)::text));
insert into t_r values ('nao_sobrescreve', '0', (select public.indicadores_snapshot_gravar((select fechado from t_mes), '', '[{"indicador":"pulso","valor":10}]'::jsonb)::text));
insert into t_r values ('valor_mantido', '87', (select valor::text from public.indicadores_snapshot where mes = (select fechado from t_mes) and unidade_id = '' and indicador = 'pulso'));
insert into t_r values ('autor_do_jwt', 'juliannatere@gmail.com', (select gravado_por from public.indicadores_snapshot where mes = (select fechado from t_mes) and indicador = 'pulso'));
insert into t_r values ('mes_antigo_recusado', '0', (select public.indicadores_snapshot_gravar(((select fechado from t_mes) - interval '1 month')::date, '', '[{"indicador":"pulso","valor":1}]'::jsonb)::text));
insert into t_r values ('mes_atual_recusado', '0', (select public.indicadores_snapshot_gravar(((select fechado from t_mes) + interval '1 month')::date, '', '[{"indicador":"pulso","valor":1}]'::jsonb)::text));
insert into t_r values ('por_unidade_separado', '1', (select public.indicadores_snapshot_gravar((select fechado from t_mes), 'U-TESTE', '[{"indicador":"pendencias_total","valor":4}]'::jsonb)::text));
insert into t_r values ('valor_invalido_ignorado', '0', (select public.indicadores_snapshot_gravar((select fechado from t_mes), 'U-TESTE', '[{"indicador":"pulso","valor":"abc"}]'::jsonb)::text));
do $$ begin
  insert into public.indicadores_snapshot (mes, indicador, valor) values ((select fechado from t_mes), 'pulso_direto', 1);
  insert into t_r values ('insert_direto_bloqueado', 'erro', 'aceitou');
exception when insufficient_privilege then insert into t_r values ('insert_direto_bloqueado', 'erro', 'erro'); end $$;

insert into t_r values ('programa_tem_meses', 'true', (select (jsonb_array_length(public.apresentacao_programa(null) -> 'meses') > 0)::text));
insert into t_r values ('programa_totais', 'true', (select (public.apresentacao_programa(null) -> 'totais' ? 'pdfs')::text));
insert into t_r values ('programa_horas_bate', 'true', (select (
  (select sum((m ->> 'horas_ativas')::numeric) from jsonb_array_elements(public.apresentacao_programa(null) -> 'meses') m) > 0)::text));
reset role;

-- Sem o módulo (Técnico): não lê a foto e o Programa vem null.
update public.usuarios set perfil = 'Tecnico', modulos_permitidos = '{painel}' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('sem_modulo_nao_le', '0', (select count(*)::text from public.indicadores_snapshot));
insert into t_r values ('sem_modulo_programa_null', 'true', (select (public.apresentacao_programa(null) is null)::text));
reset role;

-- Sem login (anon): não grava.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  perform public.indicadores_snapshot_gravar((select fechado from t_mes), '', '[{"indicador":"prazo_vencido","valor":1}]'::jsonb);
  insert into t_r values ('anon_sem_execute', 'erro', 'aceitou');
exception when insufficient_privilege then insert into t_r values ('anon_sem_execute', 'erro', 'erro'); end $$;
reset role;

select jsonb_build_object('conferidos', (select count(*) from t_r),
  'falhas', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'esperado', esperado, 'obtido', obtido) order by k), '[]'::jsonb) from t_r where esperado is distinct from obtido)) as resultado;
rollback;
