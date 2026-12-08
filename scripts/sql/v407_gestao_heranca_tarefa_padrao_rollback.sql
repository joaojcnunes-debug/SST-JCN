-- ROLLBACK da v407: tira a tarefa padrão do Espaço/Pasta e os campos do Espaço (APAGA os campos do espaço; os valores
-- continuam nas tarefas, sem aparecer). Voltar também o app para a 0.3.389.
DROP FUNCTION IF EXISTS public.gestao_salvar_layout_padrao(text, uuid, jsonb);
DROP POLICY IF EXISTS gestao_campos_sel ON public.gestao_campos;
DROP POLICY IF EXISTS gestao_campos_wr  ON public.gestao_campos;
DELETE FROM public.gestao_campos WHERE id_espaco IS NOT NULL;
ALTER TABLE public.gestao_campos DROP CONSTRAINT IF EXISTS gestao_campos_dono_ck;
DROP INDEX IF EXISTS public.idx_gestao_campos_espaco;
ALTER TABLE public.gestao_campos DROP COLUMN IF EXISTS id_espaco;
ALTER TABLE public.gestao_campos ALTER COLUMN id_quadro SET NOT NULL;
CREATE POLICY gestao_campos_sel ON public.gestao_campos FOR SELECT TO authenticated USING (public.gestao_pode_ver(id_quadro));
CREATE POLICY gestao_campos_wr  ON public.gestao_campos FOR ALL TO authenticated
  USING (public.gestao_pode_configurar_q(id_quadro)) WITH CHECK (public.gestao_pode_configurar_q(id_quadro));
DROP FUNCTION IF EXISTS public.gestao_ve_espaco(uuid);
DROP FUNCTION IF EXISTS public.gestao_pode_configurar_espaco(uuid);
DROP FUNCTION IF EXISTS public.gestao_pode_configurar_pasta(uuid);
ALTER TABLE public.gestao_espacos DROP COLUMN IF EXISTS layout_tarefa;
ALTER TABLE public.gestao_pastas  DROP COLUMN IF EXISTS layout_tarefa;
NOTIFY pgrst, 'reload schema';
