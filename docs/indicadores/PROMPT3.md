# Indicadores: card e tela (Prompt 3)

JCN 0.3.378, banco v397 (05/12/2026).

## Quem vê (decisão J)

- Módulo novo **`indicadores_seguranca`** ("Indicadores de Segurança do Trabalho (gestão)"), só leitura. Os Admins ativos já receberam o módulo na v397. Para gerentes e diretores, o Admin libera em Usuários.
- A função `indicadores_seguranca` recusa quem não tem o módulo (erro 42501).
- Cada pessoa só vê os números dos módulos que tem. O banco nem lê as tabelas dos outros módulos: com a RLS por módulo em modo `log`, essa leitura viraria "acesso indevido" no log. Nos módulos que a pessoa não tem, a tela mostra "sem acesso", nunca 0.
- O Técnico com empresas vinculadas continua só com elas (decisão F).

## Card

- Primeiro card de Módulos › Segurança do Trabalho.
- O rodapé diz "X pendências em Y módulos", de hoje.
- O card usa a mesma consulta e a mesma chave da tela aberta sem filtro (este mês e a unidade ativa). Ao entrar na tela, os dados já estão em cache.
- As contagens dos outros cards não servem para o rodapé: eles não contam ações 5W2H nem investigações, então o número não bateria com "Pendências totais".

## Tela `/indicadores-seguranca`

- **Filtros na URL:** `?periodo=mes|trimestre|ano|personalizado&de=&ate=&empresa=&unidade=`.
  - Sem `unidade` na URL, vale a unidade ativa.
  - Período personalizado inválido (fim antes do início, ou mais de 3 anos) volta para "este mês".
- **KPIs:**
  - **Comparam com o período anterior:** taxa de conclusão (em pontos percentuais) e acidentes (subir é ruim).
  - **De hoje** (etiqueta "hoje", sem seta): pendências, ações vencidas, NCs abertas, dias sem acidente e C.A. vencendo em 30 dias.
  - **Índice de conformidade:** sempre "sem dado" (decisão E). Mostra a % de itens avaliados.
- **Situação por módulo:** total, concluídos e % do período; pendentes e atrasados de hoje.
- **Gráficos:**
  - 12 meses: inspeções, NCs registradas × encerradas e acidentes (com e sem afastamento);
  - NCs por NR;
  - ações 5W2H.
- **Pontos de atenção:** empresas com mais pendências, NCs vencidas há mais tempo e C.A. vencidos.

## Links (decisão K)

- **Inspeções:** a lista já lia os filtros da URL. O link leva empresa, unidade e período.
- **NC:** `/relatorio-nao-conformidade?status=abertas|vencidas&empresa=` abre a lista das NCs (itens) desse recorte. A lista tem um botão para fechar o recorte.
- **Ações 5W2H:** `/acoes?status=abertas|vencidas&empresa=` filtra a lista. Um aviso permite voltar a "Ver todas".
- **Outros módulos:** o link abre a lista do módulo.

## Regras e testes

- As regras ficam em `lib/indicadores/tela.ts` (código puro). O teste é `tela.test.ts`: filtros, KPIs, "sem acesso", rodapé, links e recorte.
- No banco, `scripts/sql/teste_indicadores_seguranca.sql` (transação desfeita) dá **58/58**, inclusive:
  - Técnico só com Inspeções: os outros módulos vêm null e nenhuma linha nova aparece no `rls_modulo_log`;
  - Técnico sem o módulo Indicadores: a função recusa.
- **Conferência (localhost, Admin, período "Ano", todas as unidades):** tela e consultas diretas deram os mesmos números.
  - Inspeções: total 6, concluídas 2, pendentes 4, atrasada 1.
  - AEP: total 7, pendentes 4.
  - Apreciação: total 5, pendentes 5.
  - Ações: total 11, abertas 11, vencidas 0.
  - Investigação: 1 pendente.
  - NCs: 0 abertas.
  - Card de Módulos: "25 pendências em 5 módulos", o mesmo de "Pendências totais".
