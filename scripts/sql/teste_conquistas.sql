-- Teste da v399 (conquistas). NÃO GRAVA NADA: transação desfeita no fim.
-- Usa um Técnico real só DENTRO da transação (juliannatere@gmail.com no JCN).
begin;
create temp table t_r (k text primary key, esperado text, obtido text);
grant all on t_r to authenticated;

-- Técnico COM o módulo Indicadores: lê e grava; o autor vem do JWT.
update public.usuarios set modulos_permitidos = '{painel,indicadores_seguranca}' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into public.conquistas (periodo_ref, titulo, criado_por) values ('2026-11-01', 'Auditoria sem autuação', 'outro@x.com');
insert into t_r values ('autor_do_jwt', 'juliannatere@gmail.com', (select criado_por from public.conquistas where titulo = 'Auditoria sem autuação'));
insert into t_r values ('le_com_modulo', '1', (select count(*)::text from public.conquistas where titulo = 'Auditoria sem autuação'));
update public.conquistas set titulo = 'Auditoria sem autuação!', criado_por = 'x' where titulo = 'Auditoria sem autuação';
insert into t_r values ('editou_sem_trocar_autor', 'juliannatere@gmail.com', (select criado_por from public.conquistas where titulo = 'Auditoria sem autuação!'));
do $$ begin
  insert into public.conquistas (periodo_ref, titulo) values ('2026-11-15', 'dia errado');
  insert into t_r values ('periodo_dia_1', 'erro', 'aceitou');
exception when check_violation then insert into t_r values ('periodo_dia_1', 'erro', 'erro'); end $$;
do $$ begin
  insert into public.conquistas (periodo_ref, titulo, tipo) values ('2026-11-01', 'x', 'OUTRO');
  insert into t_r values ('tipo_valido', 'erro', 'aceitou');
exception when check_violation then insert into t_r values ('tipo_valido', 'erro', 'erro'); end $$;
reset role;

-- Visualizador (não edita) com o módulo: lê, mas não grava.
update public.usuarios set perfil = 'Visualizador' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('visualizador_le', '1', (select count(*)::text from public.conquistas where titulo = 'Auditoria sem autuação!'));
do $$ begin
  insert into public.conquistas (periodo_ref, titulo) values ('2026-11-01', 'não pode');
  insert into t_r values ('visualizador_nao_grava', 'erro 42501', 'aceitou');
exception when insufficient_privilege then insert into t_r values ('visualizador_nao_grava', 'erro 42501', 'erro 42501'); end $$;
delete from public.conquistas where titulo = 'Auditoria sem autuação!';
reset role;
insert into t_r values ('visualizador_nao_apaga', '1', (select count(*)::text from public.conquistas where titulo = 'Auditoria sem autuação!'));

-- Sem o módulo Indicadores: não vê nada.
update public.usuarios set perfil = 'Tecnico', modulos_permitidos = '{painel}' where email = 'juliannatere@gmail.com';
set local role authenticated;
select set_config('request.jwt.claims', '{"email":"juliannatere@gmail.com","role":"authenticated"}', true);
insert into t_r values ('sem_modulo_nao_ve', '0', (select count(*)::text from public.conquistas));
reset role;

select jsonb_build_object('conferidos', (select count(*) from t_r),
  'falhas', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'esperado', esperado, 'obtido', obtido) order by k), '[]'::jsonb) from t_r where esperado is distinct from obtido)) as resultado;
rollback;
