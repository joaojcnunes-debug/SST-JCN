-- v420 (0.3.411) — Comercial › Orçamentos: cadastro de planos.
--
-- POR QUÊ: pedido do usuário ("não vi aonde cadastro plano"; tudo do orçamento deve ser cadastrável). O Plano Essencial, os
-- 20 serviços e as 3 exclusões estavam fixos no código (SERVICOS_ESSENCIAL / EXCLUSOES_ESSENCIAL em lib/orcamentos/modelo.ts e
-- comercial_servicos_essencial_padrao, v390).
--
-- O QUE MUDA:
--   1) Tabela nova comercial_planos_orcamento: nome (único), descrição interna, serviços [{titulo, descricao}] (saem no PDF; o preço de
--      cada um vem do item do Catálogo de preços com o mesmo "Serviço do plano" = servico_padrao), exclusões [{titulo,
--      descricao}] (a página de investimento), limite de funcionários e valor do excedente (o que o orçamento traz ao escolher
--      o plano), padrão (um só: o dos orçamentos novos), ativo e ordem. RLS = comercial_pode_usar() (como os modelos, v377).
--   2) Semente: o "Plano Essencial" (padrão) com os mesmos serviços e exclusões de hoje — os PDFs não mudam.
--   3) O orçamento guarda uma CÓPIA do plano em dados.essencial.plano {id, nome, servicos, exclusoes}: mudar o plano depois
--      não mexe nos orçamentos já feitos. comercial_servicos_do_plano usa essa cópia; sem ela (orçamentos antigos), os
--      serviços fixos de antes.
--
-- REAPLICAR: idempotente. Rollback: scripts/sql/v420_comercial_planos_rollback.sql.

begin;

create table if not exists public.comercial_planos_orcamento (
  id_plano            text primary key default ('PLA-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  nome                text not null check (length(btrim(nome)) > 0),
  descricao           text,
  servicos            jsonb not null default '[]'::jsonb check (jsonb_typeof(servicos) = 'array'),
  exclusoes           jsonb not null default '[]'::jsonb check (jsonb_typeof(exclusoes) = 'array'),
  limite_funcionarios integer check (limite_funcionarios is null or limite_funcionarios > 0),
  valor_excedente     numeric(12, 2) not null default 20 check (valor_excedente >= 0),
  padrao              boolean not null default false,
  ativo               boolean not null default true,
  ordem               integer not null default 0,
  criado_por          text,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  atualizado_por      text,
  constraint comercial_planos_orcamento_padrao_ativo check (not padrao or ativo)
);
create unique index if not exists ux_comercial_planos_orcamento_nome on public.comercial_planos_orcamento (lower(btrim(nome)));
create unique index if not exists ux_comercial_planos_orcamento_padrao on public.comercial_planos_orcamento (padrao) where padrao;

comment on table public.comercial_planos_orcamento is 'v420: planos do orçamento (Plano Essencial e os que a equipe cadastrar). O orçamento guarda uma cópia em dados.essencial.plano.';
comment on column public.comercial_planos_orcamento.servicos is 'v420: [{titulo, descricao}] na ordem do PDF. O preço vem do item do Catálogo de preços com servico_padrao = titulo.';
comment on column public.comercial_planos_orcamento.exclusoes is 'v420: [{titulo, descricao}] — o que o valor mensal não inclui (página de investimento).';

alter table public.comercial_planos_orcamento enable row level security;
grant select, insert, update, delete on public.comercial_planos_orcamento to authenticated;

drop policy if exists planos_orcamento_sel on public.comercial_planos_orcamento;
create policy planos_orcamento_sel on public.comercial_planos_orcamento for select to authenticated using (public.comercial_pode_usar());
drop policy if exists planos_orcamento_ins on public.comercial_planos_orcamento;
create policy planos_orcamento_ins on public.comercial_planos_orcamento for insert to authenticated with check (public.comercial_pode_usar());
drop policy if exists planos_orcamento_upd on public.comercial_planos_orcamento;
create policy planos_orcamento_upd on public.comercial_planos_orcamento for update to authenticated using (public.comercial_pode_usar()) with check (public.comercial_pode_usar());
drop policy if exists planos_orcamento_del on public.comercial_planos_orcamento;
create policy planos_orcamento_del on public.comercial_planos_orcamento for delete to authenticated using (public.comercial_pode_usar() and not padrao);

drop trigger if exists trg_comercial_planos_orcamento_atualizado on public.comercial_planos_orcamento;
create trigger trg_comercial_planos_orcamento_atualizado before update on public.comercial_planos_orcamento
  for each row execute function public.comercial_orcamentos_atualizado_trg();

-- Um só padrão: marcar um plano como padrão tira a marca do outro.
create or replace function public.comercial_planos_orcamento_padrao_trg()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.padrao and (tg_op = 'INSERT' or not old.padrao) then
    update public.comercial_planos_orcamento set padrao = false where padrao and id_plano <> new.id_plano;
  end if;
  return new;
end $$;
drop trigger if exists trg_comercial_planos_orcamento_padrao on public.comercial_planos_orcamento;
create trigger trg_comercial_planos_orcamento_padrao before insert or update of padrao on public.comercial_planos_orcamento
  for each row execute function public.comercial_planos_orcamento_padrao_trg();

-- Semente: o Plano Essencial de hoje (= SERVICOS_ESSENCIAL e EXCLUSOES_ESSENCIAL).
insert into public.comercial_planos_orcamento (nome, descricao, servicos, exclusoes, limite_funcionarios, valor_excedente, padrao, ordem, criado_por)
select 'Plano Essencial', 'O plano de sempre (os 20 serviços).', '[{"titulo":"PGR","descricao":"Elaboração e implantação do Programa de Gerenciamento de Riscos"},{"titulo":"Riscos Psicossociais – NR-1","descricao":"Diagnóstico e avaliação (exceto medidas de controle e execução das ações do Plano de Ação)"},{"titulo":"PCMSO","descricao":"Elaboração, implantação e coordenação"},{"titulo":"Relatório Analítico do PCMSO","descricao":"Elaboração do Relatório Analítico"},{"titulo":"LTCAT","descricao":"Laudo Técnico das Condições Ambientais do Trabalho"},{"titulo":"PPP","descricao":"Perfil Profissiográfico Previdenciário"},{"titulo":"Laudo de Insalubridade","descricao":"Elaboração do laudo"},{"titulo":"Laudo de Periculosidade","descricao":"Elaboração do laudo"},{"titulo":"AEP","descricao":"Avaliação Ergonômica Preliminar"},{"titulo":"PAE","descricao":"Plano de Atendimento a Emergências"},{"titulo":"Avaliações de Ruído e Calor","descricao":"Avaliações ocupacionais"},{"titulo":"Exames Clínicos Ocupacionais","descricao":"Admissional, periódico, mudança de risco, demissional e retorno ao trabalho"},{"titulo":"Gestão de Exames","descricao":"Gestão e convocação de exames ocupacionais"},{"titulo":"Exames Toxicológicos","descricao":"Exclusivamente o sorteio randômico, quando aplicável. O exame é faturado à parte"},{"titulo":"Designado CIPA – NR-5","descricao":"Designado da CIPA, quando aplicável"},{"titulo":"CAT","descricao":"Emissão da Comunicação de Acidente de Trabalho"},{"titulo":"eSocial","descricao":"Suporte e envio dos eventos S-2210, S-2220, S-2221 e S-2240"},{"titulo":"Portal do Cliente","descricao":"Disponibilização do Portal do Cliente"},{"titulo":"Credenciamento","descricao":"Gestão de credenciamento para atendimentos ocupacionais"},{"titulo":"Suporte Multidisciplinar","descricao":"Engenharia, Psicologia e Medicina do Trabalho"}]'::jsonb, '[{"titulo":"Exames complementares","descricao":"São exames ocupacionais solicitados pelo Médico do Trabalho conforme o PCMSO, de acordo com os riscos específicos de cada função. Por dependerem da necessidade individual, serão cobrados separadamente, assim como o exame toxicológico."},{"titulo":"Avaliações ambientais","descricao":"Exceto as avaliações de ruído e calor, já inclusas no plano, as demais medições técnicas (agentes químicos, vibração, entre outros riscos ocupacionais) são identificadas durante a inspeção do ambiente pelo Técnico de Segurança do Trabalho e faturadas à parte."},{"titulo":"Intervenções psicossociais","descricao":"O plano contempla apenas o diagnóstico e a avaliação dos riscos psicossociais, integrados ao PGR. Intervenções psicossociais, medidas de controle e a execução das ações previstas no Plano de Ação não estão inclusas no valor mensal."}]'::jsonb, null, 20, true, 0, 'v420'
 where not exists (select 1 from public.comercial_planos_orcamento where lower(btrim(nome)) = 'plano essencial');

-- Os serviços do plano do orçamento: a cópia do plano (dados.essencial.plano.servicos) ou, sem ela, os fixos de antes.
-- Depois, como antes: tira os removidos (o Designado CIPA só "incluído no plano") e soma os extras.
create or replace function public.comercial_servicos_do_plano(p_dados jsonb)
returns text[] language plpgsql immutable set search_path = public as $$
declare
  e jsonb := coalesce(p_dados -> 'essencial', '{}'::jsonb);
  base text[];
  rem text[];
  t text;
  x jsonb;
  out text[] := '{}';
begin
  if jsonb_typeof(e #> '{plano,servicos}') = 'array' then
    select coalesce(array_agg(btrim(s ->> 'titulo') order by o), '{}') into base
      from jsonb_array_elements(e #> '{plano,servicos}') with ordinality as l(s, o)
     where jsonb_typeof(s) = 'object' and btrim(coalesce(s ->> 'titulo', '')) <> '';
  else
    base := public.comercial_servicos_essencial_padrao();
  end if;
  select coalesce(array_agg(v), '{}') into rem
    from jsonb_array_elements_text(case when jsonb_typeof(e -> 'servicosRemovidos') = 'array' then e -> 'servicosRemovidos' else '[]'::jsonb end) v;
  foreach t in array base loop
    continue when t = any(rem);
    continue when t = 'Designado CIPA – NR-5' and coalesce(e ->> 'cipa', 'quando') <> 'incluido';
    continue when t = any(out);
    out := out || t;
  end loop;
  for x in select * from jsonb_array_elements(case when jsonb_typeof(e -> 'servicosExtras') = 'array' then e -> 'servicosExtras' else '[]'::jsonb end) loop
    if btrim(coalesce(x ->> 'titulo', '')) <> '' then out := out || btrim(x ->> 'titulo'); end if;
  end loop;
  return out;
end $$;

notify pgrst, 'reload schema';
commit;
