-- Rollback da v421 (0.3.412): tira as clínicas/atendimento próprio, os custos dos exames, a margem dos exames e o preço
-- sugerido dos exames; volta comercial_nova_versao_custos da v419. dados.tabelaExames.idPrestador nos orçamentos fica (ignorado).

begin;

drop function if exists public.comercial_exames_sugeridos(text, text);
drop function if exists public.comercial_custo_exame(numeric, text, public.comercial_custos_versoes);
drop table if exists public.comercial_prestador_exames;
drop table if exists public.comercial_prestadores;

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
         hora_tecnica_funcao, horas_visita_extra, criado_por)
  values (v.marca, current_date, v.status, coalesce(nullif(btrim(p_observacao), ''), 'Cópia da versão de ' || to_char(v.vigente_desde, 'DD/MM/YYYY')),
          true, v.impostos_pct, v.comissao_pct, v.margem_pct, v.desconto_max_pct, v.overhead_pct, v.custo_km,
          v.material_por_participante, v.tamanho_max_turma,
          v.km_preco_litro, v.km_consumo, v.km_manutencao, v.velocidade_media_kmh, v.extra_por_visita, v.diaria_acima_km, v.valor_diaria,
          v.hora_tecnica_funcao, v.horas_visita_extra, auth.jwt() ->> 'email')
  returning id_versao into v_novo;
  insert into public.comercial_custos_funcoes (id_versao, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem,
         forma, valor_por_producao, unidade_producao)
  select v_novo, nome, salario, encargos_pct, beneficios, horas_produtivas_mes, valor_hora_pj, ordem, forma, valor_por_producao, unidade_producao
    from public.comercial_custos_funcoes where id_versao = v.id_versao;
  return v_novo;
end $$;

alter table public.comercial_custos_versoes drop column if exists margem_exames_pct;

notify pgrst, 'reload schema';
commit;
