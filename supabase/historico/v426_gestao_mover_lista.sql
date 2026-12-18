-- v426 — Gestão: mover lista para outro espaço (ou outra pasta).
--
-- A política de UPDATE de gestao_quadros só confere permissão na própria lista,
-- então trocar id_espaco/id_pasta direto deixaria levar a lista para um espaço
-- onde a pessoa não tem acesso. A troca passa por este RPC, que exige:
--   * acesso total à lista (gestao_pode_configurar_q);
--   * acesso total ao destino: à pasta, se houver pasta, senão ao espaço;
--   * a lista não é um "Meu Quadro" (dono_email nulo).
-- Tarefas, status, campos da lista, automações e acessos diretos da lista vão
-- junto (tudo é ligado ao id_quadro). Campos do espaço antigo deixam de aparecer,
-- mas os valores ficam guardados nas tarefas.
-- A lista entra no fim do destino (ordem = maior + 1).

create or replace function public.gestao_mover_lista(p_id_quadro text, p_id_espaco uuid, p_id_pasta uuid default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_q public.gestao_quadros%rowtype;
  v_espaco_pasta uuid;
  v_ordem integer;
begin
  select * into v_q from public.gestao_quadros where id_quadro = p_id_quadro;
  if not found then
    raise exception 'Lista não encontrada' using errcode = 'P0002';
  end if;
  if v_q.dono_email is not null then
    raise exception 'O Meu Quadro não pode ser movido' using errcode = '42501';
  end if;
  if p_id_espaco is null then
    raise exception 'Escolha o espaço de destino' using errcode = '22023';
  end if;
  if not exists (select 1 from public.gestao_espacos where id = p_id_espaco) then
    raise exception 'Espaço de destino não encontrado' using errcode = 'P0002';
  end if;
  if p_id_pasta is not null then
    select id_espaco into v_espaco_pasta from public.gestao_pastas where id = p_id_pasta;
    if not found then
      raise exception 'Pasta de destino não encontrada' using errcode = 'P0002';
    end if;
    if v_espaco_pasta is distinct from p_id_espaco then
      raise exception 'A pasta escolhida não é desse espaço' using errcode = '22023';
    end if;
  end if;

  if not public.gestao_pode_configurar_q(p_id_quadro) then
    raise exception 'Você precisa de acesso total à lista para movê-la' using errcode = '42501';
  end if;
  if p_id_pasta is not null then
    if not public.gestao_pode_configurar_pasta(p_id_pasta) then
      raise exception 'Você precisa de acesso total à pasta de destino' using errcode = '42501';
    end if;
  elsif not public.gestao_pode_configurar_espaco(p_id_espaco) then
    raise exception 'Você precisa de acesso total ao espaço de destino' using errcode = '42501';
  end if;

  -- já está lá: nada a fazer
  if v_q.id_espaco is not distinct from p_id_espaco and v_q.id_pasta is not distinct from p_id_pasta then
    return;
  end if;

  select coalesce(max(ordem), -1) + 1 into v_ordem
    from public.gestao_quadros
   where id_espaco = p_id_espaco
     and id_pasta is not distinct from p_id_pasta
     and id_quadro <> p_id_quadro;

  update public.gestao_quadros
     set id_espaco = p_id_espaco,
         id_pasta = p_id_pasta,
         ordem = v_ordem,
         updated_at = now()
   where id_quadro = p_id_quadro;
end $$;

revoke all on function public.gestao_mover_lista(text, uuid, uuid) from public, anon;
grant execute on function public.gestao_mover_lista(text, uuid, uuid) to authenticated;

comment on function public.gestao_mover_lista(text, uuid, uuid) is
  'v426: move a lista para outro espaço/pasta; exige acesso total à lista e ao destino.';
