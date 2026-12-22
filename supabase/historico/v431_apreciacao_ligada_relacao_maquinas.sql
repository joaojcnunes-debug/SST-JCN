-- v431 — Apreciação de Máquinas ligada à Relação de Máquinas e Equipamentos (0.3.424, 22/12/2026).
--
-- POR QUÊ (pedido do usuário): "link a condição da Relação de Máquinas para Apreciação de Máquinas", nos dois sentidos:
--   1) na Apreciação, "Trazer da Relação de Máquinas" cria as fichas já preenchidas com as máquinas da relação;
--   2) na Relação, cada máquina mostra a situação da apreciação (finalizada, em rascunho ou sem apreciação), com link.
--
-- A ficha guarda de qual relação e de qual máquina veio. O id da máquina (dentro do jsonb `relacao_maquinas.maquinas`)
-- se mantém nas revisões da relação, então a ligação continua valendo depois de uma Nova revisão.
-- Fichas antigas (sem ligação) são reconhecidas pela tela pelo nome + nº de série, na mesma empresa.
-- Nada muda nas regras de acesso: cada tela só lê o que a pessoa já pode ver.
-- Rollback: scripts/sql/v431_apreciacao_ligada_relacao_maquinas_rollback.sql

begin;

alter table public.apreciacao_fichas_maquina
  add column if not exists id_relacao uuid references public.relacao_maquinas(id) on delete set null,
  add column if not exists id_maquina_relacao text;

comment on column public.apreciacao_fichas_maquina.id_relacao is
  'v431: relação de máquinas de onde a ficha foi trazida (Trazer da Relação de Máquinas).';
comment on column public.apreciacao_fichas_maquina.id_maquina_relacao is
  'v431: id da máquina dentro de relacao_maquinas.maquinas (estável entre revisões).';

create index if not exists idx_apreciacao_fichas_maquina_relacao
  on public.apreciacao_fichas_maquina (id_maquina_relacao) where id_maquina_relacao is not null;

notify pgrst, 'reload schema';

commit;
