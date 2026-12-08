-- v407 — Gestão: tarefa padrão herdada Espaço › Pasta › Lista e campos do Espaço (08/12/2026, 0.3.390)
--
-- POR QUÊ (Etapa 2 do plano aprovado em 08/12/2026: "modular a tarefa padrão de cada quadro, espaço ou lista"):
--   Na v405 cada lista guardava a sua tarefa padrão. Agora o Espaço define o padrão, a Pasta pode ajustar e a Lista pode
--   ajustar de novo. Vale o mais próximo: Lista › Pasta › Espaço › padrão de sempre (o layout inteiro, não mistura).
--   E um campo personalizado pode ser do ESPAÇO: aparece em todas as listas dele (o valor continua na tarefa,
--   gestao_tarefas.campos, pela id do campo, como os campos da lista).
--
-- O QUE FAZ
--   gestao_espacos.layout_tarefa / gestao_pastas.layout_tarefa jsonb (null = herda)
--   gestao_campos.id_espaco uuid (campo do espaço; id_quadro passa a aceitar null; exatamente um dos dois)
--   gestao_pode_configurar_espaco(uuid) / gestao_pode_configurar_pasta(uuid): nível 'full' no espaço/pasta
--   RLS de gestao_campos: campo do espaço — vê quem vê alguma lista do espaço; grava quem configura o espaço
--   gestao_salvar_layout_padrao(tipo 'space'|'folder', id, layout): só quem configura o espaço/pasta
--
-- REAPLICAR: idempotente.
-- ROLLBACK: scripts/sql/v407_gestao_heranca_tarefa_padrao_rollback.sql (apaga os campos do espaço).

ALTER TABLE public.gestao_espacos ADD COLUMN IF NOT EXISTS layout_tarefa jsonb NULL;
ALTER TABLE public.gestao_pastas  ADD COLUMN IF NOT EXISTS layout_tarefa jsonb NULL;
COMMENT ON COLUMN public.gestao_espacos.layout_tarefa IS 'Tarefa padrão do espaço (vale para as pastas e listas que não têm a sua). null = padrão de sempre. v407.';
COMMENT ON COLUMN public.gestao_pastas.layout_tarefa  IS 'Tarefa padrão da pasta (vale para as listas dela que não têm a sua). null = herda do espaço. v407.';

ALTER TABLE public.gestao_campos ADD COLUMN IF NOT EXISTS id_espaco uuid NULL REFERENCES public.gestao_espacos(id) ON DELETE CASCADE;
ALTER TABLE public.gestao_campos ALTER COLUMN id_quadro DROP NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gestao_campos_dono_ck') THEN
    ALTER TABLE public.gestao_campos ADD CONSTRAINT gestao_campos_dono_ck CHECK (num_nonnulls(id_quadro, id_espaco) = 1);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_gestao_campos_espaco ON public.gestao_campos (id_espaco) WHERE id_espaco IS NOT NULL;
COMMENT ON COLUMN public.gestao_campos.id_espaco IS 'Campo do espaço (aparece em todas as listas dele); null = campo da lista (id_quadro). v407.';

CREATE OR REPLACE FUNCTION public.gestao_pode_configurar_espaco(p uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select coalesce(public.gestao_resolver_nivel(public.gestao_email(), 'space', p::text)::text = 'full', false);
$$;
CREATE OR REPLACE FUNCTION public.gestao_pode_configurar_pasta(p uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select coalesce(public.gestao_resolver_nivel(public.gestao_email(), 'folder', p::text)::text = 'full', false);
$$;
REVOKE ALL ON FUNCTION public.gestao_pode_configurar_espaco(uuid), public.gestao_pode_configurar_pasta(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.gestao_pode_configurar_espaco(uuid), public.gestao_pode_configurar_pasta(uuid) TO authenticated;

-- Vê o campo do espaço quem vê alguma lista do espaço (SECURITY DEFINER: a lista do espaço é lida sem a RLS dela).
CREATE OR REPLACE FUNCTION public.gestao_ve_espaco(p uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (select 1 from public.gestao_quadros q where q.id_espaco = p and public.gestao_pode_ver(q.id_quadro));
$$;
REVOKE ALL ON FUNCTION public.gestao_ve_espaco(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.gestao_ve_espaco(uuid) TO authenticated;

DROP POLICY IF EXISTS gestao_campos_sel ON public.gestao_campos;
DROP POLICY IF EXISTS gestao_campos_wr  ON public.gestao_campos;
CREATE POLICY gestao_campos_sel ON public.gestao_campos FOR SELECT TO authenticated USING (
  (id_quadro IS NOT NULL AND public.gestao_pode_ver(id_quadro))
  OR (id_espaco IS NOT NULL AND public.gestao_ve_espaco(id_espaco))
);
CREATE POLICY gestao_campos_wr ON public.gestao_campos FOR ALL TO authenticated
  USING (
    (id_quadro IS NOT NULL AND public.gestao_pode_configurar_q(id_quadro))
    OR (id_espaco IS NOT NULL AND public.gestao_pode_configurar_espaco(id_espaco))
  )
  WITH CHECK (
    (id_quadro IS NOT NULL AND public.gestao_pode_configurar_q(id_quadro))
    OR (id_espaco IS NOT NULL AND public.gestao_pode_configurar_espaco(id_espaco))
  );

CREATE OR REPLACE FUNCTION public.gestao_salvar_layout_padrao(p_tipo text, p_id uuid, p_layout jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_layout IS NOT NULL AND jsonb_typeof(p_layout) <> 'array' THEN
    RAISE EXCEPTION 'layout invalido';
  END IF;
  IF p_tipo = 'space' THEN
    IF NOT public.gestao_pode_configurar_espaco(p_id) THEN RAISE EXCEPTION 'so o gestor do espaco configura os campos da tarefa'; END IF;
    UPDATE public.gestao_espacos SET layout_tarefa = p_layout WHERE id = p_id;
  ELSIF p_tipo = 'folder' THEN
    IF NOT public.gestao_pode_configurar_pasta(p_id) THEN RAISE EXCEPTION 'so o gestor da pasta configura os campos da tarefa'; END IF;
    UPDATE public.gestao_pastas SET layout_tarefa = p_layout WHERE id = p_id;
  ELSE
    RAISE EXCEPTION 'tipo invalido';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'nao encontrado'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.gestao_salvar_layout_padrao(text, uuid, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.gestao_salvar_layout_padrao(text, uuid, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
