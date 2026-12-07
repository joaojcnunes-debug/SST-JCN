-- v403 — Brigada de Incêndio, Etapa 2: salvar o cálculo por empresa, histórico de revisões e PDF (07/12/2026, 0.3.386).
--
-- Tabela `brigada_calculos`: um cálculo da NT 2-11 do CBMERJ para uma edificação/unidade de uma empresa.
--   entrada    = exatamente o que foi digitado (EntradaBrigada de lib/brigada/calculo.ts).
--   resultado  = "foto" do resultado no momento de salvar (números, memória, treinamento, avisos). Depois de FINALIZADO
--                a foto não muda, mesmo que a regra do app seja corrigida: o laudo entregue fica igual.
--   revisao    = 0, 1, 2… por (empresa, edificação). "Nova revisão" duplica um finalizado com revisao + 1.
--   status     = rascunho | finalizado. Finalizado não aceita mais alteração de entrada/resultado (trigger).
-- Acesso (uso interno; o portal do cliente não vê):
--   - lê: quem tem o módulo brigada_incendio e é Admin, Técnico ou Visualizador;
--   - cria/edita: quem tem o módulo e pode editar (caller_pode_editar: Admin ou Técnico);
--   - apaga: só Admin com o módulo.
-- Rollback: scripts/sql/v403_brigada_incendio_calculos_rollback.sql

begin;

create table if not exists public.brigada_calculos (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.empresas(id_empresa) on delete restrict,
  edificacao text not null check (length(btrim(edificacao)) between 1 and 200),
  revisao integer not null default 0 check (revisao >= 0),
  status text not null default 'rascunho' check (status in ('rascunho', 'finalizado')),
  entrada jsonb not null check (jsonb_typeof(entrada) = 'object'),
  resultado jsonb not null check (jsonb_typeof(resultado) = 'object'),
  -- resumo para a lista (sem abrir o jsonb)
  ocupacao text null,
  brigadistas_maior_turno integer null,
  total_formar integer null,
  bombeiros_civis integer null,
  responsavel_tecnico text null,
  observacoes text null,
  data_calculo date not null default current_date,
  finalizado_em timestamptz null,
  criado_por text null,
  criado_em timestamptz not null default now(),
  atualizado_por text null,
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, edificacao, revisao)
);

create index if not exists brigada_calculos_empresa_idx on public.brigada_calculos (empresa_id, atualizado_em desc);

comment on table public.brigada_calculos is 'Brigada de Incêndio: cálculos da NT 2-11 CBMERJ por empresa/edificação, com revisões (v403).';

-- Perfil de quem chama, pelo e-mail do JWT (mesma regra de ind_tem e caller_pode_editar; get_meu_perfil usa auth.uid()).
create or replace function public.brigada_perfil()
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

-- Autor e trava do finalizado. Quem/quando vêm do JWT (não confia no navegador).
create or replace function public.brigada_calculos_antes()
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
      -- Finalizado é o laudo entregue: só volta a rascunho (Admin) ou muda texto de observação.
      if new.status = 'rascunho' and public.brigada_perfil() is distinct from 'Admin' and auth.jwt() is not null then
        raise exception 'Só o Admin reabre um cálculo finalizado. Use Nova revisão.';
      end if;
      if new.status = 'finalizado' and (new.entrada is distinct from old.entrada or new.resultado is distinct from old.resultado
          or new.empresa_id is distinct from old.empresa_id or new.edificacao is distinct from old.edificacao
          or new.revisao is distinct from old.revisao) then
        raise exception 'Cálculo finalizado não pode ser alterado. Use Nova revisão.';
      end if;
    end if;
  end if;
  if new.status = 'finalizado' and (tg_op = 'INSERT' or old.status <> 'finalizado') then
    new.finalizado_em := now();
  elsif new.status = 'rascunho' then
    new.finalizado_em := null;
  end if;
  new.atualizado_por := coalesce(v_email, new.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists brigada_calculos_antes on public.brigada_calculos;
create trigger brigada_calculos_antes before insert or update on public.brigada_calculos
  for each row execute function public.brigada_calculos_antes();

alter table public.brigada_calculos enable row level security;

drop policy if exists brigada_calculos_ler on public.brigada_calculos;
create policy brigada_calculos_ler on public.brigada_calculos for select to authenticated
  using (public.ind_tem('brigada_incendio') and public.brigada_perfil() in ('Admin', 'Tecnico', 'Visualizador'));

drop policy if exists brigada_calculos_criar on public.brigada_calculos;
create policy brigada_calculos_criar on public.brigada_calculos for insert to authenticated
  with check (public.ind_tem('brigada_incendio') and public.caller_pode_editar());

drop policy if exists brigada_calculos_editar on public.brigada_calculos;
create policy brigada_calculos_editar on public.brigada_calculos for update to authenticated
  using (public.ind_tem('brigada_incendio') and public.caller_pode_editar())
  with check (public.ind_tem('brigada_incendio') and public.caller_pode_editar());

drop policy if exists brigada_calculos_apagar on public.brigada_calculos;
create policy brigada_calculos_apagar on public.brigada_calculos for delete to authenticated
  using (public.ind_tem('brigada_incendio') and public.brigada_perfil() = 'Admin');

revoke all on public.brigada_calculos from anon;
grant select, insert, update, delete on public.brigada_calculos to authenticated;
revoke all on function public.brigada_calculos_antes() from public, anon;
revoke all on function public.brigada_perfil() from public, anon;
grant execute on function public.brigada_perfil() to authenticated;

commit;
