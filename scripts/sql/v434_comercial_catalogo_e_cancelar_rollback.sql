-- Rollback da v434: catálogo de preços volta a comercial_pode_usar() e quem aprova volta a poder cancelar o pedido.
begin;

drop policy if exists catalogo_precos_ins on public.comercial_catalogo_precos;
drop policy if exists catalogo_precos_upd on public.comercial_catalogo_precos;
drop policy if exists catalogo_precos_del on public.comercial_catalogo_precos;
create policy catalogo_precos_ins on public.comercial_catalogo_precos for insert to authenticated with check (public.comercial_pode_usar());
create policy catalogo_precos_upd on public.comercial_catalogo_precos for update to authenticated
  using (public.comercial_pode_usar()) with check (public.comercial_pode_usar());
create policy catalogo_precos_del on public.comercial_catalogo_precos for delete to authenticated using (public.comercial_pode_usar());

do $$
declare v_def text; v_novo text;
begin
  v_def := pg_get_functiondef('public.comercial_cancelar_aprovacao(uuid)'::regprocedure);
  v_novo := regexp_replace(v_def,
    'if a\.pedido_por <> eu then raise exception ''[^'']*'';',
    'if a.pedido_por <> eu and not public.comercial_pode(''aprovar_desconto'') then raise exception ''Só quem pediu (ou quem aprova desconto) cancela o pedido.'';', 'i');
  if v_novo = v_def then raise exception 'rollback v434: regra de cancelar não encontrada'; end if;
  execute v_novo;
end $$;

notify pgrst, 'reload schema';

commit;
