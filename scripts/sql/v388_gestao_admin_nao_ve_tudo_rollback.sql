-- Rollback da v388: o perfil Admin volta a ser dono da Gestão (vê e gerencia tudo) e a ver todos em Colaboradores.
-- Volte o código para a 0.3.363 antes. Quem a v388 pôs na Gestão como membro (adicionado_por = 'v388 (perfil Admin)') fica;
-- para tirar, rode a linha comentada no fim.
begin;

create or replace function public.gestao_papel_de(p_email text)
 returns gestao_papel
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare v_perfil text; v_papel public.gestao_papel;
begin
  select perfil into v_perfil from public.usuarios where lower(email)=lower(p_email) limit 1;
  if v_perfil = 'Admin' then return 'owner'; end if;
  select papel into v_papel from public.gestao_membros where lower(usuario_email)=lower(p_email) and ativo limit 1;
  return v_papel;
end $function$;

create or replace function public.gestao_ve_todos_colaboradores(p_email text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select coalesce(public.gestao_papel_de(p_email)::text = 'owner', false)
      or exists (select 1 from public.usuarios u
                  where lower(u.email) = lower(p_email) and u.perfil = 'Admin' and coalesce(u.ativo_sistema, true));
$function$;

-- delete from public.gestao_membros where adicionado_por = 'v388 (perfil Admin)';

notify pgrst, 'reload schema';

commit;
