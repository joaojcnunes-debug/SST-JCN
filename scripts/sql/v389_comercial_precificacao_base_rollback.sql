-- Rollback da v389 (precificação, Fase 1). Volte o código para a 0.3.368 antes.
-- Apaga a base de custos, as composições e as etapas, e as colunas novas do catálogo. Os itens do catálogo continuam, com o
-- `valor` que tinham (o "Diagnóstico psicossocial" do seed fica como item comum; apague à mão se quiser — linha comentada no fim).
begin;

drop trigger if exists trg_comercial_catalogo_precificacao on public.comercial_catalogo_precos;
drop function if exists public.comercial_catalogo_precificacao_trg();
drop function if exists public.comercial_nova_versao_custos(text, text);
drop function if exists public.comercial_atualizar_valores_calculados();
drop function if exists public.comercial_valores_calculados_interno();
drop function if exists public.comercial_precos_referencia(text);
drop function if exists public.comercial_cliente_referencia();
drop function if exists public.comercial_calcular_preco(text, text, jsonb);
drop function if exists public.comercial_versao_vigente(text);
drop function if exists public.comercial_resultado_publico(jsonb);
drop function if exists public.comercial_calculo_interno(text, text, jsonb);

drop table if exists public.comercial_catalogo_etapas;
drop table if exists public.comercial_catalogo_composicao;
drop table if exists public.comercial_custos_funcoes;
drop table if exists public.comercial_custos_versoes;
drop function if exists public.comercial_custos_funcoes_trava();
drop function if exists public.comercial_custos_versoes_trava();
drop table if exists public.comercial_gestores_preco;
drop function if exists public.comercial_eh_gestor_precos();
drop function if exists public.comercial_sem_usuario();

alter table public.comercial_catalogo_precos drop constraint if exists comercial_catalogo_precos_modo_check;
alter table public.comercial_catalogo_precos drop constraint if exists comercial_catalogo_precos_periodicidade_check;
alter table public.comercial_catalogo_precos drop column if exists modo;
alter table public.comercial_catalogo_precos drop column if exists periodicidade_meses;
alter table public.comercial_catalogo_precos drop column if exists motivo_valor_manual;

-- delete from public.comercial_catalogo_precos where atualizado_por = 'v389' and nome = 'Diagnóstico psicossocial';

notify pgrst, 'reload schema';
commit;
