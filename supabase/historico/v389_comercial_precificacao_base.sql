-- v389 — Comercial › Orçamentos: base de custos e ficha de composição do catálogo (04/12/2026, 0.3.369).
--
-- POR QUÊ (pedido do usuário, Fase 1 da precificação, docs/precificacao/FASE1.md): o Catálogo de preços passa a CALCULAR o valor
-- padrão a partir de custos: preço = custo ÷ (1 − impostos − comissão − margem). Custo = horas de cada etapa × custo da hora de
-- quem executa + km + custos diretos. Os valores começam ESTIMADOS (selo na tela) até a gestão trocar pelos reais.
--
-- O QUE MUDA:
--   1) comercial_gestores_preco + comercial_eh_gestor_precos(): quem vê custo e margem e mexe na base de custos (decisão do
--      usuário: lista própria, começa com os perfis Admin ativos — o perfil Admin sozinho não dá esse poder).
--   2) comercial_custos_versoes (parâmetros por marca, uma vigente por marca; versão antiga congela) e comercial_custos_funcoes
--      (salário, encargos, benefícios, horas produtivas ou valor/hora PJ → custo da hora).
--   3) Catálogo: colunas modo (calculado | manual), periodicidade_meses, motivo_valor_manual. Manual exige motivo; só o gestor
--      muda modo/periodicidade e o valor de item calculado. Os itens que já existem ficam manual ("valor anterior à precificação").
--   4) comercial_catalogo_composicao (custos diretos) e comercial_catalogo_etapas (horas por etapa): SÓ o gestor lê — o catálogo é
--      lido por todo o Comercial, e custo ali deixaria a vendedora descobrir a margem.
--   5) Funções: comercial_calcular_preco (vendedora recebe só preço e piso; gestor recebe tudo), comercial_precos_referencia
--      (cliente de referência: 50 trab., 5 setores, 1 unidade, 30 km, média), comercial_nova_versao_custos,
--      comercial_atualizar_valores_calculados (grava no `valor` do item calculado o preço de referência da marca Chabra, para o
--      orçamento — que não muda nesta fase — continuar copiando o valor do catálogo).
--   6) Seed estimado: versão vigente de Chabra, Holos e JCN, 5 funções e o item "Diagnóstico psicossocial" com 9 etapas.
--
-- A conta é a mesma de lib/precificacao/calcular.ts (testes com a planilha Calculadora-Precificacao-SST.xlsx).
-- REAPLICAR: idempotente. Rollback: scripts/sql/v389_comercial_precificacao_base_rollback.sql.

begin;

-- ── 1) Gestores de preço ──────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_gestores_preco (
  email          text primary key check (email = lower(btrim(email)) and email <> ''),
  adicionado_por text,
  adicionado_em  timestamptz not null default now()
);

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
revoke all on function public.comercial_eh_gestor_precos() from public, anon;
grant execute on function public.comercial_eh_gestor_precos() to authenticated;

-- Sem usuário no JWT (migration, service role): libera os gatilhos de permissão.
create or replace function public.comercial_sem_usuario()
returns boolean language sql stable set search_path = public as $$
  select coalesce(auth.jwt() ->> 'email', '') = ''
$$;
revoke all on function public.comercial_sem_usuario() from public, anon;

-- ── 2) Versões de custos e funções ────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_custos_versoes (
  id_versao                 text primary key default ('CUS-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  marca                     text not null check (marca in ('chabra', 'holos', 'jcn')),
  vigente_desde             date not null default current_date,
  status                    text not null default 'estimado' check (status in ('estimado', 'real')),
  observacao                text,
  vigente                   boolean not null default true,
  impostos_pct              numeric(6, 4) not null default 0 check (impostos_pct between 0 and 1),
  comissao_pct              numeric(6, 4) not null default 0 check (comissao_pct between 0 and 1),
  margem_pct                numeric(6, 4) not null default 0 check (margem_pct between 0 and 1),
  desconto_max_pct          numeric(6, 4) not null default 0 check (desconto_max_pct between 0 and 1),
  overhead_pct              numeric(6, 4) not null default 0 check (overhead_pct between 0 and 5),
  custo_km                  numeric(12, 2) not null default 0 check (custo_km >= 0),
  material_por_participante numeric(12, 2) not null default 0 check (material_por_participante >= 0),
  tamanho_max_turma         integer not null default 30 check (tamanho_max_turma >= 1),
  criado_por                text,
  criado_em                 timestamptz not null default now(),
  atualizado_em             timestamptz not null default now()
);
create unique index if not exists ux_comercial_custos_versoes_vigente on public.comercial_custos_versoes (marca) where vigente;

create table if not exists public.comercial_custos_funcoes (
  id_funcao            text primary key default ('FUN-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  id_versao            text not null references public.comercial_custos_versoes (id_versao) on delete cascade,
  nome                 text not null check (length(btrim(nome)) > 0),
  salario              numeric(12, 2) not null default 0 check (salario >= 0),
  encargos_pct         numeric(6, 4) not null default 0 check (encargos_pct between 0 and 5),
  beneficios           numeric(12, 2) not null default 0 check (beneficios >= 0),
  horas_produtivas_mes numeric(8, 2) not null default 0 check (horas_produtivas_mes >= 0),
  valor_hora_pj        numeric(12, 2) not null default 0 check (valor_hora_pj >= 0),
  ordem                integer not null default 0
);
create unique index if not exists ux_comercial_custos_funcoes_nome on public.comercial_custos_funcoes (id_versao, lower(btrim(nome)));

-- Versão antiga congela: só a vigente muda; deixar de ser vigente só pela comercial_nova_versao_custos; versão não se apaga.
create or replace function public.comercial_custos_versoes_trava()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if public.comercial_sem_usuario() then return old; end if;
    raise exception 'Versão de custos não se apaga: orçamentos podem apontar para ela.';
  end if;
  if not old.vigente then
    raise exception 'Esta versão de custos não é mais a vigente e não pode mudar. Crie uma versão nova.';
  end if;
  if new.marca is distinct from old.marca then
    raise exception 'A marca da versão de custos não muda.';
  end if;
  if not new.vigente and coalesce(current_setting('comercial.nova_versao', true), '') <> 'on' and not public.comercial_sem_usuario() then
    raise exception 'Para trocar a versão vigente, use "Criar versão nova".';
  end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists trg_comercial_custos_versoes_trava on public.comercial_custos_versoes;
create trigger trg_comercial_custos_versoes_trava before update or delete on public.comercial_custos_versoes
  for each row execute function public.comercial_custos_versoes_trava();

create or replace function public.comercial_custos_funcoes_trava()
returns trigger language plpgsql set search_path = public as $$
declare v_id text := case when tg_op = 'DELETE' then old.id_versao else new.id_versao end;
begin
  if not exists (select 1 from public.comercial_custos_versoes where id_versao = v_id and vigente)
     and not public.comercial_sem_usuario() then
    raise exception 'As funções de uma versão de custos antiga não mudam. Crie uma versão nova.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists trg_comercial_custos_funcoes_trava on public.comercial_custos_funcoes;
create trigger trg_comercial_custos_funcoes_trava before insert or update or delete on public.comercial_custos_funcoes
  for each row execute function public.comercial_custos_funcoes_trava();

-- ── 3) Catálogo: modo, periodicidade, motivo ──────────────────────────────────────────────────────────────────────────────
alter table public.comercial_catalogo_precos add column if not exists modo text not null default 'manual';
alter table public.comercial_catalogo_precos add column if not exists periodicidade_meses integer not null default 0;
alter table public.comercial_catalogo_precos add column if not exists motivo_valor_manual text;
alter table public.comercial_catalogo_precos drop constraint if exists comercial_catalogo_precos_modo_check;
alter table public.comercial_catalogo_precos add constraint comercial_catalogo_precos_modo_check check (modo in ('calculado', 'manual'));
alter table public.comercial_catalogo_precos drop constraint if exists comercial_catalogo_precos_periodicidade_check;
alter table public.comercial_catalogo_precos add constraint comercial_catalogo_precos_periodicidade_check check (periodicidade_meses between 0 and 60);

-- ── 4) Composição e etapas (só o gestor) ──────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_catalogo_composicao (
  id_preco                     text primary key references public.comercial_catalogo_precos (id_preco) on delete cascade,
  custo_direto_fixo            numeric(12, 2) not null default 0 check (custo_direto_fixo >= 0),
  custo_direto_por_trabalhador numeric(12, 2) not null default 0 check (custo_direto_por_trabalhador >= 0),
  -- Fase 3 (encontro psicossocial): material por participante e itens em que a complexidade não entra.
  usa_material                 boolean not null default false,
  aplica_complexidade          boolean not null default true,
  atualizado_em                timestamptz not null default now(),
  atualizado_por               text
);

create table if not exists public.comercial_catalogo_etapas (
  id_etapa              text primary key default ('ETP-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  id_preco              text not null references public.comercial_catalogo_precos (id_preco) on delete cascade,
  nome                  text not null check (length(btrim(nome)) > 0),
  funcao                text not null check (length(btrim(funcao)) > 0),
  horas_fixas           numeric(10, 3) not null default 0 check (horas_fixas >= 0),
  horas_por_trabalhador numeric(10, 4) not null default 0 check (horas_por_trabalhador >= 0),
  horas_por_setor       numeric(10, 3) not null default 0 check (horas_por_setor >= 0),
  horas_por_unidade     numeric(10, 3) not null default 0 check (horas_por_unidade >= 0),
  -- Fase 3: horas por turma (turmas = máx(unidades, ⌈trabalhadores ÷ tamanho da turma⌉)).
  horas_por_turma       numeric(10, 3) not null default 0 check (horas_por_turma >= 0),
  ordem                 integer not null default 0
);
create index if not exists ix_comercial_catalogo_etapas_preco on public.comercial_catalogo_etapas (id_preco, ordem);

-- ── RLS ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.comercial_gestores_preco enable row level security;
alter table public.comercial_custos_versoes enable row level security;
alter table public.comercial_custos_funcoes enable row level security;
alter table public.comercial_catalogo_composicao enable row level security;
alter table public.comercial_catalogo_etapas enable row level security;
grant select, insert, update, delete on public.comercial_gestores_preco, public.comercial_custos_versoes, public.comercial_custos_funcoes,
  public.comercial_catalogo_composicao, public.comercial_catalogo_etapas to authenticated;

drop policy if exists gestores_preco_sel on public.comercial_gestores_preco;
create policy gestores_preco_sel on public.comercial_gestores_preco for select to authenticated using (public.comercial_pode_usar());
drop policy if exists gestores_preco_ins on public.comercial_gestores_preco;
create policy gestores_preco_ins on public.comercial_gestores_preco for insert to authenticated with check (public.comercial_eh_gestor_precos());
drop policy if exists gestores_preco_del on public.comercial_gestores_preco;
create policy gestores_preco_del on public.comercial_gestores_preco for delete to authenticated using (public.comercial_eh_gestor_precos());

do $$
declare t text;
begin
  foreach t in array array['comercial_custos_versoes', 'comercial_custos_funcoes', 'comercial_catalogo_composicao', 'comercial_catalogo_etapas'] loop
    execute format('drop policy if exists %I on public.%I', t || '_gestor', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos())', t || '_gestor', t);
  end loop;
end $$;

-- ── 5) Cálculo ────────────────────────────────────────────────────────────────────────────────────────────────────────────

-- O cálculo completo (interno: não é chamado pela API). Mesma conta de lib/precificacao/calcular.ts.
create or replace function public.comercial_calculo_interno(p_id_preco text, p_id_versao text, p_dir jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v public.comercial_custos_versoes;
  c public.comercial_catalogo_composicao;
  p public.comercial_catalogo_precos;
  e record;
  f public.comercial_custos_funcoes;
  trab numeric := greatest(coalesce((p_dir ->> 'trabalhadores')::numeric, 0), 0);
  setores numeric := greatest(coalesce((p_dir ->> 'setores')::numeric, 0), 0);
  unidades numeric := greatest(coalesce((p_dir ->> 'unidades')::numeric, 0), 0);
  km numeric := greatest(coalesce((p_dir ->> 'km_por_unidade')::numeric, 0), 0);
  fator numeric;
  turmas numeric;
  ch numeric;
  h numeric;
  horas numeric := 0;
  custo numeric := 0;
  divisor numeric;
  preco numeric;
  etapas jsonb := '[]'::jsonb;
begin
  select * into p from public.comercial_catalogo_precos where id_preco = p_id_preco;
  if p.id_preco is null then raise exception 'Item do catálogo não encontrado.'; end if;
  select * into v from public.comercial_custos_versoes where id_versao = p_id_versao;
  if v.id_versao is null then raise exception 'Versão de custos não encontrada.'; end if;
  select * into c from public.comercial_catalogo_composicao where id_preco = p_id_preco;

  fator := case when coalesce(c.aplica_complexidade, true) then
             case lower(coalesce(p_dir ->> 'complexidade', 'media')) when 'baixa' then 1.00 when 'alta' then 1.30 else 1.15 end
           else 1 end;
  turmas := greatest(unidades, ceil(trab / v.tamanho_max_turma));

  for e in select * from public.comercial_catalogo_etapas where id_preco = p_id_preco order by ordem, nome loop
    h := (e.horas_fixas + e.horas_por_trabalhador * trab + e.horas_por_setor * setores + e.horas_por_unidade * unidades
          + e.horas_por_turma * turmas) * fator;
    select * into f from public.comercial_custos_funcoes
     where id_versao = v.id_versao and lower(btrim(nome)) = lower(btrim(e.funcao)) limit 1;
    if f.id_funcao is null then
      raise exception 'A etapa "%" usa a função "%", que não existe na base de custos da marca.', e.nome, e.funcao;
    end if;
    if f.valor_hora_pj > 0 then
      ch := f.valor_hora_pj * (1 + v.overhead_pct);
    elsif f.horas_produtivas_mes > 0 and (f.salario > 0 or f.beneficios > 0) then
      ch := (f.salario * (1 + f.encargos_pct) + f.beneficios) * (1 + v.overhead_pct) / f.horas_produtivas_mes; -- multiplica antes de dividir (igual ao TS)
    else
      ch := 0;
    end if;
    if ch <= 0 and h > 0 then
      raise exception 'A função "%" está sem custo na base de custos: preencha o salário ou o valor/hora PJ.', f.nome;
    end if;
    horas := horas + h;
    custo := custo + h * ch;
    etapas := etapas || jsonb_build_object('nome', e.nome, 'funcao', f.nome, 'horas', round(h, 3), 'custo_hora', round(ch, 2), 'custo', round(h * ch, 2));
  end loop;

  custo := custo + unidades * km * v.custo_km
                 + coalesce(c.custo_direto_fixo, 0) + coalesce(c.custo_direto_por_trabalhador, 0) * trab
                 + case when coalesce(c.usa_material, false) then trab * v.material_por_participante else 0 end;
  divisor := 1 - v.impostos_pct - v.comissao_pct - v.margem_pct;
  if divisor <= 0.2 then
    raise exception 'Impostos + comissão + margem passam de 80%% na base de custos: o preço não fecha.';
  end if;
  preco := custo / divisor;
  return jsonb_build_object(
    'modo', 'calculado',
    'id_versao', v.id_versao,
    'estimado', v.status = 'estimado',
    'periodicidade', p.periodicidade_meses,
    'horas', round(horas, 3),
    'custo', round(custo, 2),
    'preco', round(preco, 2),
    'piso', round(preco * (1 - v.desconto_max_pct), 2),
    'impostos', round(preco * v.impostos_pct, 2),
    'comissao', round(preco * v.comissao_pct, 2),
    'margem', round(preco * v.margem_pct, 2),
    'etapas', etapas
  );
end $$;
revoke all on function public.comercial_calculo_interno(text, text, jsonb) from public, anon, authenticated;

-- O que a vendedora pode ver do resultado.
create or replace function public.comercial_resultado_publico(r jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select case when r ? 'erro' then jsonb_build_object('erro', r -> 'erro')
              else jsonb_build_object('modo', r -> 'modo', 'id_versao', r -> 'id_versao', 'estimado', r -> 'estimado',
                                      'periodicidade', r -> 'periodicidade', 'preco', r -> 'preco', 'piso', r -> 'piso') end
$$;

create or replace function public.comercial_versao_vigente(p_marca text)
returns text language sql stable security definer set search_path = public as $$
  select id_versao from public.comercial_custos_versoes where marca = p_marca and vigente limit 1
$$;
revoke all on function public.comercial_versao_vigente(text) from public, anon;
grant execute on function public.comercial_versao_vigente(text) to authenticated;

-- Um item, para quem usa o Comercial. Manual: o valor do catálogo. Calculado: a conta com a versão vigente da marca.
create or replace function public.comercial_calcular_preco(p_id_preco text, p_marca text, p_dir jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare p public.comercial_catalogo_precos; v_versao text; r jsonb;
begin
  if not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial'; end if;
  select * into p from public.comercial_catalogo_precos where id_preco = p_id_preco;
  if p.id_preco is null then raise exception 'Item do catálogo não encontrado.'; end if;
  if p.modo = 'manual' then
    return jsonb_build_object('modo', 'manual', 'id_versao', null, 'estimado', false, 'periodicidade', p.periodicidade_meses,
                              'preco', p.valor, 'piso', p.valor);
  end if;
  v_versao := public.comercial_versao_vigente(p_marca);
  if v_versao is null then raise exception 'Não há base de custos vigente para a marca %.', p_marca; end if;
  r := public.comercial_calculo_interno(p_id_preco, v_versao, coalesce(p_dir, '{}'::jsonb));
  return case when public.comercial_eh_gestor_precos() then r else public.comercial_resultado_publico(r) end;
end $$;
revoke all on function public.comercial_calcular_preco(text, text, jsonb) from public, anon;
grant execute on function public.comercial_calcular_preco(text, text, jsonb) to authenticated;

-- O cliente de referência (Fase 1): 50 trabalhadores, 5 setores, 1 unidade, 30 km, complexidade média.
create or replace function public.comercial_cliente_referencia()
returns jsonb language sql immutable set search_path = public as $$
  select '{"trabalhadores": 50, "setores": 5, "unidades": 1, "km_por_unidade": 30, "complexidade": "media"}'::jsonb
$$;

-- Todos os itens calculados para o cliente de referência, numa chamada (id_preco → resultado ou {erro}).
create or replace function public.comercial_precos_referencia(p_marca text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_versao text; gestor boolean := public.comercial_eh_gestor_precos(); i record; r jsonb; out jsonb := '{}'::jsonb;
begin
  if not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial'; end if;
  v_versao := public.comercial_versao_vigente(p_marca);
  for i in select id_preco from public.comercial_catalogo_precos where modo = 'calculado' loop
    begin
      if v_versao is null then raise exception 'Não há base de custos vigente para a marca %.', p_marca; end if;
      r := public.comercial_calculo_interno(i.id_preco, v_versao, public.comercial_cliente_referencia());
    exception when others then
      r := jsonb_build_object('erro', sqlerrm);
    end;
    out := out || jsonb_build_object(i.id_preco, case when gestor then r else public.comercial_resultado_publico(r) end);
  end loop;
  return out;
end $$;
revoke all on function public.comercial_precos_referencia(text) from public, anon;
grant execute on function public.comercial_precos_referencia(text) to authenticated;

-- Grava no `valor` de cada item calculado o preço de referência da Chabra (o orçamento, nesta fase, copia o `valor`).
create or replace function public.comercial_valores_calculados_interno()
returns integer language plpgsql security definer set search_path = public as $$
declare v_versao text := public.comercial_versao_vigente('chabra'); i record; r jsonb; n integer := 0;
begin
  if v_versao is null then return 0; end if;
  for i in select id_preco, valor from public.comercial_catalogo_precos where modo = 'calculado' loop
    begin
      r := public.comercial_calculo_interno(i.id_preco, v_versao, public.comercial_cliente_referencia());
      if (r ->> 'preco')::numeric is distinct from i.valor then
        update public.comercial_catalogo_precos set valor = (r ->> 'preco')::numeric where id_preco = i.id_preco;
        n := n + 1;
      end if;
    exception when others then
      null; -- item com erro (ex.: função sem custo) fica com o valor anterior; a tela mostra o erro.
    end;
  end loop;
  return n;
end $$;
revoke all on function public.comercial_valores_calculados_interno() from public, anon, authenticated;

create or replace function public.comercial_atualizar_valores_calculados()
returns integer language plpgsql security definer set search_path = public as $$
begin
  if not public.comercial_eh_gestor_precos() then raise exception 'Só o gestor de preços.'; end if;
  return public.comercial_valores_calculados_interno();
end $$;
revoke all on function public.comercial_atualizar_valores_calculados() from public, anon;
grant execute on function public.comercial_atualizar_valores_calculados() to authenticated;

-- Versão nova = cópia da vigente (com as funções); a antiga congela.
create or replace function public.comercial_nova_versao_custos(p_marca text, p_observacao text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v public.comercial_custos_versoes; v_novo text;
begin
  if not public.comercial_eh_gestor_precos() then raise exception 'Só o gestor de preços.'; end if;
  select * into v from public.comercial_custos_versoes where marca = p_marca and vigente for update;
  if v.id_versao is null then raise exception 'Não há versão vigente para a marca %.', p_marca; end if;
  perform set_config('comercial.nova_versao', 'on', true);
  update public.comercial_custos_versoes set vigente = false where id_versao = v.id_versao;
  perform set_config('comercial.nova_versao', '', true);
  insert into public.comercial_custos_versoes (marca, vigente_desde, status, observacao, vigente, impostos_pct, comissao_pct,
         margem_pct, desconto_max_pct, overhead_pct, custo_km, material_por_participante, tamanho_max_turma, criado_por)
  values (v.marca, current_date, v.status, coalesce(nullif(btrim(p_observacao), ''), 'Cópia da versão de ' || to_char(v.vigente_desde, 'DD/MM/YYYY')),
          true, v.impostos_pct, v.comissao_pct, v.margem_pct, v.desconto_max_pct, v.overhead_pct, v.custo_km,
          v.material_por_participante, v.tamanho_max_turma, auth.jwt() ->> 'email')
  returning id_versao into v_novo;
  insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem)
  select v_novo, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem
    from public.comercial_custos_funcoes where id_versao = v.id_versao;
  return v_novo;
end $$;
revoke all on function public.comercial_nova_versao_custos(text, text) from public, anon;
grant execute on function public.comercial_nova_versao_custos(text, text) to authenticated;

-- ── Regras do catálogo (gatilho) ──────────────────────────────────────────────────────────────────────────────────────────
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
drop trigger if exists trg_comercial_catalogo_precificacao on public.comercial_catalogo_precos;
create trigger trg_comercial_catalogo_precificacao before insert or update on public.comercial_catalogo_precos
  for each row execute function public.comercial_catalogo_precificacao_trg();

-- ── 6) Seed (estimado) ────────────────────────────────────────────────────────────────────────────────────────────────────
insert into public.comercial_gestores_preco (email, adicionado_por)
select distinct lower(btrim(u.email)), 'v389 (perfil Admin)'
  from public.usuarios u
 where u.perfil = 'Admin' and u.ativo_sistema = true and coalesce(btrim(u.email), '') <> ''
on conflict do nothing;

update public.comercial_catalogo_precos
   set motivo_valor_manual = 'valor anterior à precificação'
 where modo = 'manual' and coalesce(btrim(motivo_valor_manual), '') = '';

do $$
declare m text; v text; i text;
begin
  foreach m in array array['chabra', 'holos', 'jcn'] loop
    if not exists (select 1 from public.comercial_custos_versoes where marca = m) then
      insert into public.comercial_custos_versoes (marca, status, observacao, impostos_pct, comissao_pct, margem_pct,
             desconto_max_pct, overhead_pct, custo_km, material_por_participante, tamanho_max_turma, criado_por)
      values (m, 'estimado', 'Valores de exemplo (v389): trocar pelos custos reais', 0.11, 0.05, 0.25, 0.10, 0.30, 1.20, 3.00, 30, 'v389')
      returning id_versao into v;
      insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem) values
        (v, 'Psicólogo(a)',          5000, 0.80, 900, 130, 0, 1),
        (v, 'Técnico(a) SST',        3500, 0.80, 900, 130, 0, 2),
        (v, 'Engenheiro(a) SST',     9000, 0.80, 900, 130, 0, 3),
        (v, 'Administrativo',        2500, 0.80, 900, 130, 0, 4),
        (v, 'Médico(a) do trabalho',    0, 0.00,   0,   0, 0, 5);
    end if;
  end loop;

  insert into public.comercial_catalogo_precos (tipo, nome, descricao, unidade, valor, modo, periodicidade_meses, atualizado_por)
  values ('servico', 'Diagnóstico psicossocial', 'DRPS + AEP + relatório e plano de ação (NR-01)', 'unidade', 0, 'calculado', 0, 'v389')
  on conflict (tipo, lower(btrim(nome))) do nothing;
  select id_preco into i from public.comercial_catalogo_precos where tipo = 'servico' and lower(btrim(nome)) = 'diagnóstico psicossocial';
  insert into public.comercial_catalogo_composicao (id_preco, atualizado_por) values (i, 'v389') on conflict do nothing;
  if not exists (select 1 from public.comercial_catalogo_etapas where id_preco = i) then
    insert into public.comercial_catalogo_etapas (id_preco, nome, funcao, horas_fixas, horas_por_trabalhador, horas_por_setor, horas_por_unidade, ordem) values
      (i, 'Planejamento e abertura',    'Engenheiro(a) SST', 3, 0,    0,    0, 1),
      (i, 'Aplicação do questionário',  'Técnico(a) SST',    0, 0.10, 0,    2, 2),
      (i, 'Observação por setor (AEP)', 'Técnico(a) SST',    0, 0,    1.5,  0, 3),
      (i, 'Tabulação e análise',        'Psicólogo(a)',      2, 0.02, 1,    0, 4),
      (i, 'Relatório e plano de ação',  'Psicólogo(a)',      6, 0,    1,    0, 5),
      (i, 'Revisão, PGR e assinatura',  'Engenheiro(a) SST', 2, 0,    0.25, 0, 6),
      (i, 'Devolutiva',                 'Psicólogo(a)',      2, 0,    0,    0, 7),
      (i, 'Deslocamento',               'Técnico(a) SST',    0, 0,    0,    1, 8),
      (i, 'Lançamentos no sistema',     'Administrativo',    2, 0.01, 0,    0, 9);
  end if;
  perform public.comercial_valores_calculados_interno();
end $$;

notify pgrst, 'reload schema';

commit;
