-- v404 — Documento (SGG): corrigir a data de conclusão + solicitação de correção (08/12/2026, 0.3.387)
--
-- POR QUÊ: o documento foi concluído com a data errada e não havia como ajustar. A data de conclusão
-- (elaboracao_concluida_em) e a da primeira conclusão (primeira_elaboracao_em, que conta na produção e é
-- travada pelo gatilho inspecoes_primeira_conclusao) alimentam os painéis na hora (documentos por mês,
-- produção por pessoa, horas por documento, Apresentação, Comercial, AEP entregue): corrigindo as duas,
-- tudo acompanha. Pedido do usuário: só o SUPERVISOR corrige; o ADM pode SOLICITAR a correção.
--
-- O QUE FAZ
--   documento_conclusao_correcoes   uma linha por correção (antes/depois, justificativa, quem, quando e,
--                                   se veio de um pedido, qual). Só a função grava.
--   documento_conclusao_solicitacoes pedidos de correção: data sugerida, motivo, quem pediu; status
--                                   PENDENTE → ATENDIDA (supervisor corrigiu) / RECUSADA (supervisor, com
--                                   resposta) / CANCELADA (quem pediu). Um pedido pendente por documento.
--   documento_corrigir_conclusao(id_inspecao, nova_data, justificativa, id_solicitacao)
--        só supervisor/admin (perfil Admin ou nível Aprovação/Admin, o ehSupervisor da tela) que vê a
--        empresa; documento CONCLUÍDO; justificativa 5+ letras; data não no futuro nem antes da data da
--        inspeção. Se a conclusão corrigida é a primeira (primeira_elaboracao_em = elaboracao_concluida_em),
--        a primeira também muda (é ela que conta na produção). Atende o pedido pendente, se houver.
--        O tempo trabalhado (sessões) NÃO muda; "concluído por" e responsável também não.
--   documento_solicitar_correcao_conclusao(id_inspecao, data_sugerida, motivo)
--        qualquer usuário interno (não Cliente) que vê a empresa; documento CONCLUÍDO; sem outro pendente.
--   documento_responder_solicitacao(id_solicitacao, acao, resposta)
--        acao = 'RECUSAR' (supervisor, resposta 5+ letras) ou 'CANCELAR' (quem pediu ou supervisor).
--   RLS: lê quem é interno e vê a empresa (como as correções de sessão, v312).
--
-- REAPLICAR: idempotente.
-- ROLLBACK: scripts/sql/v404_documento_corrigir_conclusao_rollback.sql

DO $$ BEGIN
  IF to_regprocedure('public.inspecoes_primeira_conclusao_trg()') IS NULL THEN
    RAISE EXCEPTION 'falta o gatilho da primeira conclusão';
  END IF;
  IF to_regprocedure('public.psico_caller_interno()') IS NULL THEN
    RAISE EXCEPTION 'falta public.psico_caller_interno()';
  END IF;
END $$;

-- ── Histórico das correções ──
CREATE TABLE IF NOT EXISTS public.documento_conclusao_correcoes (
  id_correcao    text PRIMARY KEY DEFAULT ('DCC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  id_inspecao    text NOT NULL REFERENCES public.inspecoes(id_inspecao) ON DELETE CASCADE,
  antes          jsonb NOT NULL,
  depois         jsonb NOT NULL,
  justificativa  text NOT NULL CHECK (length(btrim(justificativa)) >= 5),
  id_solicitacao text NULL,
  corrigido_por  text NOT NULL,
  corrigido_em   timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.documento_conclusao_correcoes IS
  'Documento (SGG): correções da data de conclusão pelo supervisor (antes/depois, justificativa). v404.';
CREATE INDEX IF NOT EXISTS ix_documento_conclusao_correcoes_insp ON public.documento_conclusao_correcoes (id_inspecao, corrigido_em);

-- ── Pedidos de correção ──
CREATE TABLE IF NOT EXISTS public.documento_conclusao_solicitacoes (
  id_solicitacao      text PRIMARY KEY DEFAULT ('DCS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  id_inspecao         text NOT NULL REFERENCES public.inspecoes(id_inspecao) ON DELETE CASCADE,
  data_atual          timestamptz NULL,
  data_sugerida       timestamptz NOT NULL,
  motivo              text NOT NULL CHECK (length(btrim(motivo)) >= 5),
  status              text NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'ATENDIDA', 'RECUSADA', 'CANCELADA')),
  solicitado_por      text NOT NULL,
  solicitado_por_nome text NULL,
  solicitado_em       timestamptz NOT NULL DEFAULT now(),
  resolvido_por       text NULL,
  resolvido_em        timestamptz NULL,
  resposta            text NULL
);
COMMENT ON TABLE public.documento_conclusao_solicitacoes IS
  'Documento (SGG): pedidos de correção da data de conclusão (ADM pede, supervisor atende ou recusa). v404.';
CREATE UNIQUE INDEX IF NOT EXISTS ux_documento_conclusao_solic_pendente
  ON public.documento_conclusao_solicitacoes (id_inspecao) WHERE status = 'PENDENTE';
CREATE INDEX IF NOT EXISTS ix_documento_conclusao_solic_status ON public.documento_conclusao_solicitacoes (status, solicitado_em);

-- A trilha é a própria tabela.
SELECT public.auditoria_desativar('documento_conclusao_correcoes');
SELECT public.auditoria_desativar('documento_conclusao_solicitacoes');

ALTER TABLE public.documento_conclusao_correcoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documento_conclusao_solicitacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS documento_conclusao_correcoes_select ON public.documento_conclusao_correcoes;
CREATE POLICY documento_conclusao_correcoes_select ON public.documento_conclusao_correcoes FOR SELECT TO authenticated
  USING (public.psico_caller_interno() AND EXISTS (
    SELECT 1 FROM public.inspecoes i
     WHERE i.id_inspecao = documento_conclusao_correcoes.id_inspecao AND public.caller_pode_ver_empresa(i.id_empresa)));

DROP POLICY IF EXISTS documento_conclusao_solicitacoes_select ON public.documento_conclusao_solicitacoes;
CREATE POLICY documento_conclusao_solicitacoes_select ON public.documento_conclusao_solicitacoes FOR SELECT TO authenticated
  USING (public.psico_caller_interno() AND EXISTS (
    SELECT 1 FROM public.inspecoes i
     WHERE i.id_inspecao = documento_conclusao_solicitacoes.id_inspecao AND public.caller_pode_ver_empresa(i.id_empresa)));

REVOKE ALL ON public.documento_conclusao_correcoes FROM anon;
REVOKE ALL ON public.documento_conclusao_solicitacoes FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.documento_conclusao_correcoes FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.documento_conclusao_solicitacoes FROM authenticated;
GRANT SELECT ON public.documento_conclusao_correcoes TO authenticated;
GRANT SELECT ON public.documento_conclusao_solicitacoes TO authenticated;

-- ── Corrigir (supervisor) ──
CREATE OR REPLACE FUNCTION public.documento_corrigir_conclusao(
  p_id_inspecao text, p_nova timestamptz, p_justificativa text, p_id_solicitacao text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u public.usuarios; i record; v_era_primeira boolean; v_solic text;
BEGIN
  SELECT * INTO u FROM public.usuarios
   WHERE lower(email) = lower(auth.jwt() ->> 'email') AND ativo_sistema = true LIMIT 1;
  IF u.id_usuario IS NULL OR NOT (u.perfil = 'Admin' OR u.nivel IN ('Aprovacao', 'Admin')) THEN
    RAISE EXCEPTION 'so supervisor ou administrador corrige a data de conclusao';
  END IF;
  SELECT id_empresa, data_inspecao, elaboracao_status, elaboracao_concluida_em, primeira_elaboracao_em, primeira_elaboracao_por
    INTO i FROM public.inspecoes WHERE id_inspecao = p_id_inspecao FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'inspecao nao encontrada'; END IF;
  IF NOT public.caller_pode_ver_empresa(i.id_empresa) THEN RAISE EXCEPTION 'sem acesso a esta empresa'; END IF;
  IF coalesce(i.elaboracao_status, '') <> 'CONCLUIDO' THEN RAISE EXCEPTION 'o documento nao esta concluido'; END IF;
  IF length(btrim(coalesce(p_justificativa, ''))) < 5 THEN RAISE EXCEPTION 'justificativa obrigatoria'; END IF;
  IF p_nova IS NULL THEN RAISE EXCEPTION 'informe a nova data'; END IF;
  IF p_nova > now() + interval '1 minute' THEN RAISE EXCEPTION 'a data nao pode estar no futuro'; END IF;
  IF i.data_inspecao IS NOT NULL AND (p_nova AT TIME ZONE 'America/Sao_Paulo')::date < i.data_inspecao THEN
    RAISE EXCEPTION 'a data nao pode ser antes da data da inspecao';
  END IF;

  v_era_primeira := i.primeira_elaboracao_em IS NULL
    OR (i.elaboracao_concluida_em IS NOT NULL
        AND abs(extract(epoch FROM (i.primeira_elaboracao_em - i.elaboracao_concluida_em))) < 2);

  -- Pedido atendido: o informado ou o pendente do documento.
  SELECT s.id_solicitacao INTO v_solic FROM public.documento_conclusao_solicitacoes s
   WHERE s.id_inspecao = p_id_inspecao AND s.status = 'PENDENTE'
     AND (p_id_solicitacao IS NULL OR s.id_solicitacao = p_id_solicitacao)
   LIMIT 1;

  INSERT INTO public.documento_conclusao_correcoes (id_inspecao, antes, depois, justificativa, id_solicitacao, corrigido_por)
  VALUES (p_id_inspecao,
          jsonb_build_object('concluida_em', i.elaboracao_concluida_em, 'primeira_elaboracao_em', i.primeira_elaboracao_em),
          jsonb_build_object('concluida_em', p_nova,
                             'primeira_elaboracao_em', CASE WHEN v_era_primeira THEN p_nova ELSE i.primeira_elaboracao_em END),
          btrim(p_justificativa), v_solic, lower(u.email));

  -- O gatilho da primeira conclusão só deixa mexer na primeira_elaboracao_* com esta chave (como no Desfazer).
  PERFORM set_config('jcn.desfazer_conclusao', 'on', true);
  UPDATE public.inspecoes
     SET elaboracao_concluida_em = p_nova,
         primeira_elaboracao_em = CASE WHEN v_era_primeira THEN p_nova ELSE primeira_elaboracao_em END,
         primeira_elaboracao_por = CASE WHEN v_era_primeira THEN coalesce(primeira_elaboracao_por, elaboracao_responsavel)
                                        ELSE primeira_elaboracao_por END,
         updated_at = now()
   WHERE id_inspecao = p_id_inspecao;
  PERFORM set_config('jcn.desfazer_conclusao', 'off', true);

  IF v_solic IS NOT NULL THEN
    UPDATE public.documento_conclusao_solicitacoes
       SET status = 'ATENDIDA', resolvido_por = lower(u.email), resolvido_em = now(), resposta = btrim(p_justificativa)
     WHERE id_solicitacao = v_solic;
  END IF;
END $$;

-- ── Solicitar (ADM ou qualquer interno que vê a empresa) ──
CREATE OR REPLACE FUNCTION public.documento_solicitar_correcao_conclusao(
  p_id_inspecao text, p_data_sugerida timestamptz, p_motivo text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u public.usuarios; i record; v_id text;
BEGIN
  SELECT * INTO u FROM public.usuarios
   WHERE lower(email) = lower(auth.jwt() ->> 'email') AND ativo_sistema = true LIMIT 1;
  IF u.id_usuario IS NULL OR u.perfil = 'Cliente' THEN RAISE EXCEPTION 'sem permissao para solicitar'; END IF;
  SELECT id_empresa, data_inspecao, elaboracao_status, elaboracao_concluida_em
    INTO i FROM public.inspecoes WHERE id_inspecao = p_id_inspecao;
  IF NOT FOUND THEN RAISE EXCEPTION 'inspecao nao encontrada'; END IF;
  IF NOT public.caller_pode_ver_empresa(i.id_empresa) THEN RAISE EXCEPTION 'sem acesso a esta empresa'; END IF;
  IF coalesce(i.elaboracao_status, '') <> 'CONCLUIDO' THEN RAISE EXCEPTION 'o documento nao esta concluido'; END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 5 THEN RAISE EXCEPTION 'escreva o motivo'; END IF;
  IF p_data_sugerida IS NULL THEN RAISE EXCEPTION 'informe a data correta'; END IF;
  IF p_data_sugerida > now() + interval '1 minute' THEN RAISE EXCEPTION 'a data nao pode estar no futuro'; END IF;
  IF i.data_inspecao IS NOT NULL AND (p_data_sugerida AT TIME ZONE 'America/Sao_Paulo')::date < i.data_inspecao THEN
    RAISE EXCEPTION 'a data nao pode ser antes da data da inspecao';
  END IF;
  IF EXISTS (SELECT 1 FROM public.documento_conclusao_solicitacoes WHERE id_inspecao = p_id_inspecao AND status = 'PENDENTE') THEN
    RAISE EXCEPTION 'ja existe uma solicitacao pendente para este documento';
  END IF;
  INSERT INTO public.documento_conclusao_solicitacoes (id_inspecao, data_atual, data_sugerida, motivo, solicitado_por, solicitado_por_nome)
  VALUES (p_id_inspecao, i.elaboracao_concluida_em, p_data_sugerida, btrim(p_motivo), lower(u.email), u.nome)
  RETURNING id_solicitacao INTO v_id;
  RETURN v_id;
END $$;

-- ── Recusar (supervisor) ou cancelar (quem pediu) ──
CREATE OR REPLACE FUNCTION public.documento_responder_solicitacao(
  p_id_solicitacao text, p_acao text, p_resposta text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u public.usuarios; s public.documento_conclusao_solicitacoes; v_emp text; v_sup boolean;
BEGIN
  SELECT * INTO u FROM public.usuarios
   WHERE lower(email) = lower(auth.jwt() ->> 'email') AND ativo_sistema = true LIMIT 1;
  IF u.id_usuario IS NULL OR u.perfil = 'Cliente' THEN RAISE EXCEPTION 'sem permissao'; END IF;
  v_sup := u.perfil = 'Admin' OR u.nivel IN ('Aprovacao', 'Admin');
  SELECT * INTO s FROM public.documento_conclusao_solicitacoes WHERE id_solicitacao = p_id_solicitacao FOR UPDATE;
  IF s.id_solicitacao IS NULL THEN RAISE EXCEPTION 'solicitacao nao encontrada'; END IF;
  SELECT id_empresa INTO v_emp FROM public.inspecoes WHERE id_inspecao = s.id_inspecao;
  IF NOT public.caller_pode_ver_empresa(v_emp) THEN RAISE EXCEPTION 'sem acesso a esta empresa'; END IF;
  IF s.status <> 'PENDENTE' THEN RAISE EXCEPTION 'esta solicitacao ja foi respondida'; END IF;

  IF p_acao = 'RECUSAR' THEN
    IF NOT v_sup THEN RAISE EXCEPTION 'so supervisor ou administrador recusa'; END IF;
    IF length(btrim(coalesce(p_resposta, ''))) < 5 THEN RAISE EXCEPTION 'escreva o motivo da recusa'; END IF;
    UPDATE public.documento_conclusao_solicitacoes
       SET status = 'RECUSADA', resolvido_por = lower(u.email), resolvido_em = now(), resposta = btrim(p_resposta)
     WHERE id_solicitacao = s.id_solicitacao;
  ELSIF p_acao = 'CANCELAR' THEN
    IF s.solicitado_por <> lower(u.email) AND NOT v_sup THEN RAISE EXCEPTION 'so quem pediu cancela'; END IF;
    UPDATE public.documento_conclusao_solicitacoes
       SET status = 'CANCELADA', resolvido_por = lower(u.email), resolvido_em = now(), resposta = nullif(btrim(coalesce(p_resposta, '')), '')
     WHERE id_solicitacao = s.id_solicitacao;
  ELSE
    RAISE EXCEPTION 'acao invalida';
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.documento_corrigir_conclusao(text, timestamptz, text, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.documento_solicitar_correcao_conclusao(text, timestamptz, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.documento_responder_solicitacao(text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.documento_corrigir_conclusao(text, timestamptz, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.documento_solicitar_correcao_conclusao(text, timestamptz, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.documento_responder_solicitacao(text, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
