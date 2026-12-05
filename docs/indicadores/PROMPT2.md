# Indicadores: camada de dados (Prompt 2)

JCN 0.3.377, banco v396 (05/12/2026). É a fonte única dos números do card e da tela "Indicadores" (Prompt 3).

## Como usar

```ts
const { data } = useIndicadoresSeguranca({ inicio: "2026-12-01", fim: "2026-12-31", empresa: null, unidade: null });
```

O hook chama a função `indicadores_seguranca(p_inicio, p_fim, p_empresa_id, p_unidade_id)` e devolve o tipo `IndicadoresSeguranca` (`lib/indicadores/tipos.ts`).

- Para a variação contra o período anterior, use `variacao(atual, anterior, maiorEhMelhor)` (`lib/indicadores/variacao.ts`).
- Para "este mês", "trimestre" e "ano", use `periodoPronto()`.

## O que volta

| Campo | O que é |
|---|---|
| `periodo` / `periodo_anterior` | o período pedido e o anterior, com o mesmo número de dias, logo antes |
| `atual` / `anterior` | números **do período**, pela data do documento (abaixo) |
| `hoje` | situação de **hoje**, de qualquer data: pendentes, atrasados, NCs abertas e vencidas, ações vencidas, C.A., dias sem acidente, psicossocial, listas de atenção |
| `series` | 12 meses até o mês do fim: inspeções, NCs (e quantas já encerradas), acidentes (e com afastamento) |

## Regras

**E. Índice de conformidade:** `indice_conformidade` é sempre `null`.
- O Relatório de Conformidade não tem a opção "não conforme"; a situação PENDENTE junta o que não foi avaliado e o que não está conforme.
- Vai `pct_avaliados` = (CONFORME + NAO_APLICAVEL) ÷ itens visíveis.

**F. Escopo:** quem chama vê pela RLS (`security invoker`). O Técnico com empresas vinculadas fica só com elas, mesmo pedindo outra empresa no filtro (`ind_empresas_escopo`).
- **Atenção (JCN):** a leitura de `empresas`, `inspecoes` e das NCs é `true` para quem tem o módulo, igual às listas dos módulos. O isolamento por unidade dessas tabelas é outra tarefa de segurança, como foi a v395.

**G. Data que define "no período":**

| Módulo | Data | Sem data |
|---|---|---|
| Inspeções, Conformidade, NC | data da inspeção | criação |
| AEP, AET, DRPS, QPS | data de elaboração | criação |
| Apreciação | data da apreciação | criação |
| Acidente | data do acidente | — |
| EPI | data da entrega | — |
| Químicos e ações 5W2H | criação | — |

As inspeções de renovação de documento e os registros excluídos ficam fora.

**H. Pendentes e atrasados:** são de hoje (`hoje.modulos`), sem comparação com o período anterior. "Atrasado" só existe onde há prazo: inspeção (`prazo`), NC (`prazo`) e ação 5W2H (`when_prazo`). Nos outros módulos vem `null`.

**Taxa de conclusão:** concluídos ÷ total do período; `null` sem registro (nunca 0 % falso).

**Status:** `ind_status()` no SQL é espelho de `lib/indicadores/status.ts`. O teste `status-sql.test.ts` falha se as duas divergirem.

## Sem dado (vem `null`)

| Indicador | Por quê | O que falta |
|---|---|---|
| Taxa de Frequência e Taxa de Gravidade (NBR 14280) | não existe horas-homem trabalhadas (HHT) | **proposta (decisão I):** tabela `empresa_hht (id_empresa, mes date, hht numeric, informado_por, informado_em)`, uma linha por empresa e mês, com uma tela de cadastro em Empresas ou no próprio Indicadores. Fórmulas: TF = acidentes × 1.000.000 ÷ HHT; TG = dias perdidos × 1.000.000 ÷ HHT |
| Tempo médio de tratativa da NC | a NC não guarda quando foi encerrada | coluna `encerrada_em`, carimbada por gatilho ao virar ENCERRADA |
| Trocas previstas de EPI vencidas | o catálogo não tem vida útil ou periodicidade | campo `vida_util_dias` no catálogo |
| Índice de conformidade | ver regra E | opção "não conforme" no checklist da Conformidade |

**Aproximados:** Químicos "pedem medição" vem do texto da IA (`conclusao_rapida.medicao_necessaria` começando com "SIM").

## Testes

- `lib/indicadores/status-sql.test.ts`: SQL igual ao TS.
- `lib/indicadores/variacao.test.ts`: variação (subir é ruim em acidentes e pendências; anterior 0 = sem dado), períodos prontos e período anterior.
- `scripts/sql/teste_indicadores_seguranca.sql`: transação desfeita.
  - Cria uma empresa com números conhecidos e confere 44 números da função contra o esperado e contra as consultas de conferência.
  - Confere o Técnico vinculado (vê só a empresa dele, inclusive quando pede outra) e o período invertido (recusado).
  - Resultado no JCN: **44/44**.
