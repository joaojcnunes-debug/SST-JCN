-- ROLLBACK da v404: tira a correção da data de conclusão e os pedidos de correção.
-- As datas já corrigidas FICAM como estão (o antes de cada uma está em documento_conclusao_correcoes:
-- copie a tabela antes, se quiser guardar). Voltar também o app para a 0.3.386.
DROP FUNCTION IF EXISTS public.documento_corrigir_conclusao(text, timestamptz, text, text);
DROP FUNCTION IF EXISTS public.documento_solicitar_correcao_conclusao(text, timestamptz, text);
DROP FUNCTION IF EXISTS public.documento_responder_solicitacao(text, text, text);
DROP TABLE IF EXISTS public.documento_conclusao_solicitacoes;
DROP TABLE IF EXISTS public.documento_conclusao_correcoes;
NOTIFY pgrst, 'reload schema';
