-- Rollback da v436: tira as colunas novas da máquina da inspeção. ATENÇÃO: o que foi digitado nelas se perde
-- (CNPJ/endereço do fabricante, capacidade, CREA, peso, N/I do ano e as marcas * / **).
begin;
alter table public.inspecao_maquinas drop constraint if exists inspecao_maquinas_origem_dados_objeto;
alter table public.inspecao_maquinas
  drop column if exists cnpj_fabricante,
  drop column if exists endereco_fabricante,
  drop column if exists capacidade,
  drop column if exists registro_crea,
  drop column if exists peso,
  drop column if exists ano_nao_identificado,
  drop column if exists origem_dados;
commit;
