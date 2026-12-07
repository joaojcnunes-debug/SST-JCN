-- v402 — Brigada de Incêndio: módulo novo "brigada_incendio" (07/12/2026, 0.3.385).
--
-- POR QUÊ: card novo em Segurança do Trabalho que calcula quantos brigadistas voluntários e bombeiros civis por turno,
--   pela NT 2-11 do CBMERJ (Anexos C e D). Nesta etapa a conta roda só na tela (lib/brigada/calculo.ts): nenhuma tabela.
--
-- O QUE MUDA: só libera o módulo para os Admins ativos (as telas exigem o módulo na lista, mesmo do Admin).
--   Os demais o Admin libera no cadastro de Usuários. Não há constraint de valores em modulos_permitidos.
--
-- ROLLBACK: scripts/sql/v402_brigada_incendio_modulo_rollback.sql

update public.usuarios
   set modulos_permitidos = array_append(modulos_permitidos, 'brigada_incendio')
 where perfil = 'Admin' and ativo_sistema = true
   and modulos_permitidos is not null and not ('brigada_incendio' = any(modulos_permitidos));
