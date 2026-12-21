-- v428 — Relação de Máquinas e Equipamentos: card novo em Segurança do Trabalho (21/12/2026, 0.3.421).
--
-- POR QUÊ: o técnico levanta as máquinas do cliente em campo (TAG, foto, fabricante, CNPJ, modelo, série, ano,
--   CREA, peso…) e entrega a relação em PDF, conforme NR-12 itens 12.12.7 e 12.12.7.1. NÃO tem ligação com o
--   inventário de equipamentos da JCN/Chabra (módulo "equipamentos") nem com a Apreciação de Máquinas.
--
-- Módulo novo "relacao_maquinas": liberado para os Admins ativos; os demais o Admin libera em Usuários.
-- Tabela `relacao_maquinas`: uma relação por empresa e unidade, com revisões (0, 1, 2…).
--   maquinas = lista (jsonb) das máquinas, na ordem do documento; foto = caminho no bucket `fotos`.
--   status   = rascunho | finalizado. Finalizado não muda mais (trigger); para alterar, Nova revisão.
-- Acesso (uso interno; o portal do cliente não vê):
--   - lê: quem tem o módulo e é Admin, Técnico ou Visualizador;
--   - cria/edita: quem tem o módulo e pode editar (caller_pode_editar: Admin ou Técnico);
--   - apaga: só Admin com o módulo.
-- Rollback: scripts/sql/v428_relacao_maquinas_rollback.sql

begin;

update public.usuarios
   set modulos_permitidos = array_append(modulos_permitidos, 'relacao_maquinas')
 where perfil = 'Admin' and ativo_sistema = true
   and modulos_permitidos is not null and not ('relacao_maquinas' = any(modulos_permitidos));

create table if not exists public.relacao_maquinas (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.empresas(id_empresa) on delete restrict,
  unidade text not null check (length(btrim(unidade)) between 1 and 200),
  revisao integer not null default 0 check (revisao >= 0),
  status text not null default 'rascunho' check (status in ('rascunho', 'finalizado')),
  endereco text null check (endereco is null or length(endereco) <= 500),
  data_levantamento date not null default current_date,
  responsavel_tecnico text null,
  observacoes text null,
  maquinas jsonb not null default '[]'::jsonb check (jsonb_typeof(maquinas) = 'array'),
  qtd_maquinas integer not null default 0,
  finalizado_em timestamptz null,
  criado_por text null,
  criado_em timestamptz not null default now(),
  atualizado_por text null,
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, unidade, revisao)
);

create index if not exists relacao_maquinas_empresa_idx on public.relacao_maquinas (empresa_id, atualizado_em desc);

comment on table public.relacao_maquinas is 'Relação de Máquinas e Equipamentos (NR-12 12.12.7) por empresa/unidade, com revisões (v428).';

-- Perfil de quem chama, pelo e-mail do JWT (mesma regra de ind_tem e caller_pode_editar).
create or replace function public.relacao_maquinas_perfil()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.perfil from public.usuarios u
   where lower(u.email) = lower(nullif(auth.jwt() ->> 'email', '')) and u.ativo_sistema = true
   limit 1
$$;

-- Autor, contagem e trava do finalizado. Quem/quando vêm do JWT (não confia no navegador).
create or replace function public.relacao_maquinas_antes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := nullif(auth.jwt() ->> 'email', '');
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(v_email, new.criado_por);
    new.criado_em := now();
  else
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
    if old.status = 'finalizado' then
      if new.status = 'rascunho' and public.relacao_maquinas_perfil() is distinct from 'Admin' and auth.jwt() is not null then
        raise exception 'Só o Admin reabre uma relação finalizada. Use Nova revisão.';
      end if;
      if new.status = 'finalizado' and (new.maquinas is distinct from old.maquinas or new.empresa_id is distinct from old.empresa_id
          or new.unidade is distinct from old.unidade or new.revisao is distinct from old.revisao
          or new.endereco is distinct from old.endereco or new.data_levantamento is distinct from old.data_levantamento) then
        raise exception 'Relação finalizada não pode ser alterada. Use Nova revisão.';
      end if;
    end if;
  end if;
  new.qtd_maquinas := jsonb_array_length(new.maquinas);
  if new.status = 'finalizado' and (tg_op = 'INSERT' or old.status <> 'finalizado') then
    new.finalizado_em := now();
  elsif new.status = 'rascunho' then
    new.finalizado_em := null;
  end if;
  new.atualizado_por := coalesce(v_email, new.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists relacao_maquinas_antes on public.relacao_maquinas;
create trigger relacao_maquinas_antes before insert or update on public.relacao_maquinas
  for each row execute function public.relacao_maquinas_antes();

alter table public.relacao_maquinas enable row level security;

drop policy if exists relacao_maquinas_ler on public.relacao_maquinas;
create policy relacao_maquinas_ler on public.relacao_maquinas for select to authenticated
  using (public.ind_tem('relacao_maquinas') and public.relacao_maquinas_perfil() in ('Admin', 'Tecnico', 'Visualizador'));

drop policy if exists relacao_maquinas_criar on public.relacao_maquinas;
create policy relacao_maquinas_criar on public.relacao_maquinas for insert to authenticated
  with check (public.ind_tem('relacao_maquinas') and public.caller_pode_editar());

drop policy if exists relacao_maquinas_editar on public.relacao_maquinas;
create policy relacao_maquinas_editar on public.relacao_maquinas for update to authenticated
  using (public.ind_tem('relacao_maquinas') and public.caller_pode_editar())
  with check (public.ind_tem('relacao_maquinas') and public.caller_pode_editar());

drop policy if exists relacao_maquinas_apagar on public.relacao_maquinas;
create policy relacao_maquinas_apagar on public.relacao_maquinas for delete to authenticated
  using (public.ind_tem('relacao_maquinas') and public.relacao_maquinas_perfil() = 'Admin');

revoke all on public.relacao_maquinas from anon;
grant select, insert, update, delete on public.relacao_maquinas to authenticated;
revoke all on function public.relacao_maquinas_antes() from public, anon;
revoke all on function public.relacao_maquinas_perfil() from public, anon;
grant execute on function public.relacao_maquinas_perfil() to authenticated;

commit;
