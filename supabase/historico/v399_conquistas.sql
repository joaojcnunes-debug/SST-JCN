-- v399 — Apresentação de Indicadores (E4a): tabela `conquistas`.
--
-- O que o sistema não mede e a gerência quer mostrar na reunião (cliente novo grande, auditoria sem autuação, elogio,
-- certificação, projeto entregue) e, na E4b, os "Próximos passos" da Conclusão (tipo PROXIMOS_PASSOS).
-- Especificação 6.2: id · periodo_ref · unidade_id (opcional) · tipo · titulo · descricao · criado_por · criado_em.
--
-- Acesso (módulo Indicadores de Segurança, v397):
--   - lê: quem tem o módulo (ind_tem);
--   - grava/edita/apaga: quem tem o módulo E pode editar (Admin ou Técnico: caller_pode_editar). O JCN não tem perfil
--     "Gerência"; o Admin libera o módulo para quem apresenta.
-- Rollback: scripts/sql/v399_conquistas_rollback.sql

begin;

create table if not exists public.conquistas (
  id uuid primary key default gen_random_uuid(),
  -- 1º dia do mês a que a conquista se refere (a Apresentação mostra as do período escolhido)
  periodo_ref date not null check (extract(day from periodo_ref) = 1),
  unidade_id text null,
  tipo text not null default 'CONQUISTA' check (tipo in ('CONQUISTA', 'PROXIMOS_PASSOS')),
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  descricao text null check (descricao is null or length(descricao) <= 2000),
  criado_por text null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz null
);

comment on table public.conquistas is 'Apresentação de Indicadores: conquistas manuais e próximos passos (v399).';

create index if not exists conquistas_periodo_idx on public.conquistas (periodo_ref, tipo);

-- Quem grava: o e-mail do JWT (não confia no que o navegador manda).
create or replace function public.conquistas_autor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(nullif(auth.jwt() ->> 'email', ''), new.criado_por);
    new.criado_em := now();
  else
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
    new.atualizado_em := now();
  end if;
  return new;
end $$;

drop trigger if exists conquistas_autor on public.conquistas;
create trigger conquistas_autor before insert or update on public.conquistas
  for each row execute function public.conquistas_autor();

alter table public.conquistas enable row level security;

drop policy if exists conquistas_ler on public.conquistas;
create policy conquistas_ler on public.conquistas for select to authenticated
  using (public.ind_tem('indicadores_seguranca'));

drop policy if exists conquistas_gravar on public.conquistas;
create policy conquistas_gravar on public.conquistas for insert to authenticated
  with check (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar());

drop policy if exists conquistas_editar on public.conquistas;
create policy conquistas_editar on public.conquistas for update to authenticated
  using (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar())
  with check (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar());

drop policy if exists conquistas_apagar on public.conquistas;
create policy conquistas_apagar on public.conquistas for delete to authenticated
  using (public.ind_tem('indicadores_seguranca') and public.caller_pode_editar());

revoke all on public.conquistas from anon;
grant select, insert, update, delete on public.conquistas to authenticated;

commit;
