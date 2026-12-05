-- v394 — Comercial › assistente IA: base de conhecimento e regras de serviço por grau de risco (05/12/2026, 0.3.375).
--
-- POR QUÊ (pedido do usuário, Fase 5 da precificação, etapa 3, docs/precificacao/FASE5.md):
--   (f) "Responder dúvida do cliente": a IA responde SÓ com o que está na base de conhecimento, que os gestores de preço
--       mantêm. A base nasce com textos-semente DESLIGADOS (ativo = false): os gestores revisam e ligam antes de usar.
--   (e) "Prospectar pelo CNPJ": a consulta do CNPJ dá o CNAE, o CNAE dá o grau de risco (cnae_grau_risco, NR-04) e estas
--       regras dizem quais serviços oferecer. Quem decide os serviços é o código, com as regras; a IA só redige a abordagem.
--
-- O QUE MUDA:
--   1) comercial_ia_base: título, texto e fonte de cada assunto. Lê quem usa o Comercial; só o gestor de preços grava.
--   2) comercial_ia_regras_servicos: serviço, motivo, graus de risco (vazio = todos), obrigatório ou sugerido. Lê quem usa
--      o Comercial; só o gestor de preços grava. Semente: PGR, PCMSO e eSocial para todos; LTCAT, laudos e AEP para
--      grau 3 e 4; CIPA ou designado conforme a NR-05 (sem números fixos: o dimensionamento depende do nº de empregados).
--   3) Gatilho que carimba quem alterou e quando.
--
-- REAPLICAR: idempotente (a semente só entra com a tabela vazia). Rollback: scripts/sql/v394_comercial_ia_base_regras_rollback.sql.

begin;

-- ── 1) A base de conhecimento ─────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_ia_base (
  id             uuid primary key default gen_random_uuid(),
  titulo         text not null check (length(btrim(titulo)) between 1 and 120),
  texto          text not null check (length(btrim(texto)) between 1 and 3000),
  fonte          text check (fonte is null or length(fonte) <= 300),
  ativo          boolean not null default false,
  ordem          integer not null default 0,
  atualizado_por text,
  atualizado_em  timestamptz not null default now(),
  criado_em      timestamptz not null default now()
);

-- ── 2) As regras de serviço por grau de risco ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.comercial_ia_regras_servicos (
  id             uuid primary key default gen_random_uuid(),
  servico        text not null check (length(btrim(servico)) between 1 and 120),
  motivo         text not null check (length(btrim(motivo)) between 1 and 500),
  graus          integer[] check (graus is null or graus <@ array[1, 2, 3, 4]),
  obrigatorio    boolean not null default false,
  ativo          boolean not null default true,
  ordem          integer not null default 0,
  atualizado_por text,
  atualizado_em  timestamptz not null default now(),
  criado_em      timestamptz not null default now()
);

-- ── 3) Carimbo de quem alterou ────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.comercial_ia_carimbar()
returns trigger language plpgsql set search_path = public as $$
begin
  new.atualizado_por := coalesce(nullif(auth.jwt() ->> 'email', ''), new.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists comercial_ia_base_carimbo on public.comercial_ia_base;
create trigger comercial_ia_base_carimbo before insert or update on public.comercial_ia_base
  for each row execute function public.comercial_ia_carimbar();
drop trigger if exists comercial_ia_regras_carimbo on public.comercial_ia_regras_servicos;
create trigger comercial_ia_regras_carimbo before insert or update on public.comercial_ia_regras_servicos
  for each row execute function public.comercial_ia_carimbar();

-- ── RLS: lê quem usa o Comercial; grava só o gestor de preços ─────────────────────────────────────────────────────────────
alter table public.comercial_ia_base enable row level security;
drop policy if exists comercial_ia_base_select on public.comercial_ia_base;
create policy comercial_ia_base_select on public.comercial_ia_base for select to authenticated
  using (public.comercial_pode_usar());
drop policy if exists comercial_ia_base_gestor on public.comercial_ia_base;
create policy comercial_ia_base_gestor on public.comercial_ia_base for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());
revoke all on public.comercial_ia_base from anon;
grant select, insert, update, delete on public.comercial_ia_base to authenticated;

alter table public.comercial_ia_regras_servicos enable row level security;
drop policy if exists comercial_ia_regras_select on public.comercial_ia_regras_servicos;
create policy comercial_ia_regras_select on public.comercial_ia_regras_servicos for select to authenticated
  using (public.comercial_pode_usar());
drop policy if exists comercial_ia_regras_gestor on public.comercial_ia_regras_servicos;
create policy comercial_ia_regras_gestor on public.comercial_ia_regras_servicos for all to authenticated
  using (public.comercial_eh_gestor_precos()) with check (public.comercial_eh_gestor_precos());
revoke all on public.comercial_ia_regras_servicos from anon;
grant select, insert, update, delete on public.comercial_ia_regras_servicos to authenticated;

-- ── Semente da base (DESLIGADA: os gestores revisam e ligam) ──────────────────────────────────────────────────────────────
insert into public.comercial_ia_base (titulo, texto, fonte, ativo, ordem)
select v.titulo, v.texto, v.fonte, false, v.ordem
  from (values
    ('PGR (Programa de Gerenciamento de Riscos)',
     'O PGR é exigido pela NR-01 para as empresas com empregados. Reúne o inventário dos riscos do trabalho e o plano de ação para controlá-los. Deve ser revisado periodicamente e sempre que houver mudança nas atividades, nos processos ou após acidente.',
     'NR-01', 10),
    ('PCMSO (Programa de Controle Médico de Saúde Ocupacional)',
     'O PCMSO é exigido pela NR-07. Define os exames médicos ocupacionais (admissional, periódico, de retorno ao trabalho, de mudança de risco e demissional) com base nos riscos do PGR, e é coordenado por médico do trabalho.',
     'NR-07', 20),
    ('LTCAT (Laudo Técnico das Condições Ambientais do Trabalho)',
     'O LTCAT avalia a exposição dos trabalhadores a agentes nocivos para fins previdenciários. É a base do PPP (Perfil Profissiográfico Previdenciário) e da aposentadoria especial.',
     'Legislação previdenciária', 30),
    ('Laudos de insalubridade e periculosidade',
     'O laudo de insalubridade (NR-15) avalia se há exposição a agentes acima dos limites e define o adicional de insalubridade. O laudo de periculosidade (NR-16) avalia atividades perigosas, como inflamáveis, explosivos e eletricidade, e define o adicional de periculosidade.',
     'NR-15 e NR-16', 40),
    ('AEP e AET (ergonomia)',
     'A NR-17 pede a Avaliação Ergonômica Preliminar (AEP) das situações de trabalho. Quando a AEP indicar necessidade, ou nos casos previstos na norma, é feita a Análise Ergonômica do Trabalho (AET), mais aprofundada.',
     'NR-17', 50),
    ('Riscos psicossociais',
     'A NR-01 trata do gerenciamento de riscos ocupacionais (GRO/PGR). A Portaria MTE nº 1.419/2024 deixou explícito que os fatores de risco psicossociais relacionados ao trabalho fazem parte desse gerenciamento.',
     'NR-01; Portaria MTE nº 1.419/2024', 60),
    ('Treinamentos das NRs',
     'Várias NRs exigem capacitação dos trabalhadores conforme as atividades, por exemplo NR-05 (CIPA), NR-06 (EPI), NR-10 (eletricidade), NR-12 (máquinas) e NR-35 (trabalho em altura). Conteúdo e carga horária seguem cada norma.',
     'NRs específicas', 70),
    ('eSocial SST',
     'No eSocial, a empresa envia os eventos de saúde e segurança do trabalho: S-2210 (comunicação de acidente de trabalho), S-2220 (monitoramento da saúde do trabalhador, os exames) e S-2240 (condições ambientais do trabalho, a exposição a agentes nocivos).',
     'eSocial (leiautes S-1.x)', 80),
    ('CIPA e representante designado',
     'A NR-05 define a CIPA conforme o número de empregados e o grau de risco do estabelecimento. Quando a empresa não precisa constituir CIPA, nomeia um representante designado, que recebe o treinamento previsto na norma.',
     'NR-05', 90)
  ) as v(titulo, texto, fonte, ordem)
 where not exists (select 1 from public.comercial_ia_base);

-- ── Semente das regras (ligadas: são as decisões aprovadas) ───────────────────────────────────────────────────────────────
insert into public.comercial_ia_regras_servicos (servico, motivo, graus, obrigatorio, ativo, ordem)
select v.servico, v.motivo, v.graus, v.obrigatorio, true, v.ordem
  from (values
    ('PGR', 'Exigido pela NR-01 para toda empresa com empregados.', null::integer[], true, 10),
    ('PCMSO', 'Exigido pela NR-07 para toda empresa com empregados.', null::integer[], true, 20),
    ('eSocial SST', 'Os eventos de SST (S-2210, S-2220 e S-2240) são obrigatórios para quem tem empregados.', null::integer[], true, 30),
    ('CIPA ou representante designado', 'Conforme a NR-05: o número de empregados e o grau de risco definem se é CIPA ou representante designado.', null::integer[], true, 40),
    ('LTCAT', 'Atividade de grau de risco alto: avaliar a exposição a agentes nocivos para o PPP e a aposentadoria especial.', array[3, 4], false, 50),
    ('Laudos de insalubridade e periculosidade', 'Atividade de grau de risco alto: verificar se há adicional de insalubridade (NR-15) ou de periculosidade (NR-16).', array[3, 4], false, 60),
    ('AEP (ergonomia)', 'Atividade de grau de risco alto: a NR-17 pede a avaliação ergonômica das situações de trabalho.', array[3, 4], false, 70)
  ) as v(servico, motivo, graus, obrigatorio, ordem)
 where not exists (select 1 from public.comercial_ia_regras_servicos);

notify pgrst, 'reload schema';
commit;
