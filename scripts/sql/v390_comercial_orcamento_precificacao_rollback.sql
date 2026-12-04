-- Rollback da v390 (precificação, Fase 2). Volte o código para a 0.3.369 antes.
-- Tira os gatilhos do orçamento, o retrato com custo e margem, as funções da conta e a ligação do catálogo com os serviços do
-- plano. Os orçamentos ficam como estão (o dados.precificacao/direcionadores gravado é ignorado pelo código da 0.3.369 e pelo PDF).
begin;

drop trigger if exists trg_comercial_orcamentos_c_retrato on public.comercial_orcamentos;
drop trigger if exists trg_comercial_orcamentos_b_precificar on public.comercial_orcamentos;
drop trigger if exists trg_comercial_orcamentos_a_trava on public.comercial_orcamentos;
drop function if exists public.comercial_orcamentos_retrato_trg();
drop function if exists public.comercial_orcamentos_precificar_trg();
drop function if exists public.comercial_orcamentos_trava_trg();
drop table if exists public.comercial_orcamento_precificacao;
drop function if exists public.comercial_precificar(text, text, jsonb);
drop function if exists public.comercial_precificacao_publica(jsonb);
drop function if exists public.comercial_precificar_interno(text, text, jsonb);
drop function if exists public.comercial_semaforo(numeric, numeric, numeric);
drop function if exists public.comercial_num(text);
drop function if exists public.comercial_servicos_do_plano(jsonb);
drop function if exists public.comercial_servicos_essencial_padrao();

-- O gatilho do catálogo volta à regra da v389 (sem o serviço do plano).
create or replace function public.comercial_catalogo_precificacao_trg()
returns trigger language plpgsql set search_path = public as $$
declare livre boolean := public.comercial_sem_usuario() or public.comercial_eh_gestor_precos();
begin
  if not livre then
    if tg_op = 'INSERT' and (new.modo <> 'manual' or new.periodicidade_meses <> 0) then
      raise exception 'Só o gestor de preços cria item calculado ou com periodicidade.';
    end if;
    if tg_op = 'UPDATE' and (new.modo is distinct from old.modo or new.periodicidade_meses is distinct from old.periodicidade_meses
                             or (old.modo = 'calculado' and new.valor is distinct from old.valor)) then
      raise exception 'Só o gestor de preços muda o modo, a periodicidade ou o valor de item calculado.';
    end if;
  end if;
  if new.modo = 'manual' and coalesce(btrim(new.motivo_valor_manual), '') = ''
     and (tg_op = 'INSERT' or new.modo is distinct from old.modo or new.valor is distinct from old.valor) then
    raise exception 'Valor manual exige o motivo.';
  end if;
  return new;
end $$;

drop index if exists public.ux_comercial_catalogo_precos_servico_padrao;
alter table public.comercial_catalogo_precos drop column if exists servico_padrao;

notify pgrst, 'reload schema';
commit;
