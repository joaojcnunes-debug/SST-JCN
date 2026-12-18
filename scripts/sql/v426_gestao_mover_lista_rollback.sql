-- Rollback da v426 (mover lista): só remove o RPC; as listas ficam onde foram movidas.
drop function if exists public.gestao_mover_lista(text, uuid, uuid);
