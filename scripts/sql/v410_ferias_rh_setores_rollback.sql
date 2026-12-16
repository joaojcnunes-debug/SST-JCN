-- Rollback da v410 (Férias e Escala, Etapa 1). Voltar o app para a 0.3.396.
-- ATENÇÃO: apaga os setores, os responsáveis e o setor/admissão gravados nos colaboradores.
begin;

drop policy if exists colab_rh_sel on public.colaboradores_chabra;
drop policy if exists colab_rh_ins on public.colaboradores_chabra;
drop policy if exists colab_rh_upd on public.colaboradores_chabra;

drop index if exists public.ix_colab_chabra_setor;
alter table public.colaboradores_chabra drop column if exists id_setor, drop column if exists data_admissao;

drop table if exists public.rh_setor_responsaveis;
drop table if exists public.rh_setores;

drop function if exists public.rh_responsavel_de(text);
drop function if exists public.rh_tem_modulo();
drop function if exists public.rh_eh_rh();

drop trigger if exists trg_usuarios_trava_pode_rh on public.usuarios;
drop function if exists public.usuarios_trava_pode_rh();
alter table public.usuarios drop column if exists pode_rh;

update public.usuarios set modulos_permitidos = array_remove(modulos_permitidos, 'ferias_rh')
 where 'ferias_rh' = any(coalesce(modulos_permitidos, '{}'));

notify pgrst, 'reload schema';
commit;
