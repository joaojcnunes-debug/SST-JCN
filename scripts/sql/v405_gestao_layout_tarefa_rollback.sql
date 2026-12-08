-- ROLLBACK da v405: tira a tarefa padrão das listas e a ligação colaborador ↔ usuário.
-- As listas voltam ao padrão de sempre; os colaboradores ficam só com o nome. Voltar também o app para a 0.3.387.
DROP FUNCTION IF EXISTS public.gestao_salvar_layout_tarefa(text, jsonb);
ALTER TABLE public.gestao_quadros DROP COLUMN IF EXISTS layout_tarefa;
DROP INDEX IF EXISTS public.ux_dim_colaboradores_email_usuario;
ALTER TABLE public.dim_colaboradores DROP COLUMN IF EXISTS email_usuario;
NOTIFY pgrst, 'reload schema';
