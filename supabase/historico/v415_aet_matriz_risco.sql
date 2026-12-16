-- v415 — AET, Etapa 2 (0.3.402): matriz Probabilidade × Severidade no laudo AET.
--
-- 1) Capítulo FIXO "Matriz de Risco" (slug `aet_matriz_risco`) logo depois da Metodologia (ordem 400).
--    O corpo é montado pelo sistema a partir da matriz ativa (public.matrizes_risco); o `conteudo` é só a
--    introdução, editável em Texto Padrão. Idempotente pelo slug.
-- 2) Zona vermelha dos 13 fatores (QPS) passa a "Muito Alto" (antes "Crítico"), a mesma escala da matriz.
--    Só muda quem ainda está com o valor padrão antigo.
--
-- Os riscos da AET guardam Probabilidade e Severidade dentro do jsonb `aet_relatorios.setores` — sem DDL.

insert into public.textos_padrao
  (id_capitulo, modulo, ordem, titulo, conteudo, ativo, orientacao, quebra_pagina,
   posicao_pdf, tipo, slug_fixo, created_at)
select
  'TXT-AETMATRZ', 'aet', 400, 'Matriz de Risco',
  'A classificação dos riscos identificados nesta Análise Ergonômica do Trabalho segue a gradação exigida pela NR-01 (item 1.5.4.4.2): cada risco recebe um nível a partir da combinação da probabilidade de ocorrência do dano (exposição) com a severidade do dano possível. Os critérios, a matriz e as faixas de nível usados neste laudo estão abaixo. O nível orienta a prioridade das medidas do plano de ação.',
  true, 'retrato', 'nova', 'inicio', 'fixo', 'aet_matriz_risco', now()
where not exists (
  select 1 from public.textos_padrao
   where modulo = 'aet' and slug_fixo = 'aet_matriz_risco');

update public.aet_13fatores_semaforo
   set nivel_pgr = 'Muito Alto',
       label = replace(label, 'Crítico', 'Muito Alto'),
       updated_at = now()
 where id = 'vermelha' and nivel_pgr = 'Crítico';
