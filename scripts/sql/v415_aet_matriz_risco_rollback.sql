-- Desfaz v415 (AET matriz de risco).
delete from public.textos_padrao where modulo = 'aet' and slug_fixo = 'aet_matriz_risco';

update public.aet_13fatores_semaforo
   set nivel_pgr = 'Crítico',
       label = replace(label, 'Muito Alto', 'Crítico'),
       updated_at = now()
 where id = 'vermelha' and nivel_pgr = 'Muito Alto';
