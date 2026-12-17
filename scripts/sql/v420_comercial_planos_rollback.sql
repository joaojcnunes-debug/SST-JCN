-- Rollback da v420 (0.3.411): tira o cadastro de planos e volta comercial_servicos_do_plano da v390 (serviços fixos).
-- dados.essencial.plano nos orçamentos fica (ignorado).

begin;

drop table if exists public.comercial_planos_orcamento;
drop function if exists public.comercial_planos_orcamento_padrao_trg();

create or replace function public.comercial_servicos_do_plano(p_dados jsonb)
returns text[] language plpgsql immutable set search_path = public as $$
declare
  e jsonb := coalesce(p_dados -> 'essencial', '{}'::jsonb);
  rem text[];
  t text;
  x jsonb;
  out text[] := '{}';
begin
  select coalesce(array_agg(v), '{}') into rem
    from jsonb_array_elements_text(case when jsonb_typeof(e -> 'servicosRemovidos') = 'array' then e -> 'servicosRemovidos' else '[]'::jsonb end) v;
  foreach t in array public.comercial_servicos_essencial_padrao() loop
    continue when t = any(rem);
    continue when t = 'Designado CIPA – NR-5' and coalesce(e ->> 'cipa', 'quando') <> 'incluido';
    out := out || t;
  end loop;
  for x in select * from jsonb_array_elements(case when jsonb_typeof(e -> 'servicosExtras') = 'array' then e -> 'servicosExtras' else '[]'::jsonb end) loop
    if btrim(coalesce(x ->> 'titulo', '')) <> '' then out := out || btrim(x ->> 'titulo'); end if;
  end loop;
  return out;
end $$;

notify pgrst, 'reload schema';
commit;
