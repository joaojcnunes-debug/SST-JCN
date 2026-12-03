-- Rollback da v386 (meio/situação/tempo por fator, padrão Não aplicável / Controlado / Permanente).
-- Volte o código para a versão anterior (0.3.360) antes: o código antigo lê a lista comum e o texto de padrão do fator.
-- Devolve: o texto de padrão de cada fator, a marca de padrão das opções por fator que já existiam, os setores das AEPs
-- (pelos backups) e tira as opções que a v386 criou (as cópias por fator e, se a v386 criou, as da lista comum).
-- ATENÇÃO: o que foi editado nas AEPs DEPOIS da v386 se perde nos setores restaurados. Para restaurar só onde ninguém
-- mexeu depois, troque o update do passo 3 pela versão comentada. Opção criada pela v386 que alguém marcou numa AEP
-- depois some dessa AEP ao apagar (o passo 3 devolve a escolha antiga).
begin;

-- 1) texto de padrão dos fatores
update public.psi_biblioteca_fatores f
   set meio_propagacao = b.meio_propagacao, situacao_padrao = b.situacao_padrao, tempo_exposicao_padrao = b.tempo_exposicao_padrao,
       atualizado_em = now(), atualizado_por = 'rollback v386'
  from public._bkp_v386_psi_fatores b
 where b.fator = f.fator;

-- 2) opções: marca de padrão das que já existiam; apaga as criadas
update public.psi_biblioteca_itens i set padrao = b.padrao
  from public._bkp_v386_itens_padrao b where b.id_item = i.id_item;
delete from public.psi_biblioteca_itens i using public._bkp_v386_itens_criados c where c.id_item = i.id_item;

-- 3) setores das AEPs
update public.aep_relatorios r set setores = b.setores
  from public._bkp_v386_aep_setores b
 where b.id_relatorio = r.id_relatorio;
-- versão cuidadosa: só onde ninguém mexeu depois da v386
-- update public.aep_relatorios r set setores = b.setores from public._bkp_v386_aep_setores b
--  where b.id_relatorio = r.id_relatorio and (r.updated_at is null or r.updated_at <= b.em);

drop table if exists public._bkp_v386_aep_setores;
drop table if exists public._bkp_v386_itens_criados;
drop table if exists public._bkp_v386_itens_padrao;
drop table if exists public._bkp_v386_psi_fatores;

notify pgrst, 'reload schema';

commit;
