-- Desfaz a 0091: remove só a função. As linhas já unidas não voltam a se separar (restaurar da cópia de segurança, se preciso).
begin;
drop function if exists public.unir_itens_repetidos(uuid);
commit;
