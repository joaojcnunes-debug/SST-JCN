-- Rollback da v428 — Relação de Máquinas e Equipamentos. ATENÇÃO: apaga as relações salvas (faça backup antes:
--   create table public._bkp_relacao_maquinas as select * from public.relacao_maquinas;).
-- As fotos ficam no bucket `fotos` (pasta relacao-maquinas/); apagar à parte, se quiser.
begin;
drop table if exists public.relacao_maquinas;
drop function if exists public.relacao_maquinas_antes();
drop function if exists public.relacao_maquinas_perfil();
update public.usuarios set modulos_permitidos = array_remove(modulos_permitidos, 'relacao_maquinas')
 where 'relacao_maquinas' = any(modulos_permitidos);
commit;
