-- Rollback da v433 — tira 'relacao_maquinas' dos módulos de texto padrão (apaga antes os capítulos desse módulo).
begin;
delete from public.textos_padrao where modulo = 'relacao_maquinas';
alter table public.textos_padrao drop constraint if exists textos_padrao_modulo_check;
alter table public.textos_padrao add constraint textos_padrao_modulo_check check (modulo = any (array[
  'sst', 'conformidade', 'nao_conformidade', 'analise_quimicos', 'apreciacao_maquinas', 'aep', 'aet', 'psicossocial',
  'plano_acao', 'qps'
]::text[]));
notify pgrst, 'reload schema';
commit;
