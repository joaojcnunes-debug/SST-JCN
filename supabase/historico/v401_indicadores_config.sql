-- v401 — Indicadores de Segurança: personalizar o que aparece (07/12/2026, 0.3.384).
--
-- Pedido do usuário: escolher quais cartões do topo, ferramentas (cards), cartões do Resumo executivo e seções da
-- Apresentação aparecem. Uma configuração ÚNICA, que vale para todos que têm o módulo Indicadores.
--
-- Tabela `indicadores_config`, uma linha só (id = 'padrao'):
--   ocultos = {"cartoes": [...], "ferramentas": [...], "resumo": [...], "secoes": [...]} — guarda o que foi ESCONDIDO,
--   não o que aparece: cartão ou seção que surgir numa versão nova já entra visível. Sem linha = tudo visível.
-- Acesso (como as conquistas, v399):
--   - lê: quem tem o módulo Indicadores (ind_tem);
--   - grava: quem tem o módulo E pode editar (caller_pode_editar: Admin ou Técnico). Ninguém apaga.
-- A função indicadores_seguranca não muda: a tela refaz os totais só com as ferramentas marcadas.
-- Rollback: scripts/sql/v401_indicadores_config_rollback.sql

begin;

create table if not exists public.indicadores_config (
  id text primary key default 'padrao' check (id = 'padrao'),
  ocultos jsonb not null default '{}'::jsonb check (jsonb_typeof(ocultos) = 'object'),
  atualizado_por text null,
  atualizado_em timestamptz not null default now()
);

comment on table public.indicadores_config is 'Indicadores de Segurança: o que fica escondido (cartões, ferramentas, resumo, seções), igual para todos (v401).';

-- Quem mudou e quando: do JWT (não confia no que o navegador manda).
create or replace function public.indicadores_config_autor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.atualizado_por := coalesce(nullif(auth.jwt() ->> 'email', ''), new.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists indicadores_config_autor on public.indicadores_config;
create trigger indicadores_config_autor before insert or update on public.indicadores_config
  for each row execute function public.indicadores_config_autor();

alter table public.indicadores_config enable row level security;

drop policy if exists indicadores_config_ler on public.indicadores_config;
create policy indicadores_config_ler on public.indicadores_config for select to authenticated
  using (public.ind_tem('indicadores_seguranca'));

drop policy if exists indicadores_config_gravar on public.indicadores_config;
create policy indicadores_config_gravar on public.indicadores_config for insert to authenticated
  with check (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar());

drop policy if exists indicadores_config_editar on public.indicadores_config;
create policy indicadores_config_editar on public.indicadores_config for update to authenticated
  using (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar())
  with check (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar());

revoke all on public.indicadores_config from anon;
revoke delete on public.indicadores_config from authenticated;
grant select, insert, update on public.indicadores_config to authenticated;
revoke all on function public.indicadores_config_autor() from public, anon;

commit;
