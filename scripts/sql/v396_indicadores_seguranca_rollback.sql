-- Rollback da v396: remove a função dos indicadores e as auxiliares. Volte o código para a 0.3.376 antes.
begin;
drop function if exists public.indicadores_seguranca(date, date, text, text);
drop function if exists public.ind_series(date, text[]);
drop function if exists public.ind_hoje(text[], boolean);
drop function if exists public.ind_periodo(date, date, text[], boolean);
drop function if exists public.ind_empresas_escopo(text, text);
drop function if exists public.ind_status(text, text);
commit;
