-- Rollback da v414: tira os 3 capítulos editáveis da AET (Introdução, Objetivo, Metodologia).
-- Atenção: se o RT já editou o texto, o que ele escreveu se perde (copie antes, se precisar).
begin;
delete from public.textos_padrao
 where modulo = 'aet' and tipo = 'editavel' and id_capitulo in ('TXT-AETINTRO', 'TXT-AETOBJET', 'TXT-AETMETOD');
commit;
