-- Rollback da v431 — tira a ligação ficha da Apreciação → máquina da Relação (as fichas continuam, só perdem a origem).
begin;
drop index if exists public.idx_apreciacao_fichas_maquina_relacao;
alter table public.apreciacao_fichas_maquina drop column if exists id_maquina_relacao;
alter table public.apreciacao_fichas_maquina drop column if exists id_relacao;
notify pgrst, 'reload schema';
commit;
