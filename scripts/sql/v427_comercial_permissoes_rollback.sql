-- Rollback da v427 (permissões do comercial): volta à chave única "gestor de preços" (comercial_gestores_preco).
-- As funções voltam a chamar comercial_eh_gestor_precos() (troca no texto atual de cada uma); as tabelas de custo voltam à
-- regra única "gestor faz tudo". A tabela comercial_permissoes é apagada (os gestores de preço continuam na lista antiga).
begin;

create or replace function public.comercial_eh_gestor_precos()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.comercial_gestores_preco g
      join public.usuarios u on lower(u.email) = g.email and u.ativo_sistema = true
     where g.email = lower(nullif(auth.jwt() ->> 'email', ''))
  )
$$;

do $$
declare f record; def text; novo text;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'comercial\_%' and p.proname not in ('comercial_pode', 'comercial_minhas_permissoes',
                  'comercial_permissoes_lista', 'comercial_salvar_permissoes', 'comercial_eh_gestor_precos') loop
    def := pg_get_functiondef(f.oid);
    novo := regexp_replace(def, 'public\.comercial_pode\(''[a-z_]+''\)', 'public.comercial_eh_gestor_precos()', 'g');
    novo := replace(novo, 'Só quem tem a permissão no Comercial', 'Só o gestor de preços');
    novo := replace(novo, 'Só quem pediu (ou quem aprova desconto)', 'Só quem pediu (ou o gestor)');
    novo := replace(novo, 'from public.comercial_permissoes gp', 'from public.comercial_gestores_preco gp');
    novo := replace(novo, 'where gp.email <> eu and gp.aprovar_desconto', 'where gp.email <> eu');
    if novo <> def then execute novo; end if;
  end loop;
end $$;

do $$
declare t text;
begin
  foreach t in array array['comercial_catalogo_composicao', 'comercial_catalogo_etapas', 'comercial_catalogo_equipamentos',
    'comercial_custos_versoes', 'comercial_custos_funcoes', 'comercial_equipamentos', 'comercial_laboratorios', 'comercial_lab_analises',
    'comercial_prestadores', 'comercial_prestador_exames', 'comercial_produtos'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_ler', t);
    execute format('drop policy if exists %I on public.%I', t || '_incluir', t);
    execute format('drop policy if exists %I on public.%I', t || '_alterar', t);
    execute format('drop policy if exists %I on public.%I', t || '_excluir', t);
    execute format('drop policy if exists %I on public.%I', t || '_gestor', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos())', t || '_gestor', t);
  end loop;
end $$;

drop policy if exists comercial_ia_base_gestor on public.comercial_ia_base;
create policy comercial_ia_base_gestor on public.comercial_ia_base for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());
drop policy if exists comercial_ia_regras_gestor on public.comercial_ia_regras_servicos;
create policy comercial_ia_regras_gestor on public.comercial_ia_regras_servicos for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());
drop policy if exists comercial_ia_uso_select on public.comercial_ia_uso;
create policy comercial_ia_uso_select on public.comercial_ia_uso for select to authenticated
  using (public.comercial_eh_gestor_precos() or lower(usuario) = lower(nullif(auth.jwt() ->> 'email', '')));
drop policy if exists orcamento_precificacao_gestor on public.comercial_orcamento_precificacao;
create policy orcamento_precificacao_gestor on public.comercial_orcamento_precificacao for select to authenticated
  using (public.comercial_eh_gestor_precos());

drop function if exists public.comercial_salvar_permissoes(text, jsonb);
drop function if exists public.comercial_permissoes_lista();
drop function if exists public.comercial_minhas_permissoes();
drop table if exists public.comercial_permissoes;
drop function if exists public.comercial_pode(text);

commit;
