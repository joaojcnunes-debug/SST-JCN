-- v421 (0.3.412) — Comercial › Orçamentos: clínicas credenciadas, atendimento próprio e o preço sugerido dos exames
-- (Etapa 3a do plano de melhoria do orçamento: medicina do trabalho).
--
-- POR QUÊ: os exames do orçamento eram digitados sem custo por trás. O usuário faz os exames nos dois jeitos: clínicas
-- credenciadas e médico próprio.
--
-- O QUE MUDA:
--   1) comercial_prestadores: quem faz os exames — clínica credenciada ou atendimento próprio (nome, cidade, UF, contato,
--      ativo). Lista lida por todo o Comercial; só o gestor de preços grava.
--   2) comercial_prestador_exames: o custo de cada exame (item do Catálogo de preços, tipo exame) em cada prestador. No
--      atendimento próprio, o custo pode vir da função paga por produção da Base de custos (`funcao`, ex.: Médico(a) do
--      trabalho a R$ 25/ASO × (1 + overhead)). Só o gestor lê e grava (é custo).
--   3) comercial_custos_versoes.margem_exames_pct: a margem dos exames (vazio = a mesma dos serviços).
--   4) comercial_exames_sugeridos(marca, prestador): por exame, o custo (do prestador escolhido; sem escolha, o mais barato
--      que tem o exame), o preço sugerido = custo ÷ (1 − impostos − comissão − margem dos exames) e o piso = preço ×
--      (1 − desconto máximo). A vendedora recebe só o preço, o piso e o nome do prestador.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v421_comercial_clinicas_exames_rollback.sql.

begin;

-- ── 1) Prestadores ───────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_prestadores (
  id_prestador   text primary key default ('PRE-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  nome           text not null check (length(btrim(nome)) > 0),
  tipo           text not null default 'credenciada' check (tipo in ('credenciada', 'propria')),
  cidade         text,
  uf             text check (uf is null or uf ~ '^[A-Z]{2}$'),
  contato        text,
  observacao     text,
  ativo          boolean not null default true,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
create unique index if not exists ux_comercial_prestadores_nome on public.comercial_prestadores (lower(btrim(nome)));
comment on table public.comercial_prestadores is 'v421: quem faz os exames — clínica credenciada ou atendimento próprio (médico próprio).';

alter table public.comercial_prestadores enable row level security;
grant select, insert, update, delete on public.comercial_prestadores to authenticated;
drop policy if exists prestadores_sel on public.comercial_prestadores;
create policy prestadores_sel on public.comercial_prestadores for select to authenticated using (public.comercial_pode_usar());
drop policy if exists prestadores_gestor on public.comercial_prestadores;
create policy prestadores_gestor on public.comercial_prestadores for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

drop trigger if exists trg_comercial_prestadores_atualizado on public.comercial_prestadores;
create trigger trg_comercial_prestadores_atualizado before update on public.comercial_prestadores
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- ── 2) Custo de cada exame em cada prestador ──────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_prestador_exames (
  id_prestador   text not null references public.comercial_prestadores (id_prestador) on delete cascade,
  id_preco       text not null references public.comercial_catalogo_precos (id_preco) on delete cascade,
  custo          numeric(12, 2) not null default 0 check (custo >= 0),
  funcao         text,
  atualizado_em  timestamptz not null default now(),
  atualizado_por text,
  primary key (id_prestador, id_preco)
);
comment on table public.comercial_prestador_exames is 'v421: o custo do exame (item do catálogo, tipo exame) no prestador. Com `funcao`, o custo é o da função paga por produção da base de custos.';

alter table public.comercial_prestador_exames enable row level security;
grant select, insert, update, delete on public.comercial_prestador_exames to authenticated;
drop policy if exists prestador_exames_gestor on public.comercial_prestador_exames;
create policy prestador_exames_gestor on public.comercial_prestador_exames for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());

drop trigger if exists trg_comercial_prestador_exames_atualizado on public.comercial_prestador_exames;
create trigger trg_comercial_prestador_exames_atualizado before update on public.comercial_prestador_exames
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- ── 3) Margem dos exames ─────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.comercial_custos_versoes add column if not exists margem_exames_pct numeric(6, 4)
  check (margem_exames_pct is null or (margem_exames_pct >= 0 and margem_exames_pct < 1));
comment on column public.comercial_custos_versoes.margem_exames_pct is 'v421: margem dos exames (revenda); vazio = a mesma margem dos serviços.';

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
         margem_pct, desconto_max_pct, overhead_pct, custo_km, material_por_participante, tamanho_max_turma,
         km_preco_litro, km_consumo, km_manutencao, velocidade_media_kmh, extra_por_visita, diaria_acima_km, valor_diaria,
         hora_tecnica_funcao, horas_visita_extra, margem_exames_pct, criado_por)
  values (v.marca, current_date, v.status, coalesce(nullif(btrim(p_observacao), ''), 'Cópia da versão de ' || to_char(v.vigente_desde, 'DD/MM/YYYY')),
          true, v.impostos_pct, v.comissao_pct, v.margem_pct, v.desconto_max_pct, v.overhead_pct, v.custo_km,
          v.material_por_participante, v.tamanho_max_turma,
          v.km_preco_litro, v.km_consumo, v.km_manutencao, v.velocidade_media_kmh, v.extra_por_visita, v.diaria_acima_km, v.valor_diaria,
          v.hora_tecnica_funcao, v.horas_visita_extra, v.margem_exames_pct, auth.jwt() ->> 'email')
  returning id_versao into v_novo;
  insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem,
         forma, valor_por_producao, unidade_producao)
  select v_novo, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem, forma, valor_por_producao, unidade_producao
    from public.comercial_custos_funcoes where id_versao = v.id_versao;
  return v_novo;
end $$;

-- ── 4) O preço sugerido dos exames ───────────────────────────────────────────────────────────────────────────────────────
-- O custo efetivo de um exame num prestador: com `funcao`, valor por produção × (1 + overhead) da função na versão (por
-- nome, sem diferença de maiúsculas); senão, o custo digitado.
create or replace function public.comercial_custo_exame(p_custo numeric, p_funcao text, v public.comercial_custos_versoes)
returns numeric language sql stable set search_path = public as $$
  select case
    when nullif(btrim(coalesce(p_funcao, '')), '') is null then coalesce(p_custo, 0)
    else coalesce((select f.valor_por_producao * (1 + v.overhead_pct) from public.comercial_custos_funcoes f
                    where f.id_versao = v.id_versao and lower(btrim(f.nome)) = lower(btrim(p_funcao)) limit 1), 0)
  end
$$;

create or replace function public.comercial_exames_sugeridos(p_marca text, p_id_prestador text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v public.comercial_custos_versoes;
  gestor boolean := public.comercial_eh_gestor_precos();
  divisor numeric;
  ex record;
  melhor record;
  preco numeric;
  out jsonb := '{}'::jsonb;
begin
  if not public.comercial_pode_usar() then raise exception 'Sem acesso ao Comercial.'; end if;
  select * into v from public.comercial_custos_versoes where marca = p_marca and vigente limit 1;
  if v.id_versao is null then
    return jsonb_build_object('erro', format('Não há base de custos vigente para a marca %s.', p_marca));
  end if;
  divisor := 1 - v.impostos_pct - v.comissao_pct - coalesce(v.margem_exames_pct, v.margem_pct);
  if divisor <= 0 then
    return jsonb_build_object('erro', 'Impostos + comissão + margem dos exames passam de 100%: confira a base de custos.');
  end if;
  for ex in select p.id_preco from public.comercial_catalogo_precos p where p.tipo = 'exame' and p.ativo loop
    select pe.id_prestador, pr.nome, pr.tipo, public.comercial_custo_exame(pe.custo, pe.funcao, v) as custo into melhor
      from public.comercial_prestador_exames pe
      join public.comercial_prestadores pr on pr.id_prestador = pe.id_prestador and pr.ativo
     where pe.id_preco = ex.id_preco
       and (p_id_prestador is null or pe.id_prestador = p_id_prestador)
       and public.comercial_custo_exame(pe.custo, pe.funcao, v) > 0
     order by public.comercial_custo_exame(pe.custo, pe.funcao, v), pr.nome
     limit 1;
    continue when not found;
    preco := round(melhor.custo / divisor, 2);
    out := out || jsonb_build_object(ex.id_preco, jsonb_build_object(
      'preco', preco,
      'piso', round(preco * (1 - v.desconto_max_pct), 2),
      'idPrestador', melhor.id_prestador,
      'prestador', melhor.nome,
      'tipoPrestador', melhor.tipo)
      || case when gestor then jsonb_build_object('custo', round(melhor.custo, 2)) else '{}'::jsonb end);
  end loop;
  return jsonb_build_object('idVersao', v.id_versao, 'estimado', v.status = 'estimado', 'exames', out);
end $$;
revoke all on function public.comercial_exames_sugeridos(text, text) from public, anon;
grant execute on function public.comercial_exames_sugeridos(text, text) to authenticated;
revoke all on function public.comercial_custo_exame(numeric, text, public.comercial_custos_versoes) from public, anon;

notify pgrst, 'reload schema';
commit;
