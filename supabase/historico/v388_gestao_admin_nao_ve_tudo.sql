-- v388 — Gestão: o perfil Admin do painel deixa de ver e gerenciar tudo na Gestão (04/12/2026, 0.3.364).
--
-- POR QUÊ (pedido do usuário em 04/12/2026): "os perfis admin do sistema painel estão com acesso a tudo, porém isso não
-- deveria valer para o quadro de gestão, porque às vezes eles não precisam estar dentro do espaço ou lista". Decisões do
-- usuário: (1) só o DONO e os ADMINISTRADORES DA GESTÃO (gestao_membros.papel owner/admin) veem e gerenciam tudo; o perfil
-- Admin do painel, sozinho, não dá mais nada na Gestão; (2) os outros poderes do perfil Admin (forçar status barrado,
-- automações, página Automações) continuam, mas só nas listas que ele acessa; Colaboradores segue a mesma regra.
--
-- ANTES: gestao_papel_de() devolvia 'owner' para todo usuário com perfil Admin — daí ele via e configurava todas as listas,
-- dava e tirava acesso e aparecia como "Administrador (vê tudo)". gestao_ve_todos_colaboradores() também liberava o Admin.
-- O QUE MUDA:
--   1) gestao_papel_de(): o papel vem só de gestao_membros (como para todo mundo).
--   2) gestao_ve_todos_colaboradores(): só o dono da Gestão vê todos; o supervisor continua vendo as equipes dele.
--   3) Continuidade: perfil Admin ativo que NÃO está em gestao_membros entra como 'membro' (mantém Meu Quadro, tarefas e o
--      que as equipes dele derem). Quem já está, fica como está.
--   Trava: não roda se a Gestão ficaria sem nenhum dono/administrador ativo (ninguém mais daria acesso).
--   Antes de rodar, veja quem perde o "vê tudo":
--     select u.nome, u.email, coalesce(m.papel::text, '(fora da Gestão)') papel from usuarios u
--       left join gestao_membros m on lower(m.usuario_email) = lower(u.email) and m.ativo
--      where u.perfil = 'Admin' and coalesce(m.papel::text, '') not in ('owner', 'admin');
-- REAPLICAR: idempotente. Rollback: scripts/sql/v388_gestao_admin_nao_ve_tudo_rollback.sql
begin;

do $$ begin
  if not exists (select 1 from public.gestao_membros where ativo and papel in ('owner', 'admin')) then
    raise exception 'v388: a Gestão não tem dono/administrador ativo em gestao_membros — defina um antes (senão ninguém dá acesso)';
  end if;
end $$;

-- 3) continuidade (antes de trocar a regra)
insert into public.gestao_membros (usuario_email, papel, ativo, adicionado_por)
select lower(u.email), 'membro', true, 'v388 (perfil Admin)'
  from public.usuarios u
 where u.perfil = 'Admin' and coalesce(u.ativo_sistema, true) and coalesce(u.email, '') <> ''
   and not exists (select 1 from public.gestao_membros m where lower(m.usuario_email) = lower(u.email))
on conflict do nothing;

-- 1) o papel vem só da lista de membros da Gestão
create or replace function public.gestao_papel_de(p_email text)
 returns gestao_papel
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare v_papel public.gestao_papel;
begin
  -- v388: o perfil Admin do painel não vira mais 'owner' aqui; o papel é o de gestao_membros, como para todos.
  select papel into v_papel from public.gestao_membros where lower(usuario_email)=lower(p_email) and ativo limit 1;
  return v_papel;
end $function$;

-- 2) Colaboradores: todos só para o dono da Gestão
create or replace function public.gestao_ve_todos_colaboradores(p_email text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  -- v388: sem a exceção do perfil Admin.
  select coalesce(public.gestao_papel_de(p_email)::text = 'owner', false);
$function$;

notify pgrst, 'reload schema';

commit;
