-- v427 — Comercial › Orçamentos: permissões por pessoa no lugar do "gestor de preços" único (21/12/2026, 0.3.420).
--
-- POR QUÊ (pedido do usuário): "os usuários que estão liberados no comercial não estão vendo todos os campos como eu vejo; temos
-- que liberar essas opções, mas com possibilidade de bloqueio de quem pode o quê". Até aqui havia uma chave só
-- (comercial_gestores_preco + comercial_eh_gestor_precos()): ou a pessoa via tudo (custo, margem, base de custos, cadastros,
-- painel, IA, aprovar desconto) ou nada disso — e a lista só mudava pelo banco.
--
-- O QUE MUDA (plano aprovado pelo usuário, 8 permissões):
--   ver_custos       ver custo e margem (orçamento, composição, base e cadastros, só leitura)
--   catalogo         mudar preços do catálogo (item calculado, composição, periodicidade, serviço do plano)
--   base_custos      editar a Base de custos
--   cadastros        editar Clínicas e exames, Equipamentos, Laboratórios e Produtos
--   painel           Painel do comercial (e o uso da IA por pessoa)
--   assistente_ia    configurar o Assistente IA (assuntos e regras) e usar sem o limite diário
--   aprovar_desconto aprovar / recusar desconto (e receber o aviso do pedido)
--   permissoes       gerenciar esta lista (tela Orçamentos › Permissões)
--   catalogo, base_custos e cadastros incluem ver_custos (quem mexe em custo enxerga o custo).
--   1) comercial_permissoes (uma linha por pessoa) + comercial_pode(chave) + comercial_minhas_permissoes()
--      + comercial_permissoes_lista() + comercial_salvar_permissoes(). Os gestores de preço atuais recebem TODAS (nada muda p/ eles).
--   2) As 15 funções que chamavam comercial_eh_gestor_precos() passam a chamar comercial_pode('<chave>') — a troca é feita no
--      TEXTO ATUAL de cada função no banco (pg_get_functiondef), então vale igual no JCN e no Painel.
--   3) O aviso do pedido de desconto vai para quem tem aprovar_desconto.
--   4) As regras de acesso (RLS) das tabelas de custo viram "ler = ver_custos; gravar = a chave da tela"; as do assistente IA,
--      do uso da IA e da precificação gravada usam a chave certa.
--   5) comercial_eh_gestor_precos() fica (compatibilidade) = comercial_pode('permissoes'). comercial_gestores_preco fica guardada.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v427_comercial_permissoes_rollback.sql.

begin;

-- ── 1) Permissões ─────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_permissoes (
  email            text primary key check (email = lower(btrim(email)) and email <> ''),
  ver_custos       boolean not null default false,
  catalogo         boolean not null default false,
  base_custos      boolean not null default false,
  cadastros        boolean not null default false,
  painel           boolean not null default false,
  assistente_ia    boolean not null default false,
  aprovar_desconto boolean not null default false,
  permissoes       boolean not null default false,
  atualizado_por   text,
  atualizado_em    timestamptz not null default now()
);

insert into public.comercial_permissoes (email, ver_custos, catalogo, base_custos, cadastros, painel, assistente_ia, aprovar_desconto, permissoes, atualizado_por)
select g.email, true, true, true, true, true, true, true, true, 'v427 (era gestor de preços)'
  from public.comercial_gestores_preco g
on conflict (email) do nothing;

create or replace function public.comercial_pode(p_chave text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case p_chave
             when 'ver_custos'       then p.ver_custos or p.catalogo or p.base_custos or p.cadastros
             when 'catalogo'         then p.catalogo
             when 'base_custos'      then p.base_custos
             when 'cadastros'        then p.cadastros
             when 'painel'           then p.painel
             when 'assistente_ia'    then p.assistente_ia
             when 'aprovar_desconto' then p.aprovar_desconto
             when 'permissoes'       then p.permissoes
             else false
           end
      from public.comercial_permissoes p
      join public.usuarios u on lower(u.email) = p.email and u.ativo_sistema = true
     where p.email = lower(nullif(auth.jwt() ->> 'email', ''))
  ), false)
$$;
revoke all on function public.comercial_pode(text) from public, anon;
grant execute on function public.comercial_pode(text) to authenticated;

create or replace function public.comercial_minhas_permissoes()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ver_custos', public.comercial_pode('ver_custos'), 'catalogo', public.comercial_pode('catalogo'),
    'base_custos', public.comercial_pode('base_custos'), 'cadastros', public.comercial_pode('cadastros'),
    'painel', public.comercial_pode('painel'), 'assistente_ia', public.comercial_pode('assistente_ia'),
    'aprovar_desconto', public.comercial_pode('aprovar_desconto'), 'permissoes', public.comercial_pode('permissoes'))
$$;
revoke all on function public.comercial_minhas_permissoes() from public, anon;
grant execute on function public.comercial_minhas_permissoes() to authenticated;

-- Quem tem acesso ao Comercial (o mesmo critério de comercial_pode_usar) e as permissões de cada um.
create or replace function public.comercial_permissoes_lista()
returns table (email text, nome text, perfil text, ver_custos boolean, catalogo boolean, base_custos boolean, cadastros boolean,
               painel boolean, assistente_ia boolean, aprovar_desconto boolean, permissoes boolean, atualizado_por text, atualizado_em timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.comercial_pode('permissoes') then raise exception 'Só quem gerencia as permissões do Comercial.' using errcode = '42501'; end if;
  return query
  select lower(u.email), u.nome, u.perfil,
         coalesce(p.ver_custos, false), coalesce(p.catalogo, false), coalesce(p.base_custos, false), coalesce(p.cadastros, false),
         coalesce(p.painel, false), coalesce(p.assistente_ia, false), coalesce(p.aprovar_desconto, false), coalesce(p.permissoes, false),
         p.atualizado_por, p.atualizado_em
    from public.usuarios u
    left join public.comercial_permissoes p on p.email = lower(u.email)
   where u.ativo_sistema = true and coalesce(u.email, '') <> ''
     and (u.perfil = 'Admin' or u.modulos_permitidos is null or 'comercial' = any(u.modulos_permitidos))
   order by u.nome;
end $$;
revoke all on function public.comercial_permissoes_lista() from public, anon;
grant execute on function public.comercial_permissoes_lista() to authenticated;

create or replace function public.comercial_salvar_permissoes(p_email text, p_perm jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  eu text := lower(nullif(auth.jwt() ->> 'email', ''));
  alvo text := lower(btrim(coalesce(p_email, '')));
  b jsonb := coalesce(p_perm, '{}'::jsonb);
begin
  if eu is null or not public.comercial_pode('permissoes') then raise exception 'Só quem gerencia as permissões do Comercial.' using errcode = '42501'; end if;
  if not exists (select 1 from public.usuarios u where lower(u.email) = alvo and u.ativo_sistema = true
                    and (u.perfil = 'Admin' or u.modulos_permitidos is null or 'comercial' = any(u.modulos_permitidos))) then
    raise exception 'Essa pessoa não tem acesso ao Comercial.';
  end if;
  insert into public.comercial_permissoes as p (email, ver_custos, catalogo, base_custos, cadastros, painel, assistente_ia, aprovar_desconto, permissoes, atualizado_por, atualizado_em)
  values (alvo, coalesce((b ->> 'ver_custos')::boolean, false), coalesce((b ->> 'catalogo')::boolean, false),
          coalesce((b ->> 'base_custos')::boolean, false), coalesce((b ->> 'cadastros')::boolean, false),
          coalesce((b ->> 'painel')::boolean, false), coalesce((b ->> 'assistente_ia')::boolean, false),
          coalesce((b ->> 'aprovar_desconto')::boolean, false), coalesce((b ->> 'permissoes')::boolean, false), eu, now())
  on conflict (email) do update set
    ver_custos = excluded.ver_custos, catalogo = excluded.catalogo, base_custos = excluded.base_custos, cadastros = excluded.cadastros,
    painel = excluded.painel, assistente_ia = excluded.assistente_ia, aprovar_desconto = excluded.aprovar_desconto,
    permissoes = excluded.permissoes, atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
  -- Sempre sobra alguém que gerencia (senão ninguém mais muda a lista pela tela).
  if not exists (select 1 from public.comercial_permissoes p join public.usuarios u on lower(u.email) = p.email and u.ativo_sistema = true
                  where p.permissoes) then
    raise exception 'Precisa sobrar pelo menos uma pessoa com "Gerenciar permissões".';
  end if;
end $$;
revoke all on function public.comercial_salvar_permissoes(text, jsonb) from public, anon;
grant execute on function public.comercial_salvar_permissoes(text, jsonb) to authenticated;

alter table public.comercial_permissoes enable row level security;
revoke insert, update, delete on public.comercial_permissoes from authenticated;
grant select on public.comercial_permissoes to authenticated;
drop policy if exists comercial_permissoes_sel on public.comercial_permissoes;
create policy comercial_permissoes_sel on public.comercial_permissoes for select to authenticated
  using (email = lower(nullif(auth.jwt() ->> 'email', '')) or public.comercial_pode('permissoes'));

-- ── 2) e 3) As funções: troca a trava no texto atual de cada uma ──────────────────────────────────────────────────────────
do $$
declare
  m record; f record; def text; novo text;
begin
  for m in
    select * from (values
      ('comercial_atualizar_valores_calculados', 'catalogo'),
      ('comercial_calcular_preco',               'ver_custos'),
      ('comercial_cancelar_aprovacao',           'aprovar_desconto'),
      ('comercial_catalogo_precificacao_trg',    'catalogo'),
      ('comercial_decidir_aprovacao',            'aprovar_desconto'),
      ('comercial_exames_sugeridos',             'ver_custos'),
      ('comercial_ia_reservar',                  'assistente_ia'),
      ('comercial_ia_saldo',                     'assistente_ia'),
      ('comercial_ia_usar_texto',                'assistente_ia'),
      ('comercial_ia_uso_painel',                'painel'),
      ('comercial_nova_versao_custos',           'base_custos'),
      ('comercial_painel',                       'painel'),
      ('comercial_precificar',                   'ver_custos'),
      ('comercial_precos_referencia',            'ver_custos'),
      ('comercial_produtos_lista',               'ver_custos')
    ) as t(nome, chave)
  loop
    for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = m.nome loop
      def := pg_get_functiondef(f.oid);
      novo := regexp_replace(def, '(public\.)?comercial_eh_gestor_precos\(\)', format('public.comercial_pode(%L)', m.chave), 'g');
      novo := replace(novo, 'Só o gestor de preços', 'Só quem tem a permissão no Comercial');
      novo := replace(novo, 'Só quem pediu (ou o gestor)', 'Só quem pediu (ou quem aprova desconto)');
      if novo <> def then execute novo; end if;
    end loop;
  end loop;

  -- O aviso do pedido de desconto: quem tem aprovar_desconto.
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'comercial_pedir_aprovacao' loop
    def := pg_get_functiondef(f.oid);
    if position('comercial_gestores_preco gp' in def) > 0 then
      novo := replace(def, 'from public.comercial_gestores_preco gp', 'from public.comercial_permissoes gp');
      novo := replace(novo, 'where gp.email <> eu', 'where gp.email <> eu and gp.aprovar_desconto');
      if position('gp.aprovar_desconto' in novo) = 0 then raise exception 'v427: não achei o filtro do aviso em comercial_pedir_aprovacao'; end if;
      execute novo;
    end if;
  end loop;
end $$;

-- ── 4) Regras de acesso das tabelas ───────────────────────────────────────────────────────────────────────────────────────
do $$
declare m record; pol record;
begin
  for m in
    select * from (values
      ('comercial_catalogo_composicao',   'catalogo'),
      ('comercial_catalogo_etapas',       'catalogo'),
      ('comercial_catalogo_equipamentos', 'catalogo'),
      ('comercial_custos_versoes',        'base_custos'),
      ('comercial_custos_funcoes',        'base_custos'),
      ('comercial_equipamentos',          'cadastros'),
      ('comercial_laboratorios',          'cadastros'),
      ('comercial_lab_analises',          'cadastros'),
      ('comercial_prestadores',           'cadastros'),
      ('comercial_prestador_exames',      'cadastros'),
      ('comercial_produtos',              'cadastros')
    ) as t(tabela, chave)
  loop
    if to_regclass('public.' || m.tabela) is null then continue; end if;
    for pol in select policyname from pg_policies where schemaname = 'public' and tablename = m.tabela
                and (coalesce(qual, '') like '%comercial_eh_gestor_precos%' or coalesce(with_check, '') like '%comercial_eh_gestor_precos%') loop
      execute format('drop policy %I on public.%I', pol.policyname, m.tabela);
    end loop;
    execute format('drop policy if exists %I on public.%I', m.tabela || '_ler', m.tabela);
    execute format('drop policy if exists %I on public.%I', m.tabela || '_incluir', m.tabela);
    execute format('drop policy if exists %I on public.%I', m.tabela || '_alterar', m.tabela);
    execute format('drop policy if exists %I on public.%I', m.tabela || '_excluir', m.tabela);
    execute format('create policy %I on public.%I for select to authenticated using (public.comercial_pode(''ver_custos''))', m.tabela || '_ler', m.tabela);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.comercial_pode(%L))', m.tabela || '_incluir', m.tabela, m.chave);
    execute format('create policy %I on public.%I for update to authenticated using (public.comercial_pode(%L)) with check (public.comercial_pode(%L))', m.tabela || '_alterar', m.tabela, m.chave, m.chave);
    execute format('create policy %I on public.%I for delete to authenticated using (public.comercial_pode(%L))', m.tabela || '_excluir', m.tabela, m.chave);
  end loop;
end $$;

-- Assistente IA (o "ler" para todo o Comercial já existe à parte), uso da IA e a precificação gravada do orçamento.
drop policy if exists comercial_ia_base_gestor on public.comercial_ia_base;
create policy comercial_ia_base_gestor on public.comercial_ia_base for all to authenticated
  using (public.comercial_pode('assistente_ia')) with check (public.comercial_pode('assistente_ia'));
drop policy if exists comercial_ia_regras_gestor on public.comercial_ia_regras_servicos;
create policy comercial_ia_regras_gestor on public.comercial_ia_regras_servicos for all to authenticated
  using (public.comercial_pode('assistente_ia')) with check (public.comercial_pode('assistente_ia'));
drop policy if exists comercial_ia_uso_select on public.comercial_ia_uso;
create policy comercial_ia_uso_select on public.comercial_ia_uso for select to authenticated
  using (public.comercial_pode('painel') or lower(usuario) = lower(nullif(auth.jwt() ->> 'email', '')));
drop policy if exists orcamento_precificacao_gestor on public.comercial_orcamento_precificacao;
create policy orcamento_precificacao_gestor on public.comercial_orcamento_precificacao for select to authenticated
  using (public.comercial_pode('ver_custos'));

-- ── 5) Compatibilidade ────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_eh_gestor_precos()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select public.comercial_pode('permissoes') $$;

-- Conferência: nada mais depende da chave antiga.
do $$
declare n int;
begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname <> 'comercial_eh_gestor_precos' and pg_get_functiondef(p.oid) like '%comercial_eh_gestor_precos%';
  if n > 0 then raise exception 'v427: % função(ões) ainda chamam comercial_eh_gestor_precos()', n; end if;
  select count(*) into n from pg_policies where schemaname = 'public'
     and (coalesce(qual, '') like '%comercial_eh_gestor_precos%' or coalesce(with_check, '') like '%comercial_eh_gestor_precos%')
     and tablename <> 'comercial_gestores_preco';
  if n > 0 then raise exception 'v427: % regra(s) de acesso ainda usam comercial_eh_gestor_precos()', n; end if;
end $$;

commit;
