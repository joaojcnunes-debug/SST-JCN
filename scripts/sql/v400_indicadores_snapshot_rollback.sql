-- Rollback da v400 (foto mensal + Evolução do Programa). Apaga as fotos já gravadas.
begin;
drop function if exists public.apresentacao_programa(text);
drop function if exists public.indicadores_snapshot_gravar(date, text, jsonb);
drop table if exists public.indicadores_snapshot;
commit;
