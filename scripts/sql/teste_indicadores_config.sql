-- Teste da v401 (indicadores_config). NÃO GRAVA NADA: transação desfeita no fim.
-- Usa um Técnico real só DENTRO da transação (juliannatere@gmail.com no JCN).
begin;
create temp table t_r (k text primary key, esperado text, obtido text);
grant all on t_r to authenticated;
delete from public.indicadores_config;

-- Técnico COM o módulo: grava (uma linha só), o autor vem do JWT; atualiza.
update public.usuarios set perfil = 'Tecnico', modulos_permitidos = '{painel,indicadores_seguranca}' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into public.indicadores_config (ocultos, atualizado_por) values ('{"cartoes":["acidentes"]}', 'outro@x.com');
insert into t_r values ('autor_do_jwt', 'juliannatere@gmail.com', (select atualizado_por from public.indicadores_config));
update public.indicadores_config set ocultos = '{"cartoes":[],"secoes":["tempo"]}' where id = 'padrao';
insert into t_r values ('atualizou', 'tempo', (select ocultos #>> '{secoes,0}' from public.indicadores_config));
do $$ begin
  insert into public.indicadores_config (id, ocultos) values ('outra', '{}');
  insert into t_r values ('so_uma_linha', 'erro', 'aceitou');
exception when check_violation then insert into t_r values ('so_uma_linha', 'erro', 'erro'); end $$;
do $$ begin
  update public.indicadores_config set ocultos = '[]' where id = 'padrao';
  insert into t_r values ('ocultos_objeto', 'erro', 'aceitou');
exception when check_violation then insert into t_r values ('ocultos_objeto', 'erro', 'erro'); end $$;
do $$ begin
  delete from public.indicadores_config;
  insert into t_r values ('nao_apaga', 'erro', 'aceitou');
exception when insufficient_privilege then insert into t_r values ('nao_apaga', 'erro', 'erro'); end $$;
reset role;

-- Visualizador com o módulo: lê, mas não muda.
update public.usuarios set perfil = 'Visualizador' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('visualizador_le', '1', (select count(*)::text from public.indicadores_config));
update public.indicadores_config set ocultos = '{}' where id = 'padrao';
reset role;
insert into t_r values ('visualizador_nao_muda', 'tempo', (select ocultos #>> '{secoes,0}' from public.indicadores_config));

-- Sem o módulo Indicadores: não vê.
update public.usuarios set perfil = 'Tecnico', modulos_permitidos = '{painel}' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('sem_modulo_nao_ve', '0', (select count(*)::text from public.indicadores_config));
reset role;

select jsonb_build_object('conferidos', (select count(*) from t_r),
  'falhas', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'esperado', esperado, 'obtido', obtido) order by k), '[]'::jsonb) from t_r where esperado is distinct from obtido)) as resultado;
rollback;
