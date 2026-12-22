-- v436 — Inspeção › Máquinas: os mesmos dados de identificação da Relação de Máquinas (0.3.430, 22/12/2026).
--
-- POR QUÊ (pedido do usuário): "as máquinas devem ter as informações que tem na relação de máquinas". A Relação (v428)
-- pede CNPJ e endereço do fabricante, capacidade, registro no CREA, peso, "Não identificado" e a origem do dado
-- (* manual do fabricante; ** etiqueta de outra máquina do mesmo fabricante). A inspeção não tinha esses campos, e o
-- "Trazer da inspeção" da Relação deixava tudo em branco.
--   * colunas de texto novas (vazias nas máquinas que já existem);
--   * ano_nao_identificado: o ano continua número; o N/I fica nesta caixa;
--   * origem_dados: {"campo": "manual" | "outra_maquina"}, com as chaves da Relação (fabricante, cnpj_fabricante, …).
-- Só acrescenta colunas: nada muda nas máquinas já cadastradas. RLS da tabela sem mudança.
-- Rollback: scripts/sql/v436_inspecao_maquinas_dados_relacao_rollback.sql

begin;

alter table public.inspecao_maquinas
  add column if not exists cnpj_fabricante text,
  add column if not exists endereco_fabricante text,
  add column if not exists capacidade text,
  add column if not exists registro_crea text,
  add column if not exists peso text,
  add column if not exists ano_nao_identificado boolean not null default false,
  add column if not exists origem_dados jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'inspecao_maquinas_origem_dados_objeto') then
    alter table public.inspecao_maquinas add constraint inspecao_maquinas_origem_dados_objeto
      check (jsonb_typeof(origem_dados) = 'object');
  end if;
end $$;

commit;
