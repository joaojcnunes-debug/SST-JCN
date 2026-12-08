-- v405 — Gestão: tarefa padrão da lista (ordem / mostrar / obrigatório dos campos da coluna da direita)
--        + Dimensionamento: colaborador ligado ao usuário do sistema (08/12/2026, 0.3.388)
--
-- POR QUÊ (pedido do usuário, 08/12/2026):
--   1) Gestão: os campos personalizados só apareciam no fim da coluna da direita da tarefa, e a ordem dos campos
--      fixos era a mesma em toda lista. Agora cada lista guarda a sua "tarefa padrão": a ordem (ex.: "Tipo de cliente"
--      logo abaixo de Produtos), o que aparece e o que é obrigatório. null = o padrão de sempre.
--      Formato e regras: lib/gestao/layout-tarefa.ts. A Região continua sempre visível e obrigatória.
--   2) Dimensionamento: o Nome do colaborador passa a vir dos usuários do sistema (busca). email_usuario liga o
--      colaborador ao usuário; quem não é usuário (ex.: supervisor externo) continua só com o nome.
--
-- O QUE FAZ
--   gestao_quadros.layout_tarefa jsonb (null = padrão)
--   gestao_salvar_layout_tarefa(id_quadro, layout)   só o Gestor da lista (gestao_pode_configurar_q, o mesmo dos
--                                                    campos personalizados); layout precisa ser uma lista (ou null).
--   dim_colaboradores.email_usuario text + índice único (um colaborador por usuário)
--   Liga os colaboradores que já existem quando o nome é igual ao de UM usuário ativo (e o nome não se repete).
--
-- REAPLICAR: idempotente.
-- ROLLBACK: scripts/sql/v405_gestao_layout_tarefa_rollback.sql

ALTER TABLE public.gestao_quadros ADD COLUMN IF NOT EXISTS layout_tarefa jsonb NULL;
COMMENT ON COLUMN public.gestao_quadros.layout_tarefa IS
  'Tarefa padrão da lista: [{k, v?, o?}] — ordem, visível e obrigatório dos campos da tarefa (null = padrão). v405.';

CREATE OR REPLACE FUNCTION public.gestao_salvar_layout_tarefa(p_id_quadro text, p_layout jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.gestao_pode_configurar_q(p_id_quadro) THEN
    RAISE EXCEPTION 'so o gestor da lista configura os campos da tarefa';
  END IF;
  IF p_layout IS NOT NULL AND jsonb_typeof(p_layout) <> 'array' THEN
    RAISE EXCEPTION 'layout invalido';
  END IF;
  UPDATE public.gestao_quadros SET layout_tarefa = p_layout WHERE id_quadro = p_id_quadro;
  IF NOT FOUND THEN RAISE EXCEPTION 'lista nao encontrada'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.gestao_salvar_layout_tarefa(text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.gestao_salvar_layout_tarefa(text, jsonb) TO authenticated;

ALTER TABLE public.dim_colaboradores ADD COLUMN IF NOT EXISTS email_usuario text NULL;
COMMENT ON COLUMN public.dim_colaboradores.email_usuario IS
  'Usuário do sistema que é este colaborador (minúsculo). null = não é usuário (ex.: externo). v405.';
CREATE UNIQUE INDEX IF NOT EXISTS ux_dim_colaboradores_email_usuario
  ON public.dim_colaboradores (lower(email_usuario)) WHERE email_usuario IS NOT NULL;

-- Liga os que já existem: nome igual ao de um único usuário ativo, nome que não se repete no Dimensionamento e
-- usuário ainda não ligado a ninguém.
UPDATE public.dim_colaboradores d
   SET email_usuario = u.email
  FROM (SELECT lower(btrim(nome)) AS n, min(lower(email)) AS email, count(*) AS c
          FROM public.usuarios WHERE ativo_sistema = true AND email IS NOT NULL
         GROUP BY 1) u
 WHERE d.email_usuario IS NULL
   AND u.c = 1
   AND lower(btrim(d.nome)) = u.n
   AND (SELECT count(*) FROM public.dim_colaboradores y WHERE lower(btrim(y.nome)) = u.n) = 1
   AND NOT EXISTS (SELECT 1 FROM public.dim_colaboradores x WHERE lower(x.email_usuario) = u.email);

NOTIFY pgrst, 'reload schema';
