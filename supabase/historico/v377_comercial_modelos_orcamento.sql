-- v377 — Comercial › Orçamentos: catálogo de modelos prontos (30/11/2026, 0.3.342).
--
-- POR QUÊ: pedido do João — o campo Modelo do orçamento ter um catálogo, como o Catálogo de preços: a equipe salva um
-- orçamento já preenchido como modelo pronto (ex.: Plano Essencial até 20 funcionários com NR-01) e começa os próximos
-- a partir dele.
--
-- O QUE MUDA: tabela nova comercial_modelos_orcamento (nome único, descrição, marca, modelo, conteúdo em `dados`
-- jsonb — o mesmo de comercial_orcamentos.dados, sem a data e sem dados do cliente —, ativo e ordem). RLS: ler e
-- gravar = comercial_pode_usar() (v375). Nada que já existe muda.
-- REAPLICAR: idempotente. Rollback: scripts/sql/v377_comercial_modelos_orcamento_rollback.sql (apaga os modelos).

begin;

create table if not exists public.comercial_modelos_orcamento (
  id_modelo      text primary key default ('MOD-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  nome           text not null check (length(btrim(nome)) > 0),
  descricao      text,
  marca          text not null check (marca in ('chabra', 'holos', 'jcn')),
  modelo         text not null check (modelo in ('essencial', 'grupo', 'vida', 'cipa', 'treinamentos', 'avulso', 'exames')),
  dados          jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object'),
  ativo          boolean not null default true,
  ordem          integer not null default 0,
  criado_por     text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  atualizado_por text
);
create unique index if not exists ux_comercial_modelos_orcamento_nome on public.comercial_modelos_orcamento (lower(btrim(nome)));

alter table public.comercial_modelos_orcamento enable row level security;
grant select, insert, update, delete on public.comercial_modelos_orcamento to authenticated;

drop policy if exists modelos_orcamento_sel on public.comercial_modelos_orcamento;
create policy modelos_orcamento_sel on public.comercial_modelos_orcamento for select to authenticated using (public.comercial_pode_usar());
drop policy if exists modelos_orcamento_ins on public.comercial_modelos_orcamento;
create policy modelos_orcamento_ins on public.comercial_modelos_orcamento for insert to authenticated with check (public.comercial_pode_usar());
drop policy if exists modelos_orcamento_upd on public.comercial_modelos_orcamento;
create policy modelos_orcamento_upd on public.comercial_modelos_orcamento for update to authenticated using (public.comercial_pode_usar()) with check (public.comercial_pode_usar());
drop policy if exists modelos_orcamento_del on public.comercial_modelos_orcamento;
create policy modelos_orcamento_del on public.comercial_modelos_orcamento for delete to authenticated using (public.comercial_pode_usar());

drop trigger if exists trg_comercial_modelos_orcamento_atualizado on public.comercial_modelos_orcamento;
create trigger trg_comercial_modelos_orcamento_atualizado before update on public.comercial_modelos_orcamento
  for each row execute function public.comercial_orcamentos_atualizado_trg();

notify pgrst, 'reload schema';
commit;
