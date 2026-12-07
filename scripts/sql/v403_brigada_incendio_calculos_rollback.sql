-- Rollback da v403 — Brigada de Incêndio, Etapa 2. ATENÇÃO: apaga os cálculos salvos (faça backup antes:
--   create table public._bkp_brigada_calculos as select * from public.brigada_calculos;).
begin;
drop table if exists public.brigada_calculos;
drop function if exists public.brigada_calculos_antes();
drop function if exists public.brigada_perfil();
commit;
