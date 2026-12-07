-- Rollback da v401 (personalizar Indicadores). Apaga a configuração: tudo volta a aparecer.
begin;
drop table if exists public.indicadores_config;
drop function if exists public.indicadores_config_autor();
commit;
