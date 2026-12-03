-- v386 — AEP: meio de propagação, situação e tempo de exposição viram tópicos POR FATOR na biblioteca (como fontes
-- geradoras, evidências, descrição do risco), com o padrão Não aplicável / Controlado / Permanente (03/12/2026, 0.3.361).
--
-- POR QUÊ (pedido do usuário em 03/12/2026): "ao fazer uma nova AEP, quando o técnico vai preencher o inventário de risco,
-- as opções MEIO DE PROPAGAÇÃO, TEMPO DE EXPOSIÇÃO e SITUAÇÃO devem ficar padrão para todos os riscos — Meio de propagação:
-- Não aplicável; Tempo de exposição: Permanente; Situação: Controlado. E tornar esses campos editáveis na biblioteca
-- psicossocial", e depois: "esses tópicos têm que ser iguais ao modelo de fontes geradoras, evidências, descrição do risco".
-- Decisões do usuário: criar as opções que faltam; cada fator recebe a lista toda de hoje; quem edita segue a regra dos
-- outros tópicos (Admin inclui/edita/marca o padrão, os demais sugerem); trocar em TODAS as AEPs.
--
-- ANTES: meio/situação/tempo eram listas COMUNS (psi_biblioteca_itens com fator nulo) e o padrão de cada fator era um
-- TEXTO em psi_biblioteca_fatores (meio_propagacao, situacao_padrao, tempo_exposicao_padrao).
-- O QUE MUDA:
--   1) Lista comum: entram "Controlado" (situação) e "Permanente" (tempo), ativas; "Não aplicável" (meio) já existe (se não,
--      entra). Ela fica como está (não é mais mostrada na biblioteca; o editor de risco psicossocial ainda lê os textos).
--   2) Cada fator recebe uma CÓPIA de todas as opções ATIVAS da lista comum de meio, situação e tempo (com a mesma ordem),
--      e a marca `padrao` só em Não aplicável, Controlado e Permanente. Opção que o fator já tinha com o mesmo texto não é
--      duplicada (só a marca de padrão é acertada).
--   3) psi_biblioteca_fatores: os três textos de padrão também passam a Não aplicável / Controlado / Permanente (o código
--      novo não lê mais essas colunas; acertá-las mantém o código antigo coerente até o deploy).
--   4) aep_relatorios.setores: em todo setor e fator do inventário, sai a escolha manual de meio, situação e tempo
--      (sel.meio/situacao/tempo, que apontava para as opções comuns, e extra.meio/situacao/tempo). Sem escolha, o risco segue
--      as opções padrão do fator — todas as AEPs passam a mostrar Não aplicável / Controlado / Permanente (tela, laudo, PDF
--      gerado depois, planilha e IA). PDFs já gerados e assinados não mudam (são arquivos).
--   Backup em _bkp_v386_* (sem acesso pela API).
-- REAPLICAR: idempotente (não duplica opções; não sobrescreve o backup).
-- Rollback: scripts/sql/v386_aep_padrao_meio_situacao_tempo_rollback.sql
begin;

create temp table v386_alvo (topico text primary key, texto_desejado text, texto text) on commit drop;
insert into v386_alvo (topico, texto_desejado) values ('meio', 'Não aplicável'), ('situacao', 'Controlado'), ('tempo', 'Permanente');

-- ── backups (antes de mexer) ─────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public._bkp_v386_psi_fatores as
  select fator, meio_propagacao, situacao_padrao, tempo_exposicao_padrao, now() as em from public.psi_biblioteca_fatores;
create table if not exists public._bkp_v386_itens_padrao as
  select id_item, padrao, now() as em from public.psi_biblioteca_itens where fator is not null and topico in ('meio', 'situacao', 'tempo');
create table if not exists public._bkp_v386_itens_criados (id_item text primary key, em timestamptz default now());
create table if not exists public._bkp_v386_aep_setores (id_relatorio uuid primary key, setores jsonb, em timestamptz default now());
do $$ declare t text; begin
  foreach t in array array['_bkp_v386_psi_fatores', '_bkp_v386_itens_padrao', '_bkp_v386_itens_criados', '_bkp_v386_aep_setores'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ── 1) as opções na lista comum ──────────────────────────────────────────────────────────────────────────────────────
update v386_alvo a set texto = (
  select i.texto from public.psi_biblioteca_itens i
   where i.fator is null and i.topico = a.topico and lower(btrim(i.texto)) = lower(a.texto_desejado)
   order by (i.status = 'ativo') desc limit 1);
update public.psi_biblioteca_itens i set status = 'ativo'
  from v386_alvo a where i.fator is null and i.topico = a.topico and i.texto = a.texto and i.status <> 'ativo';
with novas as (
  insert into public.psi_biblioteca_itens (id_item, fator, topico, texto, ordem, padrao, status, criado_em)
  select 'BIB-' || upper(substr(md5(random()::text || clock_timestamp()::text || a.topico), 1, 8)), null, a.topico, a.texto_desejado,
         coalesce((select min(ordem) from public.psi_biblioteca_itens where fator is null and topico = a.topico), 1) - 1,
         false, 'ativo', now()
    from v386_alvo a where a.texto is null
  returning id_item)
insert into public._bkp_v386_itens_criados (id_item) select id_item from novas;
update v386_alvo set texto = texto_desejado where texto is null;

-- ── 2) cada fator recebe a lista (sem duplicar) e o padrão ───────────────────────────────────────────────────────────
with novas as (
  insert into public.psi_biblioteca_itens (id_item, fator, topico, texto, codigo, ordem, padrao, status, criado_em)
  select 'BIB-' || upper(substr(md5(random()::text || clock_timestamp()::text || f.fator || c.id_item), 1, 8)),
         f.fator, c.topico, c.texto, c.codigo, c.ordem,
         lower(btrim(c.texto)) = lower(btrim(a.texto)), 'ativo', now()
    from public.psi_biblioteca_fatores f
    cross join public.psi_biblioteca_itens c
    join v386_alvo a on a.topico = c.topico
   where c.fator is null and c.topico in ('meio', 'situacao', 'tempo') and c.status = 'ativo'
     and not exists (select 1 from public.psi_biblioteca_itens x
                      where x.fator = f.fator and x.topico = c.topico and lower(btrim(x.texto)) = lower(btrim(c.texto)))
  returning id_item)
insert into public._bkp_v386_itens_criados (id_item) select id_item from novas on conflict do nothing;

update public.psi_biblioteca_itens i
   set padrao = (lower(btrim(i.texto)) = lower(btrim(a.texto)))
  from v386_alvo a
 where i.fator is not null and i.topico = a.topico
   and i.padrao is distinct from (lower(btrim(i.texto)) = lower(btrim(a.texto)));

-- ── 3) os textos de padrão antigos (só para o código antigo, até o deploy) ───────────────────────────────────────────
update public.psi_biblioteca_fatores f
   set meio_propagacao = (select texto from v386_alvo where topico = 'meio'),
       situacao_padrao = (select texto from v386_alvo where topico = 'situacao'),
       tempo_exposicao_padrao = (select texto from v386_alvo where topico = 'tempo'),
       atualizado_em = now(), atualizado_por = 'v386 (por fator)'
 where (f.meio_propagacao, f.situacao_padrao, f.tempo_exposicao_padrao) is distinct from
       ((select texto from v386_alvo where topico = 'meio'), (select texto from v386_alvo where topico = 'situacao'),
        (select texto from v386_alvo where topico = 'tempo'));

-- ── 4) todas as AEPs seguem o padrão (sai a escolha manual dos três campos) ──────────────────────────────────────────
create or replace function pg_temp.v386_limpa(p_setores jsonb) returns jsonb language sql immutable as $f$
  select coalesce(jsonb_agg(
           case when jsonb_typeof(st -> 'inventario') = 'object' then
             jsonb_set(st, '{inventario}', (
               select coalesce(jsonb_object_agg(k,
                        case when jsonb_typeof(v) = 'object'
                             then v #- '{sel,meio}' #- '{sel,situacao}' #- '{sel,tempo}'
                                    #- '{extra,meio}' #- '{extra,situacao}' #- '{extra,tempo}'
                             else v end), '{}'::jsonb)
                 from jsonb_each(st -> 'inventario') e(k, v)))
           else st end
           order by ord), '[]'::jsonb)
    from jsonb_array_elements(p_setores) with ordinality a(st, ord)
$f$;

insert into public._bkp_v386_aep_setores (id_relatorio, setores)
select id_relatorio, setores from public.aep_relatorios
 where jsonb_typeof(setores) = 'array' and setores is distinct from pg_temp.v386_limpa(setores)
on conflict (id_relatorio) do nothing;

update public.aep_relatorios r
   set setores = pg_temp.v386_limpa(r.setores)
 where jsonb_typeof(r.setores) = 'array' and r.setores is distinct from pg_temp.v386_limpa(r.setores);

notify pgrst, 'reload schema';

commit;
